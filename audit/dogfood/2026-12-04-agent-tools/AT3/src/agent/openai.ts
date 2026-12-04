// 画面: output の function_call を execute(name, arguments) で動かし(arguments は JSON の文字のまま渡せる)、
//   { type: 'function_call_output', call_id, output: JSON.stringify(result) } を input に足してもう一度聞く。
// (ガイドの「OpenAI」のタブはここが文だけなので、自分で書いた)
import type OpenAI from 'openai'
import type { GridAgentTools } from '@ishibashi0112/spreadsheet-grid-solid/ai'
import type { ChatEvent } from './events'

export async function askOpenAI(agentTools: GridAgentTools, text: string, onEvent: (e: ChatEvent) => void) {
  const input: OpenAI.Responses.ResponseInput = [{ role: 'user', content: text }]
  for (let turn = 0; turn < 10; turn += 1) {
    const res = await fetch('/api/agent/openai', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ input, tools: agentTools.definitions }),
    })
    const output = (await res.json()) as OpenAI.Responses.ResponseOutputItem[]
    let called = false
    for (const item of output) {
      input.push(item as OpenAI.Responses.ResponseInputItem)
      if (item.type === 'message') {
        for (const part of item.content) {
          if (part.type === 'output_text') onEvent({ kind: 'assistant', text: part.text })
        }
      }
    }
    for (const item of output) {
      if (item.type !== 'function_call') continue
      called = true
      // arguments は JSON の文字のまま渡す
      const result = await agentTools.execute(item.name, item.arguments)
      onEvent({ kind: 'tool', name: item.name, input: item.arguments, output: result })
      input.push({ type: 'function_call_output', call_id: item.call_id, output: JSON.stringify(result) })
    }
    if (!called) return output
  }
  return null
}