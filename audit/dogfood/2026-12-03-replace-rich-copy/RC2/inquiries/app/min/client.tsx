'use client';
// Minimal repro: full entry SpreadsheetGrid, 30 rows, find={{ replace: true }}
import { useRef, useState } from 'react';
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid';

type Row = { id: string; name: string; note: string };
const columns: GridColumn<Row>[] = [
  { key: 'id', title: 'ID', width: 80, editable: false },
  { key: 'name', title: 'Name', width: 200 },
  { key: 'note', title: 'Note', width: 300 },
];
const initial: Row[] = Array.from({ length: 30 }, (_, i) => ({ id: `r${i + 1}`, name: i % 3 === 0 ? 'Acme Corp.' : `Shop ${i}`, note: i % 3 === 0 ? 'Acme Corp. called' : 'none' }));

export function Min() {
  const [rows, setRows] = useState(initial);
  const ref = useRef<SpreadsheetGridHandle<Row>>(null);
  (globalThis as { __min?: unknown }).__min = { handle: () => ref.current, rows: () => rows };
  return (
    <div style={{ padding: 16 }}>
      <button onClick={() => ref.current?.openFind({ replace: true })}>Replace…</button>
      <SpreadsheetGrid ref={ref} rows={rows} onRowsChange={setRows} columns={columns} rowKeyGetter={(r) => r.id} height={420} find={{ replace: true }} copyHeaders copyFormat="rich" />
    </div>
  );
}
