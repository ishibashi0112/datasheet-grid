// 最小再現: valueFormatter を書かない select 列のセルの表示(search なし / search / loadOptions)
import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { SpreadsheetGrid, type GridColumn, type GridSelectEditorOption } from '@ishibashi0112/spreadsheet-grid';
import '@ishibashi0112/spreadsheet-grid/style.css';

const options: GridSelectEditorOption[] = [
  { value: 'C-001', label: '東京商事' },
  { value: 'C-002', label: '大阪工業' },
];
type Row = { id: number; plain: string; search: string; load: string; loadvf: string; loadvf2: string };
const columns: GridColumn<Row>[] = [
  { key: 'plain', title: 'search なし', width: 150, editable: true, editor: { type: 'select', options } },
  { key: 'search', title: 'search', width: 150, editable: true, editor: { type: 'select', options, search: true } },
  { key: 'load', title: 'loadOptions', width: 150, editable: true, editor: { type: 'select', options, loadOptions: async () => options } },
  { key: 'loadvf', title: 'load+VF', width: 150, editable: true, editor: { type: 'select', options, loadOptions: async () => options }, valueFormatter: ({ value }) => `VF:${String(value)}` },
  { key: 'loadvf2', title: 'load+VF 候補外', width: 150, editable: true, editor: { type: 'select', options: [], loadOptions: async () => options }, valueFormatter: ({ value }) => `VF:${String(value)}` },
];
function App() {
  const [rows, setRows] = useState<Row[]>([{ id: 1, plain: 'C-001', search: 'C-001', load: 'C-001', loadvf: 'C-001', loadvf2: 'C-002' }]);
  return <SpreadsheetGrid rows={rows} onRowsChange={setRows} columns={columns} rowKeyGetter={(r) => r.id} height={300} />;
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
