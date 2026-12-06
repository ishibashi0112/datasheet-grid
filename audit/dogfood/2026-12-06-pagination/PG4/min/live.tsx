// 最小再現: 2 ページ目以降で絞り込むと、aria-live の行の範囲が絞り込む前の件数のまま
import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { SpreadsheetGrid, type GridColumn } from '@ishibashi0112/spreadsheet-grid';
import '@ishibashi0112/spreadsheet-grid/style.css';

type Row = { id: number; name: string };
const columns: GridColumn<Row>[] = [
  { key: 'id', title: 'ID', width: 80 },
  { key: 'name', title: '名前', width: 160, filterType: 'text' },
];
const initial: Row[] = Array.from({ length: 100 }, (_, i) => ({ id: i + 1, name: i % 3 === 0 ? `営業 ${i + 1}` : `総務 ${i + 1}` }));

function App() {
  const [rows, setRows] = useState(initial);
  return (
    <SpreadsheetGrid rows={rows} onRowsChange={setRows} columns={columns} rowKeyGetter={(r) => r.id} pagination={{ pageSize: 10 }} height="100%" />
  );
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
