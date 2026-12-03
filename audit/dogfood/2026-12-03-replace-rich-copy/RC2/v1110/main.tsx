import { StrictMode, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid';

type Row = { id: string; name: string; note: string };
const columns: GridColumn<Row>[] = [
  { key: 'id', title: 'ID', width: 80, editable: false },
  { key: 'name', title: 'Name', width: 200 },
  { key: 'note', title: 'Note', width: 300 },
];
const initial: Row[] = Array.from({ length: 30 }, (_, i) => ({ id: `r${i + 1}`, name: i % 3 === 0 ? 'Acme Corp.' : `Shop ${i}`, note: i % 3 === 0 ? 'Acme Corp. called' : 'none' }));

function Min() {
  const [rows, setRows] = useState(initial);
  const ref = useRef<SpreadsheetGridHandle<Row>>(null);
  return (
    <div style={{ padding: 16 }}>
      <button onClick={() => ref.current?.openFind()}>Find…</button>
      <SpreadsheetGrid ref={ref} rows={rows} onRowsChange={setRows} columns={columns} rowKeyGetter={(r) => r.id} height={420} find />
    </div>
  );
}
createRoot(document.getElementById('root')!).render(<StrictMode><Min /></StrictMode>);
