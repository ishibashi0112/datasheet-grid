// 最小の再現: 表を外して戻すと(タブの切り替え・条件付きの描画)、rows は直した値のままなのに未保存の印と件数が 0 になる。
import { StrictMode, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@ishibashi0112/spreadsheet-grid/style.css';
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid';

type Row = { id: string; name: string; qty: number };
const initial: Row[] = [
  { id: 'a', name: 'ボルト', qty: 1 },
  { id: 'b', name: 'ナット', qty: 2 },
];
const columns: GridColumn<Row>[] = [
  { key: 'id', title: 'ID', width: 80, editable: false },
  { key: 'name', title: '名前', width: 160 },
  { key: 'qty', title: '数量', width: 100, editor: { type: 'number' } },
];
function App() {
  const [rows, setRows] = useState(initial);
  const [shown, setShown] = useState(true);
  const [unsaved, setUnsaved] = useState(0);
  const ref = useRef<SpreadsheetGridHandle<Row>>(null);
  (window as unknown as Record<string, unknown>).__min = { ref, rows: () => rows };
  return (
    <>
      <button id="toggle" onClick={() => setShown((s) => !s)}>表の出し入れ</button>
      <span id="unsaved">未保存 {unsaved} 行</span>
      {shown && (
        <SpreadsheetGrid ref={ref} rows={rows} onRowsChange={setRows} rowKeyGetter={(r) => r.id} columns={columns} trackChanges onChangesChange={(s) => setUnsaved(s.rowCount)} height={200} />
      )}
    </>
  );
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
