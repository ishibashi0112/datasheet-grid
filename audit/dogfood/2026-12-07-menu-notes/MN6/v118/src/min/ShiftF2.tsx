// 最小の再現: Shift+F2 でメモの画面を開いた直後に打った文字が、セルの値になる。
import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { SpreadsheetGrid, type GridCellNote, type GridColumn } from '@ishibashi0112/spreadsheet-grid'
import '@ishibashi0112/spreadsheet-grid/style.css'

type Row = { id: number; name: string }
const columns: GridColumn<Row>[] = [{ key: 'name', title: '品名', width: 200, editable: true }]

function App() {
  const [rows, setRows] = useState<Row[]>([{ id: 1, name: 'ボールペン' }, { id: 2, name: 'ノート' }])
  const [notes, setNotes] = useState<GridCellNote[]>([])
  ;(window as unknown as { __state: unknown }).__state = { rows, notes }
  return (
    <SpreadsheetGrid<Row>
      rows={rows}
      onRowsChange={setRows}
      columns={columns}
      rowKeyGetter={(r) => r.id}
      cellNotes={notes}
      onCellNotesChange={(next) => setNotes(next)}
    />
  )
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
