// 公開版 1.9.0 で同じ最小の構成(trackChanges のセルの部分だけ)
import { StrictMode, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { SpreadsheetGrid } from '@ishibashi0112/spreadsheet-grid'
import '@ishibashi0112/spreadsheet-grid/style.css'

const columns = [
  { key: 'name', title: '品名', width: 160, editable: true },
  { key: 'qty', title: '数量', width: 100, editable: true, editor: { type: 'number' } },
]
const rowKeyGetter = (row) => row.id
const initial = [
  { id: 'r1', name: 'りんご', qty: 1 },
  { id: 'r2', name: 'みかん', qty: 2 },
  { id: 'r3', name: 'ぶどう', qty: 3 },
]
function App() {
  const [rows, setRows] = useState(initial)
  window.rows = () => rows
  return (
    <SpreadsheetGrid ref={(h) => { window.grid = h }} rows={rows} onRowsChange={setRows} columns={columns}
      rowKeyGetter={rowKeyGetter} trackChanges height={300} />
  )
}
createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>)
