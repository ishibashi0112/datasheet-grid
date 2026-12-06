// 最小再現(1 ファイル)。?rows=100000&auto=1&ps=10
import { StrictMode, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { SpreadsheetGrid, type GridColumn, type GridPageInfo, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid'
import '@ishibashi0112/spreadsheet-grid/style.css'

type Row = { id: number; name: string; qty: number; memo: string }
const q = new URLSearchParams(location.search)
const COUNT = Number(q.get('rows') ?? 100000)
const AUTO = q.get('auto') !== '0'
const PS = Number(q.get('ps') ?? 50)
const columns: GridColumn<Row>[] = [
  { key: 'id', title: 'ID', width: 90 },
  { key: 'name', title: '品名', width: 200, editable: true },
  { key: 'qty', title: '数量', width: 100, editable: true, editor: { type: 'number' } },
  { key: 'memo', title: 'メモ', width: 200, editable: true },
]
const rowKeyGetter = (row: Row) => row.id
declare global {
  interface Window { __mgrid: SpreadsheetGridHandle<Row> | null; __pc: GridPageInfo[]; __skipped: unknown[]; __rows: () => Row[] }
}
window.__pc = []
window.__skipped = []

function App() {
  const make = () => Array.from({ length: COUNT }, (_, i) => ({ id: i + 1, name: `商品${i + 1}`, qty: i % 100, memo: '' }))
  const LATE = q.has('late')
  const [rows, setRows] = useState<Row[]>(() => (LATE ? [] : make()))
  const [loading, setLoading] = useState(LATE)
  useEffect(() => {
    if (!LATE) return
    const t = setTimeout(() => { setRows(make()); setLoading(false) }, 1500)
    return () => clearTimeout(t)
  }, [LATE])
  const ref = useRef<SpreadsheetGridHandle<Row>>(null)
  window.__rows = () => rows
  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column' }}>
      <div style={{ flex: 1, minHeight: 0 }}>
        <SpreadsheetGrid
          ref={(h) => { ref.current = h; window.__mgrid = h }}
          rows={rows}
          onRowsChange={setRows}
          columns={columns}
          rowKeyGetter={rowKeyGetter}
          height="100%"
          pagination={q.has('nopage') ? undefined : AUTO ? { autoPageSize: true } : { pageSize: PS }}
          onPageChange={(info) => window.__pc.push(info)}
          onPasteSkipped={(p) => window.__skipped.push(p)}
          loading={loading}
          initialState={q.has('page') ? { page: Number(q.get('page')) } : undefined}
          onStateChange={(st) => { (window as unknown as { __sc: unknown[] }).__sc ??= []; (window as unknown as { __sc: unknown[] }).__sc.push(st.page) }}
        />
      </div>
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
