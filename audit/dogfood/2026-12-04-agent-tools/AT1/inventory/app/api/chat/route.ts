import { convertToModelMessages, jsonSchema, streamText, tool, type UIMessage } from 'ai';
import type { GridAgentToolDefinition } from '@ishibashi0112/spreadsheet-grid/ai';
import { mockModel } from '@/lib/mock-model';

export async function POST(req: Request) {
  // ここでログインしているか・呼ぶ回数を確かめる
  const body = (await req.json()) as { messages: UIMessage[]; tools: GridAgentToolDefinition[] };
  const tools = Object.fromEntries(
    body.tools.map((t) => [t.name, tool({ description: t.description, inputSchema: jsonSchema(t.inputSchema) })]),
  );
  const result = streamText({
    // 本物は AI Gateway の 'anthropic/claude-opus-5.5'。コンテナでは模擬モデル
    model: process.env.AI_GATEWAY_API_KEY ? 'anthropic/claude-opus-5.5' : mockModel,
    system: '在庫の表を操作するアシスタントです。表を変える前に inventory_get_view で今の見え方を読みます。',
    messages: await convertToModelMessages(body.messages),
    tools,
  });
  return result.toUIMessageStreamResponse();
}
