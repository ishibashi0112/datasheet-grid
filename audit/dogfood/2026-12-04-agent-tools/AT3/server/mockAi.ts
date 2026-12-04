// Claude の Messages API と OpenAI の Responses API と同じ形の応答を返す擬似のサーバー(AI の代わり)
import { appendFileSync, mkdirSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import Ajv2020 from 'ajv/dist/2020.js'
import { decide, type Convo, type Step } from './script'
import { checkStrictSchema } from './strictCheck'

const LOG_DIR = new URL('../logs/', import.meta.url)
mkdirSync(LOG_DIR, { recursive: true })
const log = (file: string, data: unknown) => appendFileSync(new URL(file, LOG_DIR), `${JSON.stringify(data)}\n`)

const ajv = new (Ajv2020 as unknown as typeof import('ajv').default)({ strict: true, allErrors: true })
const validators = new Map<string, ReturnType<typeof ajv.compile>>()
function validatorFor(schema: unknown) {
  const key = JSON.stringify(schema)
  let v = validators.get(key)
  if (!v) {
    v = ajv.compile(schema as object)
    validators.set(key, v)
  }
  return v
}

function parseOutput(raw: string) {
  try {
    return JSON.parse(raw)
  } catch {
    return { unparsable: raw }
  }
}

function badRequest(provider: string, message: string) {
  log('mock-errors.jsonl', { provider, message })
  return Response.json({ type: 'error', error: { type: 'invalid_request_error', message } }, { status: 400 })
}

// ---- Claude(POST /v1/messages) ----
export async function mockClaude(req: Request) {
  const body = (await req.json()) as any
  log('ai-requests.jsonl', { provider: 'claude', at: new Date().toISOString(), headers: { beta: req.headers.get('anthropic-beta') }, body })
  const schemas = new Map<string, unknown>()
  for (const tool of body.tools ?? []) {
    schemas.set(tool.name, tool.input_schema)
    const issues = checkStrictSchema(tool.input_schema)
    if (tool.strict !== true) issues.push({ path: '$', rule: 'tool sent without strict: true' })
    if (issues.length) log('strict-issues.jsonl', { provider: 'claude', tool: tool.name, issues })
    try {
      validatorFor(tool.input_schema)
    } catch (e) {
      log('strict-issues.jsonl', { provider: 'claude', tool: tool.name, ajv: String(e) })
    }
  }
  const messages = body.messages as any[]
  const first = messages[0]
  const userText = typeof first.content === 'string' ? first.content : first.content.find((b: any) => b.type === 'text')?.text ?? ''
  const steps: Step[] = []
  for (let i = 1; i < messages.length; i += 1) {
    const m = messages[i]
    if (m.role === 'assistant') {
      const calls = (Array.isArray(m.content) ? m.content : []).filter((b: any) => b.type === 'tool_use').map((b: any) => ({ id: b.id, name: b.name, input: b.input }))
      if (calls.length) steps.push({ calls, results: [] })
    } else if (m.role === 'user' && Array.isArray(m.content)) {
      const step = steps[steps.length - 1]
      if (!step) return badRequest('claude', 'tool_result without tool_use')
      // 本物の API と同じく、tool_use の直後の user メッセージに、すべての tool_use_id の tool_result が要る
      for (const call of step.calls) {
        const r = m.content.find((b: any) => b.type === 'tool_result' && b.tool_use_id === call.id)
        if (!r) return badRequest('claude', `tool_use ids were found without tool_result blocks immediately after: ${call.id}`)
        const raw = typeof r.content === 'string' ? r.content : (r.content ?? []).map((x: any) => x.text ?? '').join('')
        if (typeof r.is_error !== 'boolean' && r.is_error !== undefined) return badRequest('claude', 'is_error must be boolean')
        step.results.push({ id: call.id, output: parseOutput(raw), raw })
      }
    }
  }
  const convo: Convo = { userText, steps, toolNames: (body.tools ?? []).map((t: any) => t.name) }
  const action = decide(convo)
  const content: any[] = []
  if (action.say) content.push({ type: 'text', text: action.say })
  for (const call of action.calls ?? []) {
    const schema = schemas.get(call.name)
    if (schema) {
      const v = validatorFor(schema)
      if (!v(call.input)) log('strict-issues.jsonl', { provider: 'claude', scriptInputViolates: call.name, input: call.input, errors: v.errors })
    }
    content.push({ type: 'tool_use', id: `toolu_${randomUUID().replace(/-/g, '').slice(0, 24)}`, name: call.name, input: call.input })
  }
  return Response.json({
    id: `msg_${randomUUID().replace(/-/g, '').slice(0, 24)}`,
    type: 'message',
    role: 'assistant',
    model: body.model,
    content,
    stop_reason: action.calls?.length ? 'tool_use' : 'end_turn',
    stop_sequence: null,
    stop_details: null,
    usage: { input_tokens: JSON.stringify(body).length >> 2, output_tokens: 20 },
  })
}

// ---- OpenAI(POST /v1/responses) ----
export async function mockOpenAI(req: Request) {
  const body = (await req.json()) as any
  log('ai-requests.jsonl', { provider: 'openai', at: new Date().toISOString(), body })
  const schemas = new Map<string, unknown>()
  for (const tool of body.tools ?? []) {
    schemas.set(tool.name, tool.parameters)
    const issues = checkStrictSchema(tool.parameters)
    if (tool.strict !== true) issues.push({ path: '$', rule: 'tool sent without strict: true' })
    if (tool.type !== 'function') issues.push({ path: '$', rule: 'tool type is not function' })
    if (issues.length) log('strict-issues.jsonl', { provider: 'openai', tool: tool.name, issues })
    try {
      validatorFor(tool.parameters)
    } catch (e) {
      log('strict-issues.jsonl', { provider: 'openai', tool: tool.name, ajv: String(e) })
    }
  }
  const input = body.input as any[]
  const first = input[0]
  const userText = typeof first.content === 'string' ? first.content : first.content?.find?.((b: any) => b.type === 'input_text')?.text ?? ''
  const steps: Step[] = []
  const pending = new Map<string, { step: Step; id: string }>()
  for (const item of input.slice(1)) {
    if (item.type === 'function_call') {
      let step = steps[steps.length - 1]
      // 同じ答えの function_call は 1 つの段にまとめる(出力の前に並ぶ)
      if (!step || step.results.length > 0) {
        step = { calls: [], results: [] }
        steps.push(step)
      }
      let parsed: unknown
      try {
        parsed = JSON.parse(item.arguments)
      } catch {
        return badRequest('openai', `function_call.arguments is not JSON: ${item.arguments}`)
      }
      step.calls.push({ id: item.call_id, name: item.name, input: parsed })
      pending.set(item.call_id, { step, id: item.call_id })
    } else if (item.type === 'function_call_output') {
      const p = pending.get(item.call_id)
      if (!p) return badRequest('openai', `No tool call found for function call output with call_id ${item.call_id}.`)
      if (typeof item.output !== 'string') return badRequest('openai', 'function_call_output.output must be a string')
      p.step.results.push({ id: item.call_id, output: parseOutput(item.output), raw: item.output })
      pending.delete(item.call_id)
    }
  }
  if (pending.size) return badRequest('openai', `No tool output found for function call ${[...pending.keys()].join(', ')}.`)
  const convo: Convo = { userText, steps, toolNames: (body.tools ?? []).map((t: any) => t.name) }
  const action = decide(convo)
  const output: any[] = []
  if (action.say) {
    output.push({ type: 'message', id: `msg_${randomUUID().slice(0, 8)}`, role: 'assistant', status: 'completed', content: [{ type: 'output_text', text: action.say, annotations: [] }] })
  }
  for (const call of action.calls ?? []) {
    const schema = schemas.get(call.name)
    if (schema) {
      const v = validatorFor(schema)
      if (!v(call.input)) log('strict-issues.jsonl', { provider: 'openai', scriptInputViolates: call.name, input: call.input, errors: v.errors })
    }
    output.push({
      type: 'function_call',
      id: `fc_${randomUUID().slice(0, 8)}`,
      call_id: `call_${randomUUID().slice(0, 12)}`,
      name: call.name,
      arguments: JSON.stringify(call.input),
      status: 'completed',
    })
  }
  return Response.json({
    id: `resp_${randomUUID().slice(0, 12)}`,
    object: 'response',
    created_at: Math.floor(Date.now() / 1000),
    status: 'completed',
    model: body.model,
    output,
    parallel_tool_calls: true,
    tool_choice: 'auto',
    tools: body.tools,
    usage: { input_tokens: 100, output_tokens: 20, total_tokens: 120 },
  })
}

// ---- 保存の擬似サーバー ----
export async function mockSave(req: Request) {
  const body = await req.json()
  log('save.jsonl', { at: new Date().toISOString(), body })
  return Response.json({ ok: true })
}