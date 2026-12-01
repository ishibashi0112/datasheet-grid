// 最小の再現: 検索の列(search)と検索の無い列を並べる。?w=品番列の幅
import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { SpreadsheetGrid, type GridColumn, type GridSelectEditorOption } from '@ishibashi0112/spreadsheet-grid';
import '@ishibashi0112/spreadsheet-grid/style.css';

type Row = { id: number; a: string | null; b: string | null; c: string | null; d?: string | null };
const opts: GridSelectEditorOption[] = Array.from({ length: 300 }, (_, i) => ({
  value: `C-${String(i + 1).padStart(4, '0')}`,
  label: `CAP-N-M16-${i + 1}`,
  description: `六角穴付きボルト M16×${i + 1} ニッケルめっき`,
}));
const w = Number(new URLSearchParams(location.search).get('w') ?? 150);
const columns: GridColumn<Row>[] = [
  { key: 'a', title: '検索あり', width: w, editable: true, editor: { type: 'select', options: opts, search: true } },
  { key: 'b', title: '検索なし', width: w, editable: true, editor: { type: 'select', options: opts } },
  { key: 'c', title: 'メモ', width: 200, editable: true },
  // 完全一致が後ろにある候補(よく出る順に並べた品番など)
  { key: 'e', title: '完全一致', width: 160, editable: true, editor: { type: 'select', search: true, options: [
    { value: 'A-1000', label: 'A-1000', description: 'よく出る' },
    { value: 'A-100', label: 'A-100', description: 'たまに' },
    { value: 'C-0001', label: '東京商事サービス株式会社', searchText: 'とうきょうしょうじさーびす' },
    { value: 'C-0002', label: '東京商事', searchText: 'とうきょうしょうじ' },
    { value: 'BRG-S-6204', label: 'BRG-S-6204', description: '深溝玉軸受', searchText: 'BRG-S-6204'.replace(/-/g, 'ー') },
    { value: 'BRG-S-6205', label: 'BRG-S-6205', description: '深溝玉軸受' },
  ] } },
  { key: 'd', title: 'loadOptions', width: 160, editable: true, editor: { type: 'select', options: opts.slice(0, 10), loadOptions: async ({ query }) => { await new Promise((r) => setTimeout(r, 300)); return opts.filter((o) => o.label.includes(query)).slice(0, 50); } } },
];
function App() {
  const [rows, setRows] = useState<Row[]>(() => Array.from({ length: 40 }, (_, i) => ({ id: i + 1, a: 'C-0005', b: 'C-0005', c: '', d: 'C-0005' })));
  (window as any).__rows = rows;
  return <SpreadsheetGrid rows={rows} onRowsChange={setRows} columns={columns} rowKeyGetter={(r) => r.id} fillHandle height={420} ariaLabel="repro" />;
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
