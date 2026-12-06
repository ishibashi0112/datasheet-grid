// 最小再現: serverSide + ページ送りで getRowCounts()
import { useEffect, useRef } from 'react';
import { SpreadsheetGrid, type GridColumn, type ServerSideDataSource, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid';

type Row = { id: number; name: string };
const all: Row[] = Array.from({ length: 1000 }, (_, i) => ({ id: i, name: `商品${i}` }));
const dataSource: ServerSideDataSource<Row> = {
  getRows: async ({ startIndex, endIndex }) => ({ rows: all.slice(startIndex, endIndex), totalRowCount: all.length }),
};
const columns: GridColumn<Row>[] = [{ key: 'name', title: '品名', width: 160 }];
const paged = new URLSearchParams(location.search).get('pg') !== '0';

export function MinSsrm() {
  const ref = useRef<SpreadsheetGridHandle<Row>>(null);
  useEffect(() => {
    (window as unknown as { __min: unknown }).__min = ref.current;
  });
  return <SpreadsheetGrid ref={ref} dataSource={dataSource} columns={columns} rowKeyGetter={(r) => r.id} pagination={paged ? { pageSize: 50 } : undefined} height={400} />;
}
