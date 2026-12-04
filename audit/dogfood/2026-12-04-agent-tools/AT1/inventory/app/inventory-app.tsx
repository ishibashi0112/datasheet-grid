'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  SpreadsheetGrid,
  type GridColumn,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid';
import { useGridAgentTools, type GridAgentConfirmRequest } from '@ishibashi0112/spreadsheet-grid/ai';
import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport, lastAssistantMessageIsCompleteWithToolCalls } from 'ai';
import { STATUSES, WAREHOUSES, type Item } from '@/lib/inventory';

const yen = (value: unknown) => (typeof value === 'number' ? `${value.toLocaleString('ja-JP')} 円` : String(value ?? ''));

const warehouseLabel = new Map<string, string>(WAREHOUSES.map((o) => [o.value, o.label]));
const statusLabel = new Map<string, string>(STATUSES.map((o) => [o.value, o.label]));

const initialColumns: GridColumn<Item>[] = [
  { key: 'code', title: '品番', width: 100, readOnly: true, filterType: 'text', pinned: 'left' },
  { key: 'name', title: '品名', width: 260, filterType: 'text' },
  {
    key: 'warehouse',
    title: '倉庫',
    width: 100,
    filterType: 'select',
    editor: { type: 'select', options: WAREHOUSES },
    valueFormatter: ({ value }) => warehouseLabel.get(String(value)) ?? String(value ?? ''),
  },
  {
    key: 'stock',
    title: '在庫数',
    width: 100,
    filterType: 'number',
    editor: { type: 'number', min: 0, integer: true },
    validationMode: 'reject',
  },
  { key: 'price', title: '単価', width: 120, filterType: 'number', editor: { type: 'number', min: 0 }, valueFormatter: ({ value }) => yen(value) },
  {
    key: 'status',
    title: '状態',
    width: 110,
    filterType: 'select',
    editor: { type: 'select', options: STATUSES },
    valueFormatter: ({ value }) => statusLabel.get(String(value)) ?? String(value ?? ''),
  },
  { key: 'cost', title: '原価', width: 120, filterType: 'number', editor: { type: 'number', min: 0 }, valueFormatter: ({ value }) => yen(value) },
];

const rowKeyGetter = (row: Item) => row.id;

const EXAMPLES = [
  '在庫 10 以下の東京の品を少ない順に',
  'C-1234 へ移って',
  '単価がいちばん高い品は',
  '在庫 0 の品を発注済みに',
  '選んだセルの合計',
  '原価を教えて',
];

type PendingConfirm = GridAgentConfirmRequest & { resolve: (ok: boolean) => void };

declare global {
  interface Window {
    __grid?: SpreadsheetGridHandle<Item> | null;
    __agentTools?: unknown;
    __log?: { kind: string; at: number; data: unknown }[];
  }
}

function log(kind: string, data: unknown) {
  if (typeof window === 'undefined') return;
  (window.__log ??= []).push({ kind, at: Date.now(), data });
}

export function InventoryApp({ initialRows }: { initialRows: Item[] }) {
  const gridRef = useRef<SpreadsheetGridHandle<Item>>(null);
  const [rows, setRows] = useState(initialRows);
  const [columns, setColumns] = useState(initialColumns);
  const [unsaved, setUnsaved] = useState({ rowCount: 0, cellCount: 0 });
  const [pending, setPending] = useState<PendingConfirm | null>(null);
  const [saveMessage, setSaveMessage] = useState('');
  const [input, setInput] = useState('');

  const confirm = useCallback(
    (request: GridAgentConfirmRequest) =>
      new Promise<boolean>((resolve) => {
        log('confirm', { summary: request.summary, edits: request.edits.length });
        setPending({ ...request, resolve });
      }),
    [],
  );

  const agentTools = useGridAgentTools({
    grid: gridRef,
    columns, // グリッドと同じ列定義
    name: 'inventory',
    description: '商品の在庫の表',
    columnHints: { stock: '個', price: '円・税抜', code: '品番は C-1234 の形', cost: false },
    readRows: true,
    readSelection: true,
    editCells: true,
    confirm,
    onToolCall: ({ name, input, output }) => log('tool', { name, input, output }),
  });

  // 道具が作り直された回数(点検用)
  useEffect(() => {
    log('agentTools', { definitions: agentTools.definitions.map((d) => d.name) });
    window.__agentTools = agentTools;
  }, [agentTools]);

  const chat = useChat({
    transport: new DefaultChatTransport({ api: '/api/chat', body: { tools: agentTools.definitions } }),
    // 道具の結果がそろったら、続きを自動で頼む
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithToolCalls,
    async onToolCall({ toolCall }) {
      const output = await agentTools.execute(toolCall.toolName, toolCall.input);
      chat.addToolOutput({ tool: toolCall.toolName, toolCallId: toolCall.toolCallId, output });
    },
  });

  useEffect(() => {
    window.__grid = gridRef.current;
  });

  const save = async () => {
    const grid = gridRef.current;
    if (!grid) return;
    const changes = grid.getChanges();
    if (changes.rowCount === 0) return;
    const payload = changes.rows.map(({ rowKey, columnKeys, row }) => ({
      id: rowKey,
      changes: Object.fromEntries(columnKeys.map((key) => [key, row[key as keyof Item]])),
    }));
    const res = await fetch('/api/save', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      setSaveMessage('保存に失敗しました');
      return;
    }
    grid.markChangesSaved(changes);
    setSaveMessage(`${changes.rowCount} 行を保存しました`);
  };

  const busy = chat.status === 'submitted' || chat.status === 'streaming';

  return (
    <div className="flex h-full">
      <main className="flex min-w-0 flex-1 flex-col gap-2 p-3">
        <header className="flex items-center gap-3">
          <h1 className="text-lg font-bold">在庫アシスタント</h1>
          <span className="text-sm text-gray-600" data-testid="unsaved">
            未保存 {unsaved.rowCount} 行・{unsaved.cellCount} セル
          </span>
          <button
            type="button"
            className="rounded bg-blue-600 px-3 py-1 text-sm text-white disabled:opacity-40"
            disabled={unsaved.rowCount === 0}
            onClick={() => void save()}
          >
            保存
          </button>
          <span className="text-sm text-green-700" data-testid="save-message">{saveMessage}</span>
        </header>
        <div className="min-h-0 flex-1">
          <SpreadsheetGrid
            ref={gridRef}
            columns={columns}
            onColumnsChange={setColumns}
            rows={rows}
            onRowsChange={(next) => {
              log('rowsChange', { length: next.length });
              setRows(next);
            }}
            rowKeyGetter={rowKeyGetter}
            globalFilterMatch="both"
            trackChanges
            onChangesChange={({ rowCount, cellCount }) => setUnsaved({ rowCount, cellCount })}
            height="100%"
          />
        </div>
      </main>
      <aside className="flex w-[420px] flex-col border-l border-gray-200 bg-gray-50">
        <div className="flex-1 space-y-3 overflow-y-auto p-3 text-sm" data-testid="chat-log">
          {chat.messages.map((message) => (
            <div key={message.id} data-role={message.role} className={message.role === 'user' ? 'text-right' : ''}>
              {message.parts.map((part, i) => {
                if (part.type === 'text') {
                  return (
                    <p
                      key={i}
                      className={`inline-block whitespace-pre-wrap rounded px-2 py-1 ${message.role === 'user' ? 'bg-blue-100' : 'bg-white'}`}
                    >
                      {part.text}
                    </p>
                  );
                }
                if (part.type.startsWith('tool-') || part.type === 'dynamic-tool') {
                  const p = part as { type: string; toolName?: string; state: string; input?: unknown; output?: unknown };
                  const name = p.toolName ?? p.type.slice('tool-'.length);
                  return (
                    <details key={i} className="rounded border border-gray-200 bg-white px-2 py-1 text-xs" data-tool={name}>
                      <summary>
                        🔧 {name} <span className="text-gray-500">({p.state})</span>
                      </summary>
                      <pre className="overflow-x-auto whitespace-pre-wrap">{JSON.stringify({ input: p.input, output: p.output }, null, 1)}</pre>
                    </details>
                  );
                }
                return null;
              })}
            </div>
          ))}
          {chat.error ? <p className="text-red-600">エラー: {chat.error.message}</p> : null}
        </div>
        <div className="flex flex-wrap gap-1 border-t border-gray-200 p-2">
          {EXAMPLES.map((text) => (
            <button
              key={text}
              type="button"
              className="rounded border border-gray-300 bg-white px-2 py-0.5 text-xs disabled:opacity-40"
              disabled={busy}
              onClick={() => void chat.sendMessage({ text })}
            >
              {text}
            </button>
          ))}
        </div>
        <form
          className="flex gap-2 border-t border-gray-200 p-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (!input.trim()) return;
            void chat.sendMessage({ text: input });
            setInput('');
          }}
        >
          <input
            className="flex-1 rounded border border-gray-300 px-2 py-1 text-sm"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="在庫について頼む"
            aria-label="在庫について頼む"
          />
          <button type="submit" className="rounded bg-gray-800 px-3 py-1 text-sm text-white" disabled={busy}>
            送る
          </button>
        </form>
      </aside>
      {pending ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" role="dialog" aria-modal="true" aria-labelledby="confirm-title">
          <div className="w-[420px] rounded bg-white p-4 shadow-lg">
            <h2 id="confirm-title" className="mb-2 font-bold">
              AI が表を書き換えます
            </h2>
            <p className="mb-3 text-sm" data-testid="confirm-summary">{pending.summary}</p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                className="rounded border px-3 py-1 text-sm"
                onClick={() => {
                  pending.resolve(false);
                  setPending(null);
                }}
              >
                やめる
              </button>
              <button
                type="button"
                className="rounded bg-blue-600 px-3 py-1 text-sm text-white"
                onClick={() => {
                  pending.resolve(true);
                  setPending(null);
                }}
              >
                書く
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
