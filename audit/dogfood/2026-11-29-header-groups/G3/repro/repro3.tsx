// 最小再現 3: グループ G = [X, S = [Y, Z]]。Y だけ左に固定した状態で、左のペインの G の掴み手を中央へ運ぶと、
// 置ける位置が中央の G の両端だけになり、X の前に落ちて入れ子の S が [Y] X [Z] に分かれる(clientSide)
import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { SpreadsheetGrid, type GridColumn, type GridColumnGroup } from '@ishibashi0112/spreadsheet-grid'
import '@ishibashi0112/spreadsheet-grid/style.css'

type Row = { id: number; x: string; y: string; z: string; w: string; v: string }
const rows: Row[] = Array.from({ length: 20 }, (_, i) => ({ id: i + 1, x: `x${i + 1}`, y: `y${i + 1}`, z: `z${i + 1}`, w: `w${i + 1}`, v: `v${i + 1}` }))
const initialColumns: GridColumn<Row>[] = [
  { key: 'y', title: 'Y', width: 100, pinned: 'left' },
  { key: 'x', title: 'X', width: 100 },
  { key: 'z', title: 'Z', width: 100 },
  { key: 'w', title: 'W(グループなし)', width: 140 },
  { key: 'v', title: 'V(グループなし)', width: 140 },
]
const columnGroups: GridColumnGroup[] = [{ key: 'g', title: 'G', children: ['x', { key: 's', title: 'S', children: ['y', 'z'] }] }]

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
