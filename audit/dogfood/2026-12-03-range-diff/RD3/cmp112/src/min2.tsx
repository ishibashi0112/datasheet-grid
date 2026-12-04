// 最小再現: baseline の表で onRowsChange の中の getChanges() がその変更を含まない
import { StrictMode, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid'
import '@ishibashi0112/spreadsheet-grid/style.css'

type Row = { id: number; name: string; qty: number }
const saved: Row[] = [
  { id: 1, name: 'りんご', qty: 1 },
  { id: 2, name: 'みかん', qty: 2 },
  { id: 3, name: 'ぶどう', qty: 3 },
]
const columns: GridColumn<Row>[] = [
  { key: 'name', title: '品名', width: 120, editable: true },
  { key: 'qty', title: '数', width: 80, editable: true, editor: { type: 'number' } },
]
const useBaseline = !location.search.includes('mode=true')
const log: string[] = []
;(window as unknown as { __log: string[] }).__log = log

function App() {
  const ref = useRef<SpreadsheetGridHandle<Row>>(null)
  const [rows, setRows] = useState(saved)
  return (
    <div style={{ height: 240 }}>
      <SpreadsheetGrid
        ref={ref}
        rows={rows}
        onRowsChange={(next) => {
          const c = ref.current?.getChanges()
          log.push(`in onRowsChange: cellCount=${c?.cellCount} rows=${JSON.stringify(c?.rows.map((r) => [r.rowKey, r.columnKeys]))}`)
          setRows(next)
        }}
        rowKeyGetter={(row) => row.id}
        columns={columns}
        height="100%"
        trackChanges={useBaseline ? { baseline: saved } : true}
      />
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
