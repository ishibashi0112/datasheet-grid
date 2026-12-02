'use client';

import { useEffect, useRef, useState } from 'react';
import {
  changeTrackingFeature,
  createSpreadsheetGrid,
  excelShortcutsFeature,
  motionExtrasFeature,
  newRowFeature,
  type GridColumn,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid/lite';

// Minimal repro page: 2 editable columns (+ optional trailing read-only column), 3 rows.
type Item = { id: string; name: string; qty: number | null; code: string | null };

const Grid = createSpreadsheetGrid({
  features: { newRow: newRowFeature, changeTracking: changeTrackingFeature, excelShortcuts: excelShortcutsFeature },
});

const GridMotion = createSpreadsheetGrid({
  features: {
    newRow: newRowFeature,
    changeTracking: changeTrackingFeature,
    excelShortcuts: excelShortcutsFeature,
    motionExtras: motionExtrasFeature,
  },
});

const GridBare = createSpreadsheetGrid({ features: { newRow: newRowFeature } });

const base: GridColumn<Item>[] = [
  { key: 'name', title: 'Name', width: 160 },
  { key: 'qty', title: 'Qty', width: 100, editor: { type: 'number' } },
];
const withRo: GridColumn<Item>[] = [...base, { key: 'code', title: 'Code', width: 100, editable: false }];

let n = 0;
export function MinGrid({ variant }: { variant: string }) {
  const [rows, setRows] = useState<Item[]>([
    { id: 'a', name: 'Apple', qty: 1, code: 'A' },
    { id: 'b', name: 'Banana', qty: 2, code: 'B' },
    { id: 'c', name: 'Cherry', qty: 3, code: 'C' },
  ]);
  const ref = useRef<SpreadsheetGridHandle<Item>>(null);
  useEffect(() => {
    (window as unknown as { __grid?: unknown; __rows?: unknown }).__grid = ref.current;
    (window as unknown as { __rows?: unknown }).__rows = rows;
  });
  const G = variant.includes('motion') ? GridMotion : variant.includes('bare') ? GridBare : Grid;
  return (
    <div className="p-4">
      <button type="button" className="border px-2" data-testid="before">before</button>
      <div style={{ height: 300 }}>
        <G
          ref={ref}
          rows={rows}
          onRowsChange={setRows}
          columns={variant.includes('ro') ? withRo : base}
          rowKeyGetter={(row) => row.id}
          createRow={() => ({ id: `new-${++n}`, name: '', qty: null, code: null })}
          newRow
          trackChanges={variant.includes('track') ? { rows: true } : undefined}
          excelShortcuts={variant.includes('cutobj') ? { cut: false } : variant.includes('nocut') ? false : variant.includes('excel') ? true : undefined}
          height="100%"
        />
      </div>
      <button type="button" className="border px-2" data-testid="after">after</button>
    </div>
  );
}
