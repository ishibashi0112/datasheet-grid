// 最小の再現: 検索の列(search)と検索の無い列を並べる。?w=品番列の幅
import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { SpreadsheetGrid, type GridColumn, type GridSelectEditorOption } from '@ishibashi0112/spreadsheet-grid';
import '@ishibashi0112/spreadsheet-grid/style.css';

type Row = { id: number; a: string | null; b: string | null; c: string | null };
const opts: GridSelectEditorOption[] = Array.from({ length: 300 }, (_, i) => ({
  value: `C-${String(i + 1).padStart(4, '0')}`,
  label: `CAP-N-M16-${i + 1}`,
  description: `六角穴付きボルト M16×${i + 1} ニッケルめっき`,
}));
const w = Number(new URLSearchParams(location.search).get('w') ?? 150);
const columns: GridColumn<Row>[] = [
  { key: 'a', title: '検索あり', width: w, editable: true, editor: { type: 'select', options: opts } },
  { key: 'b', title: '検索なし', width: w, editable: true, editor: { type: 'select', options: opts } },
  { key: 'c', title: 'メモ', width: 200, editable: true },
];
function App() {
  const [rows, setRows] = useState<Row[]>(() => Array.from({ length: 40 }, (_, i) => ({ id: i + 1, a: 'C-0005', b: 'C-0005', c: '' })));
  (window as any).__rows = rows;
  return <SpreadsheetGrid rows={rows} onRowsChange={setRows} columns={columns} rowKeyGetter={(r) => r.id} fillHandle height={420} ariaLabel="repro" />;
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
