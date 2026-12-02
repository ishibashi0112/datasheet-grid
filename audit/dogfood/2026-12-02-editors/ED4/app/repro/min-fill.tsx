// 最小再現: editorForRow の列で、Ctrl+D / Ctrl+Enter / フィルハンドルが書く先の行のエディタで値を読まない
import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { SpreadsheetGrid, type GridColumn, type GridColumnEditor } from '@ishibashi0112/spreadsheet-grid'
import '@ishibashi0112/spreadsheet-grid/style.css'

type Row = { id: number; kind: 'text' | 'flag' | 'tags' | 'time'; value: unknown }
const TAGS = [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }]
const EDITORS: Record<Row['kind'], GridColumnEditor<Row> | undefined> = {
  text: undefined,
  flag: { type: 'checkbox' },
  tags: { type: 'select', multiple: true, options: TAGS },
  time: { type: 'time' },
}
const columns: GridColumn<Row>[] = [
  { key: 'kind', title: '種類', width: 100 },
  { key: 'value', title: '値', width: 200, editable: true, editor: { type: 'text' }, editorForRow: (row) => EDITORS[row.kind] },
]
const initial: Row[] = [
  { id: 1, kind: 'text', value: 'hello' },
  { id: 2, kind: 'flag', value: false },
  { id: 3, kind: 'tags', value: ['a'] },
  { id: 4, kind: 'time', value: '09:00' },
]
declare global { interface Window { __minRows: Row[] } }
function App() {
  const [rows, setRows] = useState(initial)
  window.__minRows = rows
  return <SpreadsheetGrid rows={rows} onRowsChange={setRows} columns={columns} rowKeyGetter={(r) => r.id} excelShortcuts fillHandle height={300} />
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
