// 最小再現: 結合のセルをコピーして、それより小さい結合のセルへ貼ると、下の別の結合まで書き換わる
import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { SpreadsheetGrid, type GridColumn } from '@ishibashi0112/spreadsheet-grid'
import '@ishibashi0112/spreadsheet-grid/style.css'

type Row = { id: string; order: string; date: string; item: string }
const initial: Row[] = [
  { id: 'a1', order: 'A', date: '2025-01-01', item: 'りんご' },
  { id: 'a2', order: 'A', date: '2025-01-01', item: 'みかん' },
  { id: 'a3', order: 'A', date: '2025-01-01', item: 'ぶどう' },
  { id: 'b1', order: 'B', date: '2025-01-02', item: 'もも' },
  { id: 'b2', order: 'B', date: '2025-01-02', item: 'なし' },
  { id: 'c1', order: 'C', date: '2025-01-03', item: 'かき' },
  { id: 'c2', order: 'C', date: '2025-01-03', item: 'くり' },
  { id: 'c3', order: 'C', date: '2025-01-03', item: 'いちご' },
]
const columns: GridColumn<Row>[] = [
  { key: 'order', title: '注文', width: 80, spanRows: true },
  { key: 'date', title: '日付(注文ごとに結合)', width: 70, editable: true, spanRows: ({ rowA, rowB }) => rowA.order === rowB.order && rowA.date === rowB.date },
  { key: 'item', title: '品名', width: 120, editable: true },
]
const rowKeyGetter = (r: Row) => r.id
declare global { interface Window { __rows: () => Row[]; __log: string[][] } }
window.__log = []
function App() {
  const [rows, setRows] = useState(initial)
  window.__rows = () => rows
  return (
    <div style={{ padding: 16 }}>
      <SpreadsheetGrid
        rows={rows}
        onRowsChange={(next) => {
          window.__log.push(next.filter((r, i) => r !== rows[i]).map((r) => `${r.id}=${r.date}`))
          setRows(next)
        }}
        columns={columns}
        rowKeyGetter={rowKeyGetter}
        height={360}
        trackChanges
      />
      <pre id="dump">{rows.map((r) => `${r.id} ${r.order} ${r.date}`).join('\n')}</pre>
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
