// 最小再現用: ?pg=1 でページ送り、?loading=1 で読み込みの切り替えボタン
import { StrictMode, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid';
import '@ishibashi0112/spreadsheet-grid/style.css';

type Row = { id: string; name: string; qty: number; memo: string | null };
const rowsInit: Row[] = Array.from({ length: 300 }, (_, i) => ({ id: `R${String(i + 1).padStart(3, '0')}`, name: `名前${i + 1}`, qty: i + 1, memo: new URLSearchParams(location.search).get('nullmemo') === '1' ? null : '' }));
const columns: GridColumn<Row>[] = [
  { key: 'id', title: 'ID', width: 80, editable: false },
  { key: 'name', title: '名前', width: 140 },
  { key: 'qty', title: '数量', width: 100, editor: { type: 'number' } },
  { key: 'memo', title: 'メモ', width: 160 },
];
const params = new URLSearchParams(location.search);
const usePg = params.get('pg') === '1';
const initPage = params.get('init');
const startEmpty = params.get('empty') === '1';
const calls: string[] = [];
Object.assign(window, { calls });

function App() {
  const [rows, setRows] = useState<Row[]>(startEmpty ? [] : rowsInit);
  const [loading, setLoading] = useState(startEmpty);
  const [initialState] = useState(() => (initPage ? { page: Number(initPage) } : undefined));
  useEffect(() => {
    if (!startEmpty) return;
    const t = setTimeout(() => { setRows(rowsInit); setLoading(false); }, 800);
    return () => clearTimeout(t);
  }, []);
  const grid = useRef<SpreadsheetGridHandle<Row>>(null);
  Object.assign(window, { grid, getRows: () => rows, setLoading });
  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <div>
        <button onClick={() => setLoading((v) => !v)}>loading 切替</button> <span id="ld">{String(loading)}</span>
      </div>
      <div style={{ flex: 1, minHeight: 0 }}>
        <SpreadsheetGrid
          ref={grid}
          rows={rows}
          onRowsChange={setRows}
          columns={columns}
          rowKeyGetter={(r) => r.id}
          height="100%"
          fillHandle
          find={{ replace: true }}
          trackChanges
          {...(usePg ? { pagination: { pageSize: 50 } } : {})}
          {...({ loading } as object)}
          {...(initialState ? ({ initialState } as object) : {})}
          {...({ onPageChange: (i: { page: number; pageCount: number }) => calls.push(`page ${i.page}/${i.pageCount}`) } as object)}
          onStateChange={(st) => calls.push(`state page=${(st as { page?: number }).page}`)}
        />
      </div>
    </div>
  );
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
