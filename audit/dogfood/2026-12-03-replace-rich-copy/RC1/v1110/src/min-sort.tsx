// 最小再現: 置換した値で行の位置が変わる(並べ替え / 絞り込み)と、次の当たりを 1 つ飛ばす
import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { SpreadsheetGrid, type GridColumn } from '@ishibashi0112/spreadsheet-grid'
import '@ishibashi0112/spreadsheet-grid/style.css'

type Row = { id: number; name: string }
const columns: GridColumn<Row>[] = [{ key: 'name', title: '取引先', width: 240, filterType: 'text' }]
const params = new URLSearchParams(location.search)

function App() {
  const [rows, setRows] = useState<Row[]>(() =>
    Array.from({ length: 8 }, (_, i) => ({ id: i + 1, name: `(株)A${i + 1}` })),
  )
  ;(window as unknown as { rows: Row[] }).rows = rows
  return (
    <SpreadsheetGrid
      rows={rows}
      onRowsChange={setRows}
      columns={columns}
      rowKeyGetter={(r) => r.id}
      height={400}
      find={{ replace: true }}
      initialState={
        params.get('mode') === 'filter'
          ? { filters: { globalText: '(株)' } }
          : params.get('mode') === 'sort'
            ? { sort: [{ columnKey: 'name', direction: 'asc' }] }
            : {}
      }
    />
  )
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
