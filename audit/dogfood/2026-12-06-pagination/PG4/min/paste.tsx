// ページの末尾で 3 行を貼る → はみ出した 2 行は? onPasteSkipped は?
import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { SpreadsheetGrid, type GridColumn } from '@ishibashi0112/spreadsheet-grid';
import '@ishibashi0112/spreadsheet-grid/style.css';

type Row = { id: number; memo: string };
const columns: GridColumn<Row>[] = [
  { key: 'id', title: 'ID', width: 80, editable: false },
  { key: 'memo', title: 'メモ', width: 160 },
];
declare global { interface Window { __log: string[] } }
window.__log = [];
function App() {
  const [rows, setRows] = useState<Row[]>(Array.from({ length: 30 }, (_, i) => ({ id: i + 1, memo: '' })));
  return (
    <SpreadsheetGrid
      rows={rows}
      onRowsChange={(next) => { window.__log.push('rows: ' + next.filter((r) => r.memo).map((r) => `${r.id}=${r.memo}`).join(',')); setRows(next); }}
      onPasteSkipped={(p) => window.__log.push('skipped: ' + JSON.stringify(p))}
      columns={columns}
      rowKeyGetter={(r) => r.id}
      pagination={{ pageSize: 10 }}
      height="100%"
    />
  );
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
