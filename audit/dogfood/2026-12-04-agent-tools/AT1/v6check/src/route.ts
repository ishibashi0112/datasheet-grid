import { convertToModelMessages, jsonSchema, streamText, tool, type UIMessage } from 'ai';
import type { GridAgentToolDefinition } from '@ishibashi0112/spreadsheet-grid/ai';

export async function POST(req: Request) {
  const body = (await req.json()) as { messages: UIMessage[]; tools: GridAgentToolDefinition[] };
  const tools = Object.fromEntries(
    body.tools.map((t) => [t.name, tool({ description: t.description, inputSchema: jsonSchema(t.inputSchema) })]),
  );
  const result = streamText({
    model: 'anthropic/claude-opus-5.5',
    system: '在庫の表を操作するアシスタントです。',
    messages: await convertToModelMessages(body.messages),
    tools,
  });
  return result.toUIMessageStreamResponse();
}
