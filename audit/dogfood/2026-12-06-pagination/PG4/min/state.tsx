// ドキュメント(ガイド「ページを覚えておく」)どおり: initialState + onStateChange で localStorage、行は後から読み込む
import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { SpreadsheetGrid, type GridColumn, type GridPageInfo, type GridState } from '@ishibashi0112/spreadsheet-grid';
import '@ishibashi0112/spreadsheet-grid/style.css';

type Row = { id: number; name: string };
const columns: GridColumn<Row>[] = [
  { key: 'id', title: 'ID', width: 80 },
  { key: 'name', title: '名前', width: 160 },
];
declare global { interface Window { __log: string[] } }
window.__log = [];
const saved = JSON.parse(localStorage.getItem('orders-grid') ?? 'null') as GridState | null;
window.__log.push(`saved at start: page=${saved?.page}`);

function App() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    setTimeout(() => {
      setRows(Array.from({ length: 100 }, (_, i) => ({ id: i + 1, name: `社員 ${i + 1}` })));
      setLoading(false);
    }, 1000);
  }, []);
  return (
    <SpreadsheetGrid
      rows={rows}
      onRowsChange={setRows}
      columns={columns}
      rowKeyGetter={(r) => r.id}
      loading={loading}
      pagination={{ pageSize: 10 }}
      initialState={saved ?? undefined}
      onStateChange={(state) => {
        window.__log.push(`onStateChange page=${state.page} (loading=${loading}, rows=${rows.length})`);
        localStorage.setItem('orders-grid', JSON.stringify(state));
      }}
      onPageChange={(info: GridPageInfo) => window.__log.push(`onPageChange page=${info.page} pageCount=${info.pageCount}`)}
      height="100%"
    />
  );
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
