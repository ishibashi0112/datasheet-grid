// 最小の再現(Tailwind なし・style.css をそのまま読む)
import { StrictMode, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid'
import '@ishibashi0112/spreadsheet-grid/style.css'

type Row = { id: string; name: string; qty: number | null }
const columns: GridColumn<Row>[] = [
  { key: 'name', title: '品名', width: 160, editable: true },
  { key: 'qty', title: '数量', width: 100, editable: true, editor: { type: 'number' } },
]
const rowKeyGetter = (row: Row) => row.id
let seq = 0
const createRow = (): Row => ({ id: `n${++seq}`, name: '', qty: null })
const initial: Row[] = [
  { id: 'r1', name: 'りんご', qty: 1 },
  { id: 'r2', name: 'みかん', qty: 2 },
  { id: 'r3', name: 'ぶどう', qty: 3 },
]

declare global {
  interface Window {
    grid: SpreadsheetGridHandle<Row> | null
    rows: () => Row[]
  }
}

function App() {
  const [rows, setRows] = useState(initial)
  const ref = useRef<SpreadsheetGridHandle<Row>>(null)
  window.grid = ref.current
  window.rows = () => rows
  return (
    <SpreadsheetGrid
      ref={(h) => { ref.current = h; window.grid = h }}
      rows={rows}
      onRowsChange={setRows}
      columns={columns}
      rowKeyGetter={rowKeyGetter}
      createRow={createRow}
      newRow
      trackChanges={{ rows: true }}
      excelShortcuts
      height={300}
    />
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
