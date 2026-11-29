// 最小再現: グループの見出しの Shift+クリックで左へ広げると、最初に選んだグループの列が一部抜ける
import { StrictMode, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { SpreadsheetGrid, type GridColumn, type GridColumnGroup, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid'
import '@ishibashi0112/spreadsheet-grid/style.css'

type Row = Record<string, number> & { id: number }
const keys = ['a', 'b1', 'b2', 'b3', 'c1', 'c2', 'c3']
const columns: GridColumn<Row>[] = keys.map((k) => ({ key: k, title: k.toUpperCase(), width: 90 }))
const columnGroups: GridColumnGroup[] = [
  { key: 'B', title: 'グループB', children: ['b1', 'b2', 'b3'] },
  { key: 'C', title: 'グループC', children: ['c1', 'c2', 'c3'] },
]
const initial: Row[] = Array.from({ length: 5 }, (_, i) => Object.fromEntries([['id', i], ...keys.map((k, j) => [k, i * 10 + j])]) as Row)

function App() {
  const [rows, setRows] = useState(initial)
  const ref = useRef<SpreadsheetGridHandle<Row>>(null)
  ;(window as any).__grid = ref
  return (
    <div style={{ padding: 16, height: 320 }}>
      <SpreadsheetGrid ref={ref} rows={rows} columns={columns} columnGroups={columnGroups} onRowsChange={setRows} rowKeyGetter={(r) => r.id} />
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
