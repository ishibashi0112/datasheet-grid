// 最小再現: 行グループ + ページ送りで、2 ページ目以降のグループ行の行番号
import { useEffect, useRef } from 'react';
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid';

type Row = { id: string; team: string; name: string };
const rows: Row[] = Array.from({ length: 60 }, (_, i) => ({ id: `r${i}`, team: `チーム${Math.floor(i / 6) + 1}`, name: `社員${i + 1}` }));
const columns: GridColumn<Row>[] = [
  { key: 'team', title: 'チーム', width: 120, rowGroup: true },
  { key: 'name', title: '氏名', width: 160 },
];

export function MinGroup() {
  const ref = useRef<SpreadsheetGridHandle<Row>>(null);
  useEffect(() => {
    (window as unknown as { __min: unknown }).__min = ref.current;
  });
  return <SpreadsheetGrid ref={ref} rows={rows} columns={columns} rowKeyGetter={(r) => r.id} pagination={{ pageSize: 10 }} height={460} />;
}
