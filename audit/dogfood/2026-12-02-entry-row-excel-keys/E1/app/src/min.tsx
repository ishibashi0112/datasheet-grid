// 最小の再現(?case=... で切り替え)。Mantine なし・素の SpreadsheetGrid。
import { StrictMode, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@ishibashi0112/spreadsheet-grid/style.css';
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid';

type Item = { id: string; code: string; name: string; qty: number | null };
const q = new URLSearchParams(location.search);
const flag = (k: string, d: boolean) => (q.has(k) ? q.get(k) !== '0' : d);

const columns: GridColumn<Item>[] = [
  { key: 'code', title: '品番', width: 120 },
  { key: 'name', title: '品名', width: 200 },
  { key: 'qty', title: '数量', width: 100, editor: { type: 'number' }, aggFunc: 'sum' },
];
const initial: Item[] = Array.from({ length: Number(q.get('n') ?? 30) }, (_, i) => ({ id: `r${i + 1}`, code: `A-${i + 1}`, name: `品${i + 1}`, qty: i + 1 }));
let seq = 0;

declare global { interface Window { __min?: { grid: () => SpreadsheetGridHandle<Item> | null; rows: () => Item[]; save: () => Promise<void>; serverRows: () => Item[] } } }

// 擬似サーバー(保存した行をそのまま返す。待ち時間は ?delay=)
const server = new Map(initial.map((r) => [r.id, { ...r }]));
const delay = Number(q.get('delay') ?? 1500);

function App() {
  const gridRef = useRef<SpreadsheetGridHandle<Item>>(null);
  const [rows, setRows] = useState(initial);
  const rowsRef = useRef(rows);
  rowsRef.current = rows;
  const save = async () => {
    const grid = gridRef.current!;
    const changes = grid.getChanges();
    const payload = { insert: changes.added?.map((a) => a.row) ?? [], update: changes.rows.map((c) => c.row), delete: changes.removed?.map((r) => String(r.rowKey)) ?? [] };
    await new Promise((r) => setTimeout(r, delay));
    for (const r of [...payload.insert, ...payload.update]) server.set(r.id, { ...r, name: r.name.trim() });
    for (const id of payload.delete) server.delete(id);
    const returned = [...payload.insert, ...payload.update].map((r) => server.get(r.id)!);
    grid.markChangesSaved(changes);
    if (q.get('apply') === 'refetch') {
      // サーバーの今の全行を渡す
      grid.applyRows([...server.values()].map((r) => ({ ...r })), { asSaved: true });
    } else if (q.get('apply') !== 'none') {
      // 返った行を今の行へ重ねてから asSaved で渡す(返った行だけ渡すと、ほかの行が消えるため)
      const byId = new Map(returned.map((r) => [r.id, r]));
      grid.applyRows((prev) => prev.map((r) => byId.get(r.id) ?? r), { asSaved: true });
    }
  };
  window.__min = { grid: () => gridRef.current, rows: () => rowsRef.current, save, serverRows: () => [...server.values()] };
  return (
    <div style={{ padding: 16 }}>
      <button data-testid="outside" onClick={() => undefined}>外のボタン</button>
      <SpreadsheetGrid
        ref={gridRef}
        rows={rows}
        onRowsChange={setRows}
        columns={columns}
        rowKeyGetter={(r) => r.id}
        createRow={() => ({ id: `new-${++seq}`, code: '', name: '', qty: null })}
        newRow={flag('newRow', true)}
        trackChanges={flag('track', true) ? { rows: true } : false}
        excelShortcuts={flag('excel', true)}
        totalRow={flag('total', false)}
        enableRowSelection={flag('rowsel', false)}
        height={Number(q.get('h') ?? 400)}
      />
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
