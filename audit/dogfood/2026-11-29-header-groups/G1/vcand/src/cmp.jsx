// 比較用(列のグループなし)。1.5.1 と候補で同じソース
import { StrictMode, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { SpreadsheetGrid } from '@ishibashi0112/spreadsheet-grid'
import '@ishibashi0112/spreadsheet-grid/style.css'

const W = ['tokyo', 'osaka', 'fukuoka', 'sapporo']
const M = [4, 5, 6, 7, 8, 9, 10, 11, 12, 1, 2, 3]
const mk = (w, m) => `${w}_m${String(m).padStart(2, '0')}`
const baseCols = [
  { key: 'code', title: '品番', width: 100, pinned: 'left', editable: false },
  { key: 'name', title: '品名', width: 160, pinned: 'left' },
  { key: 'safety', title: '安全在庫', width: 80, align: 'right' },
  ...W.flatMap((w) => M.map((m) => ({ key: mk(w, m), title: `${m}月`, width: 72, align: 'right', editor: { type: 'number', min: 0 } }))),
  { key: 'allTotal', title: '合計', width: 100, align: 'right', pinned: 'right', editable: false, getValue: (r) => W.reduce((s, w) => s + M.reduce((a, m) => a + (r[mk(w, m)] ?? 0), 0), 0) },
]
const initRows = Array.from({ length: 3000 }, (_, i) => { const r = { id: i + 1, code: `SKU-${i + 1}`, name: `品 ${i + 1}`, safety: i % 50 }; for (const w of W) for (const m of M) r[mk(w, m)] = (i * 7 + m * 13) % 300; return r })

function App() {
  const [rows, setRows] = useState(initRows)
  const [cols, setCols] = useState(baseCols)
  const ref = useRef(null)
  useEffect(() => { window.__grid = ref.current; window.__rows = rows })
  return (
    <div style={{ height: '100vh', padding: 12, boxSizing: 'border-box' }}>
      <SpreadsheetGrid ref={ref} rows={rows} columns={cols} onRowsChange={setRows} onColumnsChange={setCols} rowKeyGetter={(r) => r.id} height="100%" />
    </div>
  )
}
createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>)
