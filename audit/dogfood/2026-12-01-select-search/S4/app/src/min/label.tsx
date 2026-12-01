// 最小再現: 名前と補足がそれぞれ 100px 前後の候補で、名前の末尾(区別に要る番号)が省略される
import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { SpreadsheetGrid, type GridColumn, type GridSelectEditorOption } from '@ishibashi0112/spreadsheet-grid';
import '@ishibashi0112/spreadsheet-grid/style.css';

const options: GridSelectEditorOption[] = Array.from({ length: 20 }, (_, i) => ({
  value: `EQ-${i}`,
  label: `給水ポンプ P-${String(10 + i).padStart(3, '0')}`,
  description: ['研究棟 3F ボイラー室', '研究棟 B1F 機械室', '本館 2F 屋上', '倉庫棟 1F 発電機室'][i % 4],
}));
type Row = { id: number; a: string | null; b: string | null };
const columns: GridColumn<Row>[] = [
  { key: 'a', title: '幅 200', width: 200, editable: true, editor: { type: 'select', options, search: true }, valueFormatter: ({ value }) => options.find((o) => o.value === value)?.label ?? '' },
  { key: 'b', title: '幅 320', width: 320, editable: true, editor: { type: 'select', options, search: true }, valueFormatter: ({ value }) => options.find((o) => o.value === value)?.label ?? '' },
];
function App() {
  const [rows, setRows] = useState<Row[]>([{ id: 1, a: 'EQ-0', b: 'EQ-0' }, { id: 2, a: null, b: null }]);
  return <SpreadsheetGrid rows={rows} onRowsChange={setRows} columns={columns} rowKeyGetter={(r) => r.id} height={420} />;
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
