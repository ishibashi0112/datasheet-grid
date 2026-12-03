// 最小再現: 置き換えると並びの位置が変わる列で「置換」を続けて押すと、当たりを 1 つおきに飛ばす
import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { SpreadsheetGrid, type GridColumn } from '@ishibashi0112/spreadsheet-grid'
import '@ishibashi0112/spreadsheet-grid/style.css'

type Row = { id: number; maker: string }
const n = Number(new URLSearchParams(location.search).get('n') ?? 0)
const initial: Row[] = n > 0 ? Array.from({ length: n }, (_, i) => ({ id: i + 1, maker: `(株)会社${i + 1}` })) : [
  { id: 1, maker: '(株)あ' },
  { id: 2, maker: '(株)い' },
  { id: 3, maker: '(株)う' },
  { id: 4, maker: '(株)え' },
  { id: 5, maker: '(株)お' },
  { id: 6, maker: 'その他' },
]
const columns: GridColumn<Row>[] = [{ key: 'maker', title: 'メーカー', width: 200 }]
const rowKeyGetter = (row: Row) => row.id
const mode = new URLSearchParams(location.search).get('mode') ?? 'sort'

function App() {
  const [rows, setRows] = useState(initial)
  ;(window as unknown as { __rows: () => Row[] }).__rows = () => rows
  return (
    <SpreadsheetGrid
      rows={rows}
      onRowsChange={setRows}
      rowKeyGetter={rowKeyGetter}
      columns={columns}
      height={400}
      find={{ replace: true }}
      initialState={
        mode === 'sort'
          ? { sort: [{ columnKey: 'maker', direction: 'asc' }] }
          : mode === 'filter'
            ? { filters: { globalText: '(株)' } }
            : {}
      }
    />
  )
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
