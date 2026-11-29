// 最小再現 5: グループ G = [A, B] の B を見出しのドラッグで左の固定ペインへ運び(固定になる)、
// 列メニューの「列の固定 › 固定しない」で外すと、B は中央の先頭(X の前)に戻り、G が [B] X [A] に分かれる(clientSide)
import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { SpreadsheetGrid, type GridColumn, type GridColumnGroup } from '@ishibashi0112/spreadsheet-grid'
import '@ishibashi0112/spreadsheet-grid/style.css'

type Row = { id: number; x: string; a: string; b: string; c: string }
const rows: Row[] = Array.from({ length: 20 }, (_, i) => ({ id: i + 1, x: `x${i + 1}`, a: `a${i + 1}`, b: `b${i + 1}`, c: `c${i + 1}` }))
const initialColumns: GridColumn<Row>[] = [
  { key: 'id', title: 'ID', width: 80, pinned: 'left' },
  { key: 'x', title: 'X(グループなし)', width: 140 },
  { key: 'a', title: 'A', width: 100 },
  { key: 'b', title: 'B', width: 100 },
  { key: 'c', title: 'C(グループなし)', width: 140 },
]
const columnGroups: GridColumnGroup[] = [{ key: 'g', title: 'G', children: ['a', 'b'] }]

function App() {
  const [columns, setColumns] = useState(initialColumns)
  ;(window as unknown as { __cols: unknown }).__cols = columns
  return (
    <SpreadsheetGrid<Row>
      rows={rows}
      columns={columns}
      onColumnsChange={setColumns}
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
