// 開発時の警告: rowKeyGetter なしの trackChanges / trackChanges なしでハンドルのメソッド
import { StrictMode, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@ishibashi0112/spreadsheet-grid/style.css';
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid';

type Row = { id: string; qty: number };
const columns: GridColumn<Row>[] = [{ key: 'id', width: 80, editable: false }, { key: 'qty', width: 100, editor: { type: 'number' } }];
function App() {
  const [rows, setRows] = useState<Row[]>([{ id: 'a', qty: 1 }]);
  const [rows2, setRows2] = useState<Row[]>([{ id: 'a', qty: 1 }]);
  const a = useRef<SpreadsheetGridHandle<Row>>(null);
  const b = useRef<SpreadsheetGridHandle<Row>>(null);
  (window as unknown as Record<string, unknown>).__min = { a, b };
  const only = new URLSearchParams(location.search).get('only');
  if (only === 'a') return <SpreadsheetGrid ref={a} rows={rows} onRowsChange={setRows} columns={columns} trackChanges height={120} />;
  if (only === 'c') return <SpreadsheetGrid rows={rows2} rowKeyGetter={(r) => r.id} columns={columns} trackChanges height={120} />;
  if (only === 'd') return <SpreadsheetGrid rows={rows2} onRowsChange={setRows2} rowKeyGetter={(r) => r.id} columns={columns} trackChanges readOnly height={120} />;
  return (
    <>
      <SpreadsheetGrid ref={a} rows={rows} onRowsChange={setRows} columns={columns} trackChanges height={120} />
      <SpreadsheetGrid ref={b} rows={rows2} onRowsChange={setRows2} rowKeyGetter={(r) => r.id} columns={columns} height={120} />
      <SpreadsheetGrid rows={rows2} rowKeyGetter={(r) => r.id} columns={columns} trackChanges height={120} />
    </>
  );
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
