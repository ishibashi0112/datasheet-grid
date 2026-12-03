// 最小の再現: 表の右の余白を押した後、セルを押して Ctrl+V しても貼り付けられない
import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { SpreadsheetGrid } from '@ishibashi0112/spreadsheet-grid'
import '@ishibashi0112/spreadsheet-grid/style.css'
const columns = [
  { key: 'a', title: '件名', width: 200 },
  { key: 'b', title: '場所', width: 200 },
]
const init = Array.from({ length: 50 }, (_, i) => ({ id: i + 1, a: `件名${i + 1}`, b: `場所${i + 1}` }))
function App() {
  const [rows, setRows] = useState(init)
  window.__rows = () => rows
  return (
    <div style={{ padding: 16, height: 500 }}>
      <SpreadsheetGrid ref={(h) => { window.__grid = h }} rows={rows} onRowsChange={setRows} columns={columns} rowKeyGetter={(r) => r.id} height="100%" />
    </div>
  )
}
createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>)
