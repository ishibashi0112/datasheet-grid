// 最小再現 2: columnDragMotion="live" で、グループに入らない列をグループの間へ運ぶと、
// 退避した列の上のグループの見出しが付いてこない(clientSide)
import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { SpreadsheetGrid, type GridColumn, type GridColumnGroup } from '@ishibashi0112/spreadsheet-grid'
import '@ishibashi0112/spreadsheet-grid/style.css'

type Row = { id: number; a: string; b: string; c: string; d: string; x: string }
const rows: Row[] = Array.from({ length: 20 }, (_, i) => ({ id: i + 1, a: `a${i + 1}`, b: `b${i + 1}`, c: `c${i + 1}`, d: `d${i + 1}`, x: `x${i + 1}` }))
const initialColumns: GridColumn<Row>[] = [
  { key: 'a', title: 'A', width: 100 },
  { key: 'b', title: 'B', width: 100 },
  { key: 'c', title: 'C', width: 100 },
  { key: 'd', title: 'D', width: 100 },
  { key: 'x', title: 'X(グループなし)', width: 160 },
]
const columnGroups: GridColumnGroup[] = [
  { key: 'g1', title: 'グループ1', children: ['a', 'b'] },
  { key: 'g2', title: 'グループ2', children: ['c', 'd'] },
]

function App() {
  const [columns, setColumns] = useState(initialColumns)
  const motion = new URLSearchParams(location.search).get('motion') === 'ghost' ? 'ghost' : 'live'
  return (
    <SpreadsheetGrid<Row>
      rows={rows}
      columns={columns}
      onColumnsChange={setColumns}
      columnGroups={columnGroups}
      columnDragMotion={motion}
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
