'use client';
// 最小再現: autoPageSize の表の高さを縮めて戻すと、ページが前へずれていく
import { useRef, useState } from 'react';
import { createSpreadsheetGrid, paginationFeature, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid/lite';

type Row = { id: number; name: string };
const Grid = createSpreadsheetGrid({ features: { pagination: paginationFeature } });
const rows: Row[] = Array.from({ length: 2000 }, (_, i) => ({ id: i + 1, name: `品目 ${i + 1}` }));
const columns: GridColumn<Row>[] = [
  { key: 'id', title: 'ID', width: 80 },
  { key: 'name', title: 'Name', width: 200 },
];

export function Client() {
  const ref = useRef<SpreadsheetGridHandle<Row>>(null);
  const [h, setH] = useState(600);
  const [log, setLog] = useState<string[]>([]);
  return (
    <div style={{ padding: 16 }}>
      <input data-testid="h" type="range" min={300} max={600} value={h} onChange={(e) => setH(Number(e.target.value))} />
      <span data-testid="hv">{h}</span>
      <div style={{ height: h }}>
        <Grid
          ref={ref}
          rows={rows}
          columns={columns}
          rowKeyGetter={(r) => r.id}
          height="100%"
          pagination={{ autoPageSize: true }}
          onPageChange={(p) => setLog((l) => [...l, `page ${p.page + 1} size ${p.pageSize} first ${p.firstRow + 1}`])}
        />
      </div>
      <pre data-testid="log">{log.join('\n')}</pre>
    </div>
  );
}
