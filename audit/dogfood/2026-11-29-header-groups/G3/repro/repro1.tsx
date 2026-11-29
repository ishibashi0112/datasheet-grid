// 最小再現 1: 開閉できるグループを閉じると、アクティブセルが別の列へ移る(clientSide)
import { StrictMode, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { SpreadsheetGrid, type GridColumn, type GridColumnGroup, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid'
import '@ishibashi0112/spreadsheet-grid/style.css'

type Row = { id: number; a: string; b: string; c: string; d: string }
const initialRows: Row[] = Array.from({ length: 20 }, (_, i) => ({ id: i + 1, a: `a${i + 1}`, b: `b${i + 1}`, c: `c${i + 1}`, d: `d${i + 1}` }))
const columns: GridColumn<Row>[] = [
  { key: 'a', title: 'A', width: 100 },
  { key: 'b', title: 'B', width: 100 },
  { key: 'c', title: 'C', width: 100 },
  { key: 'd', title: 'D', width: 100 },
]
// グループ g = A, B, C。閉じると C だけ残す
const columnGroups: GridColumnGroup[] = [{ key: 'g', title: 'グループ', collapsible: { keep: ['c'] }, children: ['a', 'b', 'c'] }]

function App() {
  const [rows, setRows] = useState(initialRows)
  const ref = useRef<SpreadsheetGridHandle<Row>>(null)
  ;(window as unknown as { __grid: unknown }).__grid = ref
  return (
    <SpreadsheetGrid<Row>
      ref={ref}
      rows={rows}
      onRowsChange={setRows}
      columns={columns}
      columnGroups={columnGroups}
      rowKeyGetter={(row) => row.id}
      height="100%"
    />
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
