'use client';
// 最小の再現: 縦の結合 1 列 + 横の結合 1 か所
import { useRef, useState } from 'react';
import { createSpreadsheetGrid, cellSpanFeature, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid/lite';
import '@ishibashi0112/spreadsheet-grid/style.css';

const Grid = createSpreadsheetGrid({ features: { cellSpan: cellSpanFeature } });

type Row = { id: number; group: string; name: string; a: string; b: string; c: string };
const initial: Row[] = Array.from({ length: 12 }, (_, i) => ({
  id: i + 1,
  group: i < 9 ? 'G1' : 'G2',
  name: `名前${i + 1}`,
  a: i === 6 ? 'span3' : `a${i + 1}`,
  b: `b${i + 1}`,
  c: `c${i + 1}`,
}));
const columns: GridColumn<Row>[] = [
  { key: 'group', title: 'Group', width: 100, spanRows: true },
  { key: 'name', title: 'Name', width: 100 },
  { key: 'a', title: 'A', width: 100, colSpan: ({ value }) => (value === 'span3' ? 3 : 1) },
  { key: 'b', title: 'B', width: 100 },
  { key: 'c', title: 'C', width: 100 },
];

declare global {
  interface Window {
    __repro?: SpreadsheetGridHandle<Row> | null;
    __reproChanges?: Row[][];
  }
}

export function Repro() {
  const [rows, setRows] = useState(initial);
  const ref = useRef<SpreadsheetGridHandle<Row>>(null);
  return (
    <div style={{ height: 600 }}>
      <Grid
        ref={(h) => {
          ref.current = h;
          window.__repro = h;
        }}
        rows={rows}
        onRowsChange={(next) => {
          (window.__reproChanges ??= []).push(next.filter((r, i) => r !== rows[i]));
          setRows(next);
        }}
        columns={columns}
        rowKeyGetter={(r) => r.id}
        height="100%"
      />
    </div>
  );
}
