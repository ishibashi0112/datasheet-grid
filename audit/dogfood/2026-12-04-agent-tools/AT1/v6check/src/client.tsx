import { useRef } from 'react';
import type { SpreadsheetGridHandle, GridColumn } from '@ishibashi0112/spreadsheet-grid';
import { useGridAgentTools } from '@ishibashi0112/spreadsheet-grid/ai';
import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport, lastAssistantMessageIsCompleteWithToolCalls } from 'ai';

type Item = { id: number; name: string };
const columns: GridColumn<Item>[] = [{ key: 'name', title: '品名', width: 100 }];

export function Chat() {
  const gridRef = useRef<SpreadsheetGridHandle<Item>>(null);
  const agentTools = useGridAgentTools({ grid: gridRef, columns, readRows: true });
  const chat = useChat({
    transport: new DefaultChatTransport({ api: '/api/chat', body: { tools: agentTools.definitions } }),
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithToolCalls,
    async onToolCall({ toolCall }) {
      const output = await agentTools.execute(toolCall.toolName, toolCall.input);
      chat.addToolOutput({ tool: toolCall.toolName, toolCallId: toolCall.toolCallId, output });
    },
  });
  return chat.messages.length;
}
