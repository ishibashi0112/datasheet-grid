import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { SpreadsheetGrid, type GridColumn } from '@ishibashi0112/spreadsheet-grid'
import '@ishibashi0112/spreadsheet-grid/style.css'
type Row = { id: number; day: string | null; text: string }
const rows0: Row[] = Array.from({ length: 30 }, (_, i) => ({ id: i, day: `2026-12-${String((i % 28) + 1).padStart(2, '0')}`, text: 'x' + i }))
const columns: GridColumn<Row>[] = [
  { key: 'day', title: '日付', width: 140, editable: true, editor: { type: 'date' }, filterType: 'dateSet' },
  { key: 'text', title: '文字', width: 140, editable: true },
]
function App() { const [rows, setRows] = useState(rows0); return <SpreadsheetGrid rows={rows} onRowsChange={setRows} columns={columns} rowKeyGetter={(r) => r.id} height={480} /> }
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
