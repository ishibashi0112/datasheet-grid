// 最小再現: ?case=... で切り替える。clientSide の小さな表。
import { StrictMode, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid'
import '@ishibashi0112/spreadsheet-grid/style.css'

type Row = { id: number; name: string; pref: string; qty: number; day: string }
const PREFS = ['東京都', '大阪府', '愛知県', '福岡県']
const rows0: Row[] = Array.from({ length: 40 }, (_, i) => ({
  id: i + 1,
  name: ['山田 太郎', '佐藤 花子', '株式会社山本商事', '田中 一郎'][i % 4] + (i + 1),
  pref: PREFS[i % 4],
  qty: (i * 7) % 50,
  day: `2026-11-${String((i % 28) + 1).padStart(2, '0')}`,
}))
const warn1 = new URLSearchParams(location.search).get('case') === 'warn1'
const columns: GridColumn<Row>[] = [
  { key: 'name', title: '名前', width: 160, filterType: 'text', editable: true },
  { key: 'pref', title: '都道府県', width: 120, filterType: 'set', ...(warn1 ? { filterConditions: 2 as const, headerFilter: { operators: true } } : {}) },
  { key: 'qty', title: '数量', width: 110, filterType: 'number', editor: { type: 'number' } },
  { key: 'day', title: '日付', width: 130, filterType: 'dateSet' },
]
declare global { interface Window { __mini?: unknown } }
function App() {
  const ref = useRef<SpreadsheetGridHandle<Row>>(null)
  const [rows, setRows] = useState(rows0)
  const c = new URLSearchParams(location.search).get('case') ?? ''
  window.__mini = { ref }
  return (
    <div style={{ height: 600, padding: 10 }}>
      <SpreadsheetGrid
        ref={ref}
        rows={rows}
        onRowsChange={setRows}
        columns={columns}
        rowKeyGetter={(r) => r.id}
        height={560}
        headerFilters={c === 'nohf' ? undefined : c === 'ops' || c === 'ops1' ? { operators: true } : true}
        filterConditions={c === 'ops1' ? 1 : 2}
        enableColumnFilter={c !== 'warn2'}
        initialState={c === 'set1' ? { filters: { globalText: '', columnFilters: { pref: { kind: 'set', mode: 'include', values: ['大阪府'] } } } } : undefined}
      />
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
