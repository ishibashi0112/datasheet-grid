// 最小再現 4: columnGroups をインラインで書き(描くたびに新しい配列)、間違い(無い列・2 つのグループに同じ列・同じ key)を含める。
// 親が 200ms ごとに描き直すときの警告の回数と、開閉の状態が保たれるかを見る(clientSide)
import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { SpreadsheetGrid, type GridColumn } from '@ishibashi0112/spreadsheet-grid'
import '@ishibashi0112/spreadsheet-grid/style.css'

type Row = { id: number; a: string; b: string; c: string; d: string }
const rows: Row[] = Array.from({ length: 20 }, (_, i) => ({ id: i + 1, a: `a${i + 1}`, b: `b${i + 1}`, c: `c${i + 1}`, d: `d${i + 1}` }))

function App() {
  const [tick, setTick] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 200)
    return () => clearInterval(id)
  }, [])
  const columns: GridColumn<Row>[] = [
    { key: 'a', title: 'A', width: 100 },
    { key: 'b', title: 'B', width: 100 },
    { key: 'c', title: 'C', width: 100 },
    { key: 'd', title: `D (${tick})`, width: 100 },
  ]
  return (
    <SpreadsheetGrid<Row>
      rows={rows}
      columns={columns}
      columnGroups={[
        { key: 'g1', title: 'G1', collapsible: true, children: ['a', 'b', 'nope'] },
        { key: 'g2', title: 'G2', children: ['b', 'c'] },
        { key: 'g1', title: 'G1 の重複', children: ['d'] },
        { key: 'empty', title: '空', children: ['zzz'] },
      ]}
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
