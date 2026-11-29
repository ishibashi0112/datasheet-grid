'use client';

import { useState } from 'react';
import { createSpreadsheetGrid, columnGroupsFeature, type GridColumn } from '@ishibashi0112/spreadsheet-grid/lite';

type Row = { id: number; a: string; b: string; c: string; d: string; e: string };

const Grid = createSpreadsheetGrid({ features: { columnGroups: columnGroupsFeature } });

const columns: GridColumn<Row>[] = [
  { key: 'id', title: 'ID', width: 100, pinned: 'left' },
  { key: 'a', title: 'A', width: 150, pinned: 'left' },
  { key: 'b', title: 'B', width: 150, pinned: 'left' },
  { key: 'c', title: 'C', width: 200 },
  { key: 'd', title: 'D', width: 200 },
  { key: 'e', title: 'E', width: 200 },
];

export function PinGrid({ rows, groups }: { rows: Row[]; groups: boolean }) {
  const [cols] = useState(columns);
  return (
    <div style={{ height: 400 }}>
      <Grid
        rows={rows}
        columns={cols}
        rowKeyGetter={(r) => r.id}
        height="100%"
        columnGroups={groups ? [{ key: 'g', title: 'グループ', children: ['b', 'c'] }] : undefined}
      />
    </div>
  );
}
