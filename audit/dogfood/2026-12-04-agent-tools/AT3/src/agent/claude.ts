// 画面: AI が道具を呼ぶ間は、道具を動かして結果を返し、もう一度聞く(ガイドの「Claude」のタブを写したもの)
import type Anthropic from '@anthropic-ai/sdk'
import type { GridAgentTools } from '@ishibashi0112/spreadsheet-grid-solid/ai'
import type { ChatEvent } from './events'

export async function askClaude(agentTools: GridAgentTools, text: string, onEvent: (e: ChatEvent) => void) {
  const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: 'user', content: text }]
  for (let turn = 0; turn < 10; turn += 1) {
    const res = await fetch('/api/agent/claude', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ messages, tools: agentTools.definitions }),
    })
    const message = (await res.json()) as Pick<Anthropic.Beta.BetaMessage, 'content' | 'stop_reason'>
    messages.push({ role: 'assistant', content: message.content })
    for (const block of message.content) {
      if (block.type === 'text') onEvent({ kind: 'assistant', text: block.text })
    }
    if (message.stop_reason !== 'tool_use') return message // 返事(断られたときは 'refusal')
    const results: Anthropic.Beta.BetaToolResultBlockParam[] = []
    for (const block of message.content) {
      if (block.type !== 'tool_use') continue
      const output = await agentTools.execute(block.name, block.input)
      onEvent({ kind: 'tool', name: block.name, input: block.input, output })
      results.push({ type: 'tool_result', tool_use_id: block.id, content: JSON.stringify(output), is_error: !output.ok })
    }
    // 1 回の答えで呼んだ道具の結果は、1 つのメッセージにまとめて返す
    messages.push({ role: 'user', content: results })
  }
  return null
}