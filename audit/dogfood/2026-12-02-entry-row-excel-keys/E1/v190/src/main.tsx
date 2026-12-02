import { StrictMode, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@ishibashi0112/spreadsheet-grid/style.css';
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid';

type Item = { id: string; code: string; name: string; qty: number | null };
const q = new URLSearchParams(location.search);
const columns: GridColumn<Item>[] = [
  { key: 'code', title: '品番', width: 120 },
  { key: 'name', title: '品名', width: 200 },
  { key: 'qty', title: '数量', width: 100, editor: { type: 'number' }, aggFunc: 'sum' },
];
const initial: Item[] = Array.from({ length: 10 }, (_, i) => ({ id: `r${i + 1}`, code: `A-${i + 1}`, name: `品${i + 1}`, qty: i + 1 }));
const server = new Map(initial.map((r) => [r.id, { ...r }]));
const delay = Number(q.get('delay') ?? 1500);
declare global { interface Window { __min?: any } }
function App() {
  const gridRef = useRef<SpreadsheetGridHandle<Item>>(null);
  const [rows, setRows] = useState(initial);
  const rowsRef = useRef(rows); rowsRef.current = rows;
  const save = async () => {
    const grid = gridRef.current!;
    const changes = grid.getChanges();
    await new Promise((r) => setTimeout(r, delay));
    for (const c of changes.rows) server.set(c.row.id, { ...c.row });
    const returned = changes.rows.map((c) => server.get(c.row.id)!);
    grid.markChangesSaved(changes);
    if (q.get('apply') === 'merge') {
      const byId = new Map(returned.map((r) => [r.id, r]));
      grid.applyRows((prev) => prev.map((r) => byId.get(r.id) ?? r), { asSaved: true });
    }
  };
  window.__min = { grid: () => gridRef.current, rows: () => rowsRef.current, save, serverRows: () => [...server.values()] };
  return (
    <div style={{ padding: 16 }}>
      <button data-testid="outside">外のボタン</button>
      <SpreadsheetGrid ref={gridRef} rows={rows} onRowsChange={setRows} columns={columns} rowKeyGetter={(r) => r.id} trackChanges height={400} />
    </div>
  );
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
