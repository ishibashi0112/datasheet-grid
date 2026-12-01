// 最小再現: loadOptions の列で、読み込み中に Tab / Enter を押した後に打った文字が、次のセルではなく同じ入力欄に入る
import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { SpreadsheetGrid, type GridColumn, type GridSelectEditorOption } from '@ishibashi0112/spreadsheet-grid'
import '@ishibashi0112/spreadsheet-grid/style.css'

type Row = { id: number; code: string; qty: number | null }
const ALL: GridSelectEditorOption[] = Array.from({ length: 99 }, (_, i) => ({ value: String(1001 + i), label: String(1001 + i), description: `品目 ${1001 + i}` }))
const log: string[] = []
;(window as unknown as { __log: string[] }).__log = log

const columns: GridColumn<Row>[] = [
  {
    key: 'code',
    title: 'コード',
    width: 140,
    editor: {
      type: 'select',
      options: [],
      loadOptions: ({ query, signal }) =>
        new Promise((resolve, reject) => {
          log.push(`loadOptions(${JSON.stringify(query)})`)
          const timer = setTimeout(() => resolve(ALL.filter((o) => o.value.startsWith(query))), 400)
          signal.addEventListener('abort', () => { clearTimeout(timer); reject(signal.reason) })
        }),
    },
  },
  { key: 'qty', title: '数量', width: 100, editor: { type: 'number' } },
]

function App() {
  const [rows, setRows] = useState<Row[]>([{ id: 1, code: '', qty: null }, { id: 2, code: '', qty: null }])
  return (
    <SpreadsheetGrid
      rows={rows}
      onRowsChange={(next) => { log.push(`onRowsChange ${JSON.stringify(next)}`); setRows(next) }}
      columns={columns}
      rowKeyGetter={(row) => row.id}
    />
  )
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
