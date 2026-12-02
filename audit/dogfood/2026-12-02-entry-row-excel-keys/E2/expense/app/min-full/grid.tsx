'use client';

import { useEffect, useRef, useState } from 'react';
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid';
import '@ishibashi0112/spreadsheet-grid/style.css';

// Same as /min?v=ro but with the full entry.
type Item = { id: string; name: string; qty: number | null; code: string | null };
const columns: GridColumn<Item>[] = [
  { key: 'name', title: 'Name', width: 160 },
  { key: 'qty', title: 'Qty', width: 100, editor: { type: 'number' } },
  { key: 'code', title: 'Code', width: 100, editable: false },
];
let n = 0;
export function FullGrid() {
  const [rows, setRows] = useState<Item[]>([
    { id: 'a', name: 'Apple', qty: 1, code: 'A' },
    { id: 'b', name: 'Banana', qty: 2, code: 'B' },
  ]);
  const ref = useRef<SpreadsheetGridHandle<Item>>(null);
  useEffect(() => {
    (window as unknown as { __grid?: unknown }).__grid = ref.current;
    (window as unknown as { __rows?: unknown }).__rows = rows;
  });
  return (
    <div className="p-4">
      <div style={{ height: 300 }}>
        <SpreadsheetGrid
          ref={ref}
          rows={rows}
          onRowsChange={setRows}
          columns={columns}
          rowKeyGetter={(row) => row.id}
          createRow={() => ({ id: `new-${++n}`, name: '', qty: null, code: null })}
          newRow
          trackChanges={{ rows: true }}
          height="100%"
        />
      </div>
      <button type="button" className="border px-2" data-testid="after">after</button>
    </div>
  );
}
