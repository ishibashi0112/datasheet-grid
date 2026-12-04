// 最小再現: 差分の表示と範囲の飾り(Tailwind なし・6 行)
import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { SpreadsheetGrid, type GridColumn } from '@ishibashi0112/spreadsheet-grid'
import '@ishibashi0112/spreadsheet-grid/style.css'

type Row = { id: number; name: string; price: number; status: string }
const before: Row[] = [
  { id: 1, name: 'りんご', price: 100, status: '販売中' },
  { id: 2, name: 'みかん', price: 200, status: '販売中' },
  { id: 3, name: 'ぶどう', price: 300, status: '販売終了' },
  { id: 4, name: 'もも', price: 400, status: '販売中' },
  { id: 5, name: 'なし', price: 500, status: '入荷待ち' },
]
// 今: 2 を消し、4 の単価を変える
const after: Row[] = [before[0]!, before[2]!, { ...before[3]!, price: 123456 }, before[4]!]
const columns: GridColumn<Row>[] = [
  { key: 'id', title: 'ID', width: 60 },
  { key: 'name', title: '品名', width: 120, editable: true },
  { key: 'price', title: '単価', width: 90, align: 'right', editable: true, editor: { type: 'number' }, conditionalFormat: { dataBar: {} } },
  { key: 'status', title: '状態', width: 120, conditionalFormat: { chips: { 販売中: 'good', 入荷待ち: 'warning', 販売終了: 'critical' } } },
]
const q = new URLSearchParams(location.search)
const calls: string[] = []
;(window as unknown as { __calls: string[] }).__calls = calls

function App() {
  const [rows, setRows] = useState(after)
  return (
    <div style={{ height: 360, padding: 16 }}>
      <SpreadsheetGrid
        rows={rows}
        onRowsChange={setRows}
        rowKeyGetter={(row) => row.id}
        columns={columns}
        height="100%"
        trackChanges={{ baseline: before, showRemoved: true, showOriginal: q.has('orig') }}
        rangeDecorations={q.has('deco') ? [{ id: 'r', rowKeys: [4], columnKeys: ['price'], label: '要確認', color: '#d97706' }] : []}
        enableContextMenu
        getContextMenuItems={(params) => {
          calls.push(JSON.stringify({ type: params.target.type, key: 'rowKey' in params.target ? params.target.rowKey : null }))
          return [...(params.revertItems ?? []), { id: 'x', label: 'アプリの項目', onSelect: () => {} }]
        }}
      />
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
