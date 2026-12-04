// サーバー(ガイドの「Claude」のタブの app/api/agent/route.ts を写したもの。import 元だけ Solid 版)
// 1 回だけ AI に聞いて、答え(道具の呼び出しを含む)を画面へ返す
import Anthropic from '@anthropic-ai/sdk'
import type { GridAgentToolDefinition } from '@ishibashi0112/spreadsheet-grid-solid/ai'

const anthropic = new Anthropic() // ANTHROPIC_API_KEY はサーバーの環境変数(点検では ANTHROPIC_BASE_URL で擬似サーバーへ)

export async function POST(req: Request) {
  // ここでログインしているか・呼ぶ回数を確かめる
  const { messages, tools } = (await req.json()) as {
    messages: Anthropic.Beta.BetaMessageParam[]
    tools: GridAgentToolDefinition[]
  }
  const message = await anthropic.beta.messages.create({
    model: 'claude-opus-5-5',
    max_tokens: 16000,
    // 安全のための判定で断られたら、ほかのモデルで答え直す
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    system: '作業の木の表を操作するアシスタントです。表を変える前に tasks_get_view で今の見え方を読みます。',
    // 入力の JSON Schema は strict の形なので strict: true を付けられる
    tools: tools.map(({ name, description, inputSchema }) => ({
      name,
      description,
      input_schema: inputSchema as Anthropic.Beta.BetaTool.InputSchema,
      strict: true,
    })),
    messages,
  })
  return Response.json({ content: message.content, stop_reason: message.stop_reason })
}