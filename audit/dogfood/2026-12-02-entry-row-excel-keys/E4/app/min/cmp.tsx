// 1.9.0 と候補で同じ: select の空のセルで一致しない文字 → Tab / imeDirectInput の読み上げ
import { StrictMode, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import '@ishibashi0112/spreadsheet-grid/style.css'
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid'

type Row = { id: string; date: string; employee: string | null; note: string }
const EMP = [{ value: 'E001', label: '佐藤 健太' }, { value: 'E002', label: '鈴木 美咲' }]
const columns: GridColumn<Row>[] = [
  { key: 'date', title: '日付', width: 130, pinned: 'left', editor: { type: 'date' } },
  { key: 'employee', title: '社員', width: 140, editor: { type: 'select', options: EMP }, valueFormatter: ({ value }) => EMP.find((e) => e.value === value)?.label ?? '' },
  { key: 'note', title: '備考', width: 200 },
]
const ime = new URLSearchParams(location.search).has('ime')
function App() {
  const [rows, setRows] = useState<Row[]>(Array.from({ length: 30 }, (_, i) => ({ id: 'r' + i, date: '2026-06-01', employee: i === 1 ? null : 'E001', note: '' })))
  const ref = useRef<SpreadsheetGridHandle<Row>>(null)
  ;(window as any).__g = () => ref.current
  ;(window as any).__rows = rows
  return <SpreadsheetGrid ref={ref} rows={rows} onRowsChange={setRows} columns={columns} rowKeyGetter={(r) => r.id} imeDirectInput={ime} showCopyRange height={300} />
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
