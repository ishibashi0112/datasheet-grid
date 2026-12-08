'use client';
// Custom menu only (enableContextMenu={true}), works on 1.17.0 too: placement of a long menu opened with Shift+F10
import { useState } from 'react';
import { SpreadsheetGrid, type GridColumn, type GridContextMenuItem } from '@ishibashi0112/spreadsheet-grid';
import '@ishibashi0112/spreadsheet-grid/style.css';

type Row = { id: string; name: string; memo: string };
const columns: GridColumn<Row>[] = [
  { key: 'name', title: 'Name', width: 160 },
  { key: 'memo', title: 'Memo', width: 200 },
];
const items: GridContextMenuItem[] = Array.from({ length: 16 }, (_, i) => ({ label: `Item ${i + 1}`, onSelect: () => {} }));

export function ReproGrid() {
  const [rows, setRows] = useState<Row[]>(() => Array.from({ length: 30 }, (_, i) => ({ id: `r${i + 1}`, name: `Item ${i + 1}`, memo: `memo ${i + 1}` })));
  return (
    <div style={{ height: 600, padding: 16 }}>
      <SpreadsheetGrid<Row> rows={rows} onRowsChange={setRows} columns={columns} rowKeyGetter={(r) => r.id} enableContextMenu getContextMenuItems={() => items} />
    </div>
  );
}
