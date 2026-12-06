// 最小再現: ?w=900 で表の幅、?loading=1 で読み込み中
import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { SpreadsheetGrid, type GridColumn } from '@ishibashi0112/spreadsheet-grid';
import '@ishibashi0112/spreadsheet-grid/style.css';

type Row = { id: number; name: string };
const columns: GridColumn<Row>[] = [
  { key: 'id', title: 'ID', width: 80 },
  { key: 'name', title: '名前', width: 160 },
];
const initial: Row[] = Array.from({ length: 100 }, (_, i) => ({ id: i + 1, name: `社員 ${i + 1}` }));
const q = new URLSearchParams(location.search);

function App() {
  const [rows, setRows] = useState(q.get('loading') ? [] : initial);
  return (
    <div style={{ width: Number(q.get('w') ?? 1200), height: 400 }}>
      <SpreadsheetGrid
        rows={rows}
        onRowsChange={setRows}
        columns={columns}
        rowKeyGetter={(r) => r.id}
        loading={!!q.get('loading')}
        pagination={{ pageSize: 10, pageSizeOptions: [10, 20, 50] }}
        localeText={q.get('label') ? { paginationLabel: q.get('label')! } : undefined}
        showBottomBar={!q.get('nobar')}
        height="100%"
      />
    </div>
  );
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
