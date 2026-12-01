// 最小の再現: 3 行の表 + 変更の追跡
import { StrictMode, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid';
import '@ishibashi0112/spreadsheet-grid/style.css';

type Row = { id: string; name: string; qty: number | null; memo: string };
const all: GridColumn<Row>[] = [
  { key: 'name', title: '品名', width: 140 },
  { key: 'qty', title: '数量', width: 90, editor: { type: 'number' } },
  { key: 'memo', title: 'メモ', width: 140 },
];

function Min() {
  const ref = useRef<SpreadsheetGridHandle<Row>>(null);
  const [rows, setRows] = useState<Row[]>([
    { id: 'a', name: 'ボルト', qty: 1, memo: '' },
    { id: 'b', name: 'ナット', qty: 2, memo: '' },
    { id: 'c', name: 'ワッシャー', qty: 3, memo: '' },
  ]);
  const [cols, setCols] = useState(all);
  (window as unknown as { __min: unknown }).__min = { grid: () => ref.current, setRows, setCols, all };
  return (
    <div style={{ height: 300, padding: 8 }}>
      <SpreadsheetGrid ref={ref} rows={rows} onRowsChange={setRows} rowKeyGetter={(r) => r.id} columns={cols} trackChanges height="100%" />
    </div>
  );
}
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Min />
  </StrictMode>,
);
