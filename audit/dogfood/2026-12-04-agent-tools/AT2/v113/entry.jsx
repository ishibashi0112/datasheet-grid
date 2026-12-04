import { useRef } from 'react'
import { createRoot } from 'react-dom/client'
import { SpreadsheetGrid } from '@ishibashi0112/spreadsheet-grid'
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en'
const all = Array.from({ length: 300 }, (_, i) => ({ id: i + 1, name: `item ${i + 1}`, memo: 'memo ' + i }))
window.failWrites = true
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const dataSource = {
  getRows: async ({ startIndex, endIndex }) => { await wait(100); return { rows: all.slice(startIndex, endIndex), totalRowCount: all.length } },
  updateRows: async () => { await wait(200); if (window.failWrites) throw new Error('fail') },
}
const columns = [
  { key: 'name', title: 'Name', width: 200 },
  { key: 'memo', title: 'Memo', width: 180 },
]
function App() {
  const ref = useRef(null)
  window.grid = () => ref.current
  return <div style={{ width: 420 }}><SpreadsheetGrid ref={ref} columns={columns} dataSource={dataSource} rowKeyGetter={(r) => r.id} height={400} localeText={localeTextEn} /></div>
}
createRoot(document.getElementById('root')).render(<App />)
