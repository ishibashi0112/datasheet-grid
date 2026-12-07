import { StrictMode, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid';
import '@ishibashi0112/spreadsheet-grid/style.css';

type Item = { id: string; name: string; qty: number | null; parentId?: string | null };
const q = new URLSearchParams(location.search);
const mode = q.get('menu'); // 'standard' | 'true' | null
const TREE = q.get('tree') === '1';
const initial: Item[] = Array.from({ length: 30 }, (_, i) => ({ id: `R${i + 1}`, name: `品目${i + 1}`, qty: i + 1, parentId: TREE ? (i % 5 === 0 ? null : `R${i - (i % 5) + 1}`) : null }));
const columns: GridColumn<Item>[] = [
  { key: 'name', title: '品名', width: 200, filterType: 'text' },
  { key: 'qty', title: '数量', width: 100, editor: { type: 'number' }, filterType: 'number', aggFunc: 'sum' },
];
let seq = 0;
function App() {
  const [rows, setRows] = useState(initial);
  const ref = useRef<SpreadsheetGridHandle<Item>>(null);
  (window as any).__min = { rows: () => rows, grid: () => ref.current };
  const extra: any = {};
  if (mode === 'standard') extra.enableContextMenu = 'standard';
  if (mode === 'true') {
    extra.enableContextMenu = true;
    extra.getContextMenuItems = (p: any) => [
      { label: 'この行を削除', danger: true, onSelect: () => setRows((prev) => prev.filter((r) => r.id !== p.target.rowKey)) },
    ];
  }
  return (
    <div style={{ height: 500 }}>
      <SpreadsheetGrid<Item>
        ref={ref}
        rows={rows}
        onRowsChange={setRows}
        columns={columns}
        rowKeyGetter={(r) => r.id}
        createRow={() => ({ id: `N${++seq}`, name: '', qty: null })}
        newRow={!TREE && q.get('newRow') !== '0'}
        treeData={TREE ? { getParentKey: (r) => r.parentId ?? null, column: 'name' } : undefined}
        height={480}
        headerFilters={q.get('hf') === '1' || undefined}
        {...extra}
      />
    </div>
  );
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
