// 最小再現: 開閉できるグループを閉じると、右側の列のアクティブセルと選択が別の列へずれる
import { StrictMode, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { SpreadsheetGrid, type GridColumn, type GridColumnGroup, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid'
import '@ishibashi0112/spreadsheet-grid/style.css'

type Row = { id: number; a: number; b1: number; b2: number; c: number; d: number; e: number }
const columns: GridColumn<Row>[] = ['a', 'b1', 'b2', 'c', 'd', 'e'].map((k) => ({ key: k, title: k.toUpperCase(), width: 80 }))
const columnGroups: GridColumnGroup[] = [{ key: 'B', title: 'グループB', collapsible: true, children: ['b1', 'b2'] }]
const initial: Row[] = Array.from({ length: 5 }, (_, i) => ({ id: i, a: i, b1: 10 + i, b2: 20 + i, c: 30 + i, d: 40 + i, e: 50 + i }))

function App() {
  const [rows, setRows] = useState(initial)
  const ref = useRef<SpreadsheetGridHandle<Row>>(null)
  ;(window as any).__grid = ref
  ;(window as any).__rows = rows
  return (
    <div style={{ padding: 16 }}>
      <button id="close" onClick={() => ref.current?.setColumnGroupOpen('B', false)}>B を閉じる</button>
      <div style={{ height: 300, marginTop: 8 }}>
        <SpreadsheetGrid ref={ref} rows={rows} columns={columns} columnGroups={columnGroups} onRowsChange={setRows} rowKeyGetter={(r) => r.id} />
      </div>
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
