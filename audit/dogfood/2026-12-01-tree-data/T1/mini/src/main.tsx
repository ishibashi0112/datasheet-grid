import { StrictMode, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@ishibashi0112/spreadsheet-grid/style.css';
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid';

type Row = { id: string; parentId: string | null; dept: string; name: string; budget: number | null; manager: string };
const q = new URLSearchParams(location.search);
const mode = q.get('mode') ?? 'tree';
const parentOwn = q.get('parentOwn') === '1';

const rows0: Row[] = [];
const depts = ['営業部', '開発部', '総務部'];
rows0.push({ id: 'hq', parentId: null, dept: '本社', name: '本社', budget: parentOwn ? 1000 : null, manager: '社長' });
depts.forEach((d, i) => {
  rows0.push({ id: `d${i}`, parentId: 'hq', dept: d, name: d, budget: parentOwn ? 500 : null, manager: `部長${i}` });
  for (let j = 0; j < 5; j++) rows0.push({ id: `d${i}-s${j}`, parentId: `d${i}`, dept: d, name: `${d}第${j + 1}課`, budget: (i + 1) * 100 + j * 10, manager: `課長${i}${j}` });
});
const rowsForMode = mode === 'tree' ? rows0 : rows0.filter((r) => r.id.includes('-s'));

const columns: GridColumn<Row>[] = [
  ...(mode === 'group' ? [{ key: 'dept', title: '部', width: 100, rowGroup: true } as GridColumn<Row>] : []),
  { key: 'name', title: '名前', width: 200 },
  { key: 'manager', title: '責任者', width: 100 },
  { key: 'budget', title: '予算', width: 100, align: 'right', aggFunc: 'sum', editor: { type: 'number' } },
];
const rowKeyGetter = (r: Row) => r.id;

function App() {
  const [rows, setRows] = useState(rowsForMode);
  const ref = useRef<SpreadsheetGridHandle<Row>>(null);
  (window as any).__app = { grid: () => ref.current, rows: () => rows };
  const extra: Record<string, unknown> = {};
  if (mode === 'tree') extra.treeData = { getParentKey: (r: Row) => r.parentId, column: 'name', ...(q.get('depth') ? { defaultOpenDepth: Number(q.get('depth')) } : {}) };
  if (q.get('total') === '1') extra.totalRow = true;
  if (q.get('track') === '1') { extra.trackChanges = true; }
  return (
    <SpreadsheetGrid ref={ref} rows={rows} onRowsChange={setRows} columns={columns} rowKeyGetter={rowKeyGetter} height={500} {...extra} />
  );
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
