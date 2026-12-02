// 最小の再現(React 版): src/min.tsx(Solid 版)と同じ
import { StrictMode, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid'
import '@ishibashi0112/spreadsheet-grid/style.css'

type Item = { id: string; name: string; qty: number | null }
const columns: GridColumn<Item>[] = [
  { key: 'name', title: '品名', width: 200, editable: true },
  { key: 'qty', title: '数量', width: 100, editable: true, editor: { type: 'number' } },
]
const rowKey = (row: Item) => row.id
const createRow = () => ({ id: crypto.randomUUID(), name: '', qty: null })

function App() {
  const [rows, setRows] = useState<Item[]>([
    { id: 'a', name: 'りんご', qty: 1 },
    { id: 'b', name: 'みかん', qty: 2 },
  ])
  const gridRef = useRef<SpreadsheetGridHandle<Item>>(null)
  const [log, setLog] = useState('')
  ;(window as unknown as { __rows: () => Item[] }).__rows = () => rows
  return (
    <div style={{ height: '100%' }}>
      <input id="outside" placeholder="グリッドの外の入力欄" />
      <button id="save" onClick={() => { const c = gridRef.current!.getChanges(); setLog(`保存に送る: 追加 ${c.addedCount} 行 / rows ${rows.length}`) }}>保存</button>
      <span id="log">{log}</span>
      <SpreadsheetGrid ref={gridRef} rows={rows} onRowsChange={setRows} columns={columns} rowKeyGetter={rowKey} createRow={createRow} newRow trackChanges={{ rows: true }} height="100%" />
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
