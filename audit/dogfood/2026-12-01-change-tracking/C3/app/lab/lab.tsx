'use client';

// 最小の再現用: 5 行 × 4 列
import { useEffect, useRef, useState } from 'react';
import type { GridColumn, SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid/lite';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';
import { EmployeeGrid } from '../employees/grid';

type Row = { id: number; a: string; b: string; c: number };
const allColumns: GridColumn<Row>[] = [
  { key: 'a', title: 'A', width: 120, pinned: 'left', validate: ({ value }) => (String(value ?? '') === '' ? 'required' : true) },
  { key: 'b', title: 'B', width: 160 },
  { key: 'c', title: 'C', width: 120, editor: { type: 'number' } },
  { key: 'd', title: 'D', width: 300, getValue: (r) => `${r.b} / ${r.c}`, editable: false },
];
const initial: Row[] = Array.from({ length: 5 }, (_, i) => ({ id: i + 1, a: `a${i + 1}`, b: `b${i + 1}`, c: i + 1 }));

export function Lab() {
  const gridRef = useRef<SpreadsheetGridHandle<Row>>(null);
  const [rows, setRows] = useState(initial);
  const [showC, setShowC] = useState(true);
  const columns = showC ? allColumns : allColumns.filter((c) => c.key !== 'c');
  useEffect(() => {
    (window as unknown as { __grid?: unknown; __setShowC?: unknown; __setRows?: unknown }).__grid = gridRef.current;
    (window as unknown as { __setShowC?: unknown }).__setShowC = setShowC;
    (window as unknown as { __setRows?: unknown }).__setRows = setRows;
  });
  return (
    <div style={{ width: 520 }}>
      <EmployeeGrid
        ref={gridRef}
        rows={rows}
        onRowsChange={setRows}
        rowKeyGetter={(r) => r.id}
        columns={columns}
        localeText={localeTextEn}
        trackChanges
        enableContextMenu
        getContextMenuItems={(p) => [...(p.revertItems ?? [])]}
        height={260}
      />
    </div>
  );
}
