'use client';

// Minimal repro: a draft in the new row + clicking a "Save" button outside the grid.
// The button reads getChanges() in its click handler.
import { useRef, useState } from 'react';
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid';
import { createSpreadsheetGrid, newRowFeature, changeTrackingFeature } from '@ishibashi0112/spreadsheet-grid/lite';
import '@ishibashi0112/spreadsheet-grid/style.css';

const LiteGrid = createSpreadsheetGrid({ features: { newRow: newRowFeature, changeTracking: changeTrackingFeature } });

type Item = { id: string; name: string; note: string };
const columns: GridColumn<Item>[] = [
  { key: 'name', title: 'Name', width: 200 },
  { key: 'note', title: 'Note', width: 200 },
];
let n = 0;

export function MinSave({ variant }: { variant: string }) {
  const [rows, setRows] = useState<Item[]>([{ id: 'a', name: 'Apple', note: '' }]);
  const ref = useRef<SpreadsheetGridHandle<Item>>(null);
  const [log, setLog] = useState<string[]>([]);
  const [count, setCount] = useState(0);
  const G = variant.includes('lite') ? LiteGrid : SpreadsheetGrid;
  return (
    <div style={{ padding: 16 }}>
      <button
        type="button"
        data-testid="save"
        onClick={() => {
          const changes = ref.current!.getChanges();
          setLog((l) => [...l, `click: addedCount=${changes.addedCount}`]);
        }}
      >
        Save ({count})
      </button>
      <div style={{ height: 200 }}>
        <G
          ref={ref}
          rows={rows}
          onRowsChange={setRows}
          columns={columns}
          rowKeyGetter={(row) => row.id}
          createRow={() => ({ id: `new-${++n}`, name: '', note: '' })}
          newRow
          trackChanges={{ rows: true }}
          onChangesChange={variant.includes('occ') ? (c) => setCount(c.addedCount ?? 0) : undefined}
          enableRowSelection={variant.includes('sel')}
          height="100%"
        />
      </div>
      <pre data-testid="log">{log.join('\n')}</pre>
    </div>
  );
}
