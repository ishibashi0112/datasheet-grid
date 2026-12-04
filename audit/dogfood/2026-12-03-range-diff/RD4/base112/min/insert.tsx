import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { SpreadsheetGrid, type GridColumn } from '@ishibashi0112/spreadsheet-grid'
import '@ishibashi0112/spreadsheet-grid/style.css'

type Row = { id: number; name: string }
const columns: GridColumn<Row>[] = [{ key: 'name', title: '名前', width: 200, editable: true }]
function App() {
  const ime = new URLSearchParams(location.search).get('ime') === '1'
  const [rows, setRows] = useState<Row[]>([{ id: 1, name: 'あ' }, { id: 2, name: 'い' }])
  ;(window as unknown as { rows: Row[] }).rows = rows
  return <SpreadsheetGrid rows={rows} onRowsChange={setRows} columns={columns} rowKeyGetter={(r) => r.id} height={200} imeDirectInput={ime} />
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
