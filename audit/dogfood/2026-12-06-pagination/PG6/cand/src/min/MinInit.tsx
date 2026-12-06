// 最小再現: initialState の page と、行が 0 の間の getState / onStateChange
import { useEffect, useRef, useState } from 'react';
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid';

type Row = { id: number; name: string };
const columns: GridColumn<Row>[] = [{ key: 'name', title: '名前', width: 160 }];
const w = window as unknown as { __min: unknown; __minLog: unknown[] };
w.__minLog = [];

export function MinInit() {
  const ref = useRef<SpreadsheetGridHandle<Row>>(null);
  const [rows, setRows] = useState<Row[]>([]);
  useEffect(() => {
    w.__min = ref.current;
  });
  useEffect(() => {
    const t = setTimeout(() => setRows(Array.from({ length: 500 }, (_, i) => ({ id: i, name: `行${i}` }))), 1500);
    return () => clearTimeout(t);
  }, []);
  return (
    <SpreadsheetGrid
      ref={ref}
      rows={rows}
      columns={columns}
      rowKeyGetter={(r) => r.id}
      loading={rows.length === 0}
      pagination
      initialState={{ page: 4 }}
      onStateChange={(s) => w.__minLog.push(['onStateChange', s.page])}
      onPageChange={(i) => w.__minLog.push(['onPageChange', i.page])}
      height={400}
    />
  );
}
