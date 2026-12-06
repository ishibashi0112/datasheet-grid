'use client';
// 最小再現: グローバルフィルターを打って 1 ページ目へ戻るときの onPageChange の pageCount / rowCount が絞り込む前の値
import { useRef, useState } from 'react';
import {
  createSpreadsheetGrid,
  paginationFeature,
  filteringFeature,
  type GridColumn,
  type GridPageInfo,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid/lite';

type Row = { id: number; name: string };
const Grid = createSpreadsheetGrid({ features: { pagination: paginationFeature, filtering: filteringFeature } });
const rows: Row[] = Array.from({ length: 1000 }, (_, i) => ({ id: i + 1, name: i % 10 === 0 ? `bolt ${i}` : `nut ${i}` }));
const columns: GridColumn<Row>[] = [
  { key: 'id', title: 'ID', width: 80 },
  { key: 'name', title: 'Name', width: 200 },
];

export function Client() {
  const ref = useRef<SpreadsheetGridHandle<Row>>(null);
  const [last, setLast] = useState<GridPageInfo | null>(null);
  return (
    <div style={{ padding: 16 }}>
      <Grid
        ref={ref}
        rows={rows}
        columns={columns}
        rowKeyGetter={(r) => r.id}
        height={300}
        pagination
        initialState={{ page: 5 }}
        onPageChange={setLast}
      />
      <p data-testid="last">onPageChange: {last ? `page ${last.page + 1} / ${last.pageCount} (${last.rowCount} rows)` : '—'}</p>
    </div>
  );
}
