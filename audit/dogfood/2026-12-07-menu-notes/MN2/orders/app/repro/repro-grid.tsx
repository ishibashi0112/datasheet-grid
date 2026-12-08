'use client';
// Minimal repro (full entry, no lite): 5 rows, 2 columns, standard context menu + notes.
import { useState } from 'react';
import { SpreadsheetGrid, type GridCellNote, type GridColumn } from '@ishibashi0112/spreadsheet-grid';
import '@ishibashi0112/spreadsheet-grid/style.css';

type Row = { id: string; name: string; memo: string };
const columns: GridColumn<Row>[] = [
  { key: 'name', title: 'Name', width: 160 },
  { key: 'memo', title: 'Memo', width: 200 },
];

export function ReproGrid() {
  const [rows, setRows] = useState<Row[]>(() => ['A', 'B', 'C', 'D', 'E'].map((n, i) => ({ id: `r${i + 1}`, name: `Item ${n}`, memo: `memo ${n}` })));
  const [notes, setNotes] = useState<GridCellNote[]>([]);
  if (typeof window !== 'undefined') (window as unknown as { __repro: unknown }).__repro = { rows, notes };
  return (
    <div style={{ height: 300, padding: 16 }}>
      <SpreadsheetGrid<Row>
        rows={rows}
        onRowsChange={setRows}
        columns={columns}
        rowKeyGetter={(r) => r.id}
        createRow={() => ({ id: crypto.randomUUID(), name: '', memo: '' })}
        enableContextMenu="standard"
        cellNotes={notes}
        onCellNotesChange={(next) => setNotes(next)}
      />
    </div>
  );
}
