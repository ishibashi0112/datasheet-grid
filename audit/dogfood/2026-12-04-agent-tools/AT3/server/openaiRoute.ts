// サーバー(ガイドの「OpenAI」のタブの app/api/agent/route.ts を写したもの。import 元だけ Solid 版)
// 定義を function の道具にして渡し、答えの output を画面へ返す
import OpenAI from 'openai'
import type { GridAgentToolDefinition } from '@ishibashi0112/spreadsheet-grid-solid/ai'

const openai = new OpenAI() // OPENAI_API_KEY はサーバーの環境変数(点検では OPENAI_BASE_URL で擬似サーバーへ)

export async function POST(req: Request) {
  // ここでログインしているか・呼ぶ回数を確かめる
  const { input, tools } = (await req.json()) as { input: OpenAI.Responses.ResponseInput; tools: GridAgentToolDefinition[] }
  const response = await openai.responses.create({
    model: 'gpt-6-luna',
    instructions: '作業の木の表を操作するアシスタントです。表を変える前に tasks_get_view で今の見え方を読みます。',
    input,
    tools: tools.map(({ name, description, inputSchema }) => ({ type: 'function', name, description, parameters: inputSchema, strict: true })),
  })
  return Response.json(response.output)
}