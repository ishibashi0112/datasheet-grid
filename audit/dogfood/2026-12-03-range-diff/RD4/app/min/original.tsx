// 最小再現: trackChanges の showOriginal と autoHeight の列
import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { SpreadsheetGrid, type GridColumn } from '@ishibashi0112/spreadsheet-grid'
import '@ishibashi0112/spreadsheet-grid/style.css'

type Row = { id: number; title: string; note: string; qty: number }
const before: Row[] = [
  { id: 1, title: '短い', note: '甲は乙に対し、委託料を毎月末日締め翌月末日までに支払う。', qty: 1 },
  { id: 2, title: 'とても長い見出しの文字がここに入ります(前)', note: '短い', qty: 2 },
  { id: 3, title: '変えない', note: '変えない', qty: 3 },
]
const after: Row[] = [
  { id: 1, title: '短い', note: '甲は乙に対し、委託料を毎月末日締め翌々月末日までに支払う。', qty: 1 },
  { id: 2, title: 'とても長い見出しの文字がここに入ります(後)', note: '短い', qty: 20 },
  { id: 3, title: '変えない', note: '変えない', qty: 3 },
]
const columns: GridColumn<Row>[] = [
  { key: 'title', title: '見出し', width: 200 },
  { key: 'note', title: '本文(autoHeight)', width: 320, autoHeight: true },
  { key: 'qty', title: '数', width: 80, align: 'right' },
]
function App() {
  const params = new URLSearchParams(location.search)
  const [rows, setRows] = useState(after)
  return (
    <SpreadsheetGrid
      rows={rows}
      onRowsChange={setRows}
      columns={columns}
      rowKeyGetter={(row) => row.id}
      height={400}
      autoHeight={params.get('auto') !== '0'}
      trackChanges={{ baseline: before, showOriginal: true }}
    />
  )
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
