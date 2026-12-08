// 最小再現: clientSide の 1 ファイルの表
import { StrictMode, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { SpreadsheetGrid, type GridCellNote, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid'
import '@ishibashi0112/spreadsheet-grid/style.css'

type Row = { id: number; code: string; name: string; qty: number }
const initial: Row[] = Array.from({ length: 300 }, (_, i) => ({ id: i + 1, code: `P-${i + 1}`, name: `品${(i * 7) % 300}`, qty: i }))
const columns: GridColumn<Row>[] = [
  { key: 'code', title: '品番', width: 100, readOnly: true },
  { key: 'name', title: '品名', width: 160, editable: true, filterType: 'text' },
  { key: 'qty', title: '数', width: 100, editable: true, editor: { type: 'number' }, filterType: 'number' },
]

function Mini() {
  const ref = useRef<SpreadsheetGridHandle<Row>>(null)
  const [rows, setRows] = useState(initial)
  const [notes, setNotes] = useState<GridCellNote[]>([])
  Object.assign(window, { __mini: { ref, getRows: () => rows, getNotes: () => notes, setNotes } })
  return (
    <SpreadsheetGrid<Row>
      ref={ref}
      rows={rows}
      onRowsChange={setRows}
      columns={columns}
      rowKeyGetter={(r) => r.id}
      createRow={() => ({ id: Date.now(), code: '', name: '', qty: 0 })}
      enableContextMenu="standard"
      cellNotes={notes}
      onCellNotesChange={(next) => setNotes(next)}
      height="100%"
    />
  )
}
createRoot(document.getElementById('root')!).render(<StrictMode><Mini /></StrictMode>)
