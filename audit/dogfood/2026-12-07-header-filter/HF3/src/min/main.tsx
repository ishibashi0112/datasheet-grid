// 最小再現: 20 行・3 列。?operators で条件のボタン
import { StrictMode, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import '@ishibashi0112/spreadsheet-grid/style.css'
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid'

type Row = { id: string; name: string; qty: number; status: string }
const NAMES = ['佐藤', '鈴木', '高橋', '田中', '伊藤']
const initialRows: Row[] = Array.from({ length: 20 }, (_, i) => ({ id: `R${i + 1}`, name: NAMES[i % 5]!, qty: (i + 1) * 100, status: i % 3 === 0 ? 'open' : 'done' }))
const columns: GridColumn<Row>[] = [
  { key: 'name', title: '名前', width: 120, filterType: 'text' },
  { key: 'qty', title: '数量', width: 120, filterType: 'number', editor: { type: 'number' } },
  {
    key: 'status', title: '状態', width: 120, filterType: 'select',
    editor: { type: 'select', options: [{ value: 'open', label: '未完了' }, { value: 'done', label: '完了' }] },
    ...(new URLSearchParams(location.search).has('nofo') ? {} : { filterOptions: [{ value: 'open', label: '未完了' }, { value: 'done', label: '完了' }] }),
  },
]
const ops = new URLSearchParams(location.search).has('operators')

function App() {
  const ref = useRef<SpreadsheetGridHandle<Row>>(null)
  const [rows, setRows] = useState(initialRows)
  const [log, setLog] = useState('')
  return (
    <div style={{ padding: 16 }}>
      <button id="apply-raw-empty" onClick={() => ref.current?.applyState({ filters: { globalText: '', columnFilters: { qty: { kind: 'number', raw: '', parsed: { mode: 'comparison', operator: '<', value: 300 }, second: { join: 'or', condition: { mode: 'comparison', operator: '>=', value: 1800 } } } } } })}>
        raw: '' で「300 未満 または 1800 以上」
      </button>
      <button id="apply-raw-text" onClick={() => ref.current?.applyState({ filters: { globalText: '', columnFilters: { qty: { kind: 'number', raw: '300 未満', parsed: { mode: 'comparison', operator: '<', value: 300 }, second: { join: 'or', condition: { mode: 'comparison', operator: '>=', value: 1800 } } } } } })}>
        raw: '300 未満' で同じ条件
      </button>
      <input id="outside" placeholder="グリッドの外" />
      <SpreadsheetGrid
        ref={ref}
        rows={rows}
        onRowsChange={setRows}
        columns={columns}
        rowKeyGetter={(r) => r.id}
        height={400}
        headerFilters={ops ? { operators: true } : true}
        filterConditions={2}
        onFiltersChange={(f) => setLog(JSON.stringify(f.columnFilters))}
      />
      <pre id="log">{log}</pre>
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
