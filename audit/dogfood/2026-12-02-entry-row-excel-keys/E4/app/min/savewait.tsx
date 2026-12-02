// 最小再現: 保存を待つ間に、送った行を消す
import { StrictMode, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import '@ishibashi0112/spreadsheet-grid/style.css'
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle, type GridChanges } from '@ishibashi0112/spreadsheet-grid'

type Item = { id: string; name: string; qty: number | null }
const columns: GridColumn<Item>[] = [
  { key: 'name', title: '品名', width: 200 },
  { key: 'qty', title: '数量', width: 100, editor: { type: 'number' } },
]
const initial: Item[] = [{ id: 'a', name: 'りんご', qty: 1 }, { id: 'b', name: 'みかん', qty: 2 }]
let server: Item[] = initial.map((r) => ({ ...r }))
let seq = 0
function App() {
  const [rows, setRows] = useState<Item[]>(initial)
  const ref = useRef<SpreadsheetGridHandle<Item>>(null)
  const w = window as any
  w.__g = () => ref.current
  w.__rows = rows
  w.__server = () => server
  // 保存: 送る内容を作って、__resolve() で応答を返す
  w.__startSave = () => {
    const g = ref.current!
    const changes: GridChanges<Item> = g.getChanges()
    const payload = { insert: changes.added?.map((a) => a.row) ?? [], update: changes.rows.map((r) => r.row), del: changes.removed?.map((r) => r.rowKey) ?? [] }
    w.__payload = JSON.parse(JSON.stringify(payload))
    w.__resolve = () => {
      const del = new Set(payload.del)
      server = server.filter((r) => !del.has(r.id))
      for (const u of payload.update) server = server.map((r) => (r.id === u.id ? { ...u } : r))
      for (const ins of payload.insert) server.push({ ...ins })
      g.markChangesSaved(changes)
      g.applyRows(server.map((r) => ({ ...r })), { asSaved: true })
    }
  }
  return (
    <SpreadsheetGrid ref={ref} rows={rows} onRowsChange={setRows} columns={columns} rowKeyGetter={(r) => r.id}
      createRow={() => ({ id: `n${++seq}`, name: '', qty: null })} newRow trackChanges={{ rows: true }} height={240} />
  )
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
