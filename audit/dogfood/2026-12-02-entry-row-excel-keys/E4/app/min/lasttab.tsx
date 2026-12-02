// 最小再現: 下書きの最後の列で(編集せずに)Tab
import { StrictMode, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import '@ishibashi0112/spreadsheet-grid/style.css'
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid'

type Item = { id: string; name: string; qty: number | null }
const columns: GridColumn<Item>[] = [
  { key: 'name', title: '品名', width: 200, editable: true },
  { key: 'qty', title: '数量', width: 100, editable: true, editor: { type: 'number' } },
]
const ime = new URLSearchParams(location.search).has('ime')
function App() {
  const [rows, setRows] = useState<Item[]>([{ id: 'a', name: 'りんご', qty: 1 }])
  const ref = useRef<SpreadsheetGridHandle<Item>>(null)
  ;(window as any).__g = () => ref.current
  ;(window as any).__rows = rows
  return (
    <>
      <button>前</button>
      <SpreadsheetGrid ref={ref} rows={rows} onRowsChange={setRows} columns={columns} rowKeyGetter={(r) => r.id}
        createRow={() => ({ id: crypto.randomUUID(), name: '', qty: null })} newRow imeDirectInput={ime} height={200} />
      <button>後</button>
    </>
  )
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
