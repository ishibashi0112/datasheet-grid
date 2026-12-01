// 最小の再現: 列を columns から外す / 展開行のフォームから setRows / 入力エラーと未保存の重なり
import { StrictMode, useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid'
import '@ishibashi0112/spreadsheet-grid/style.css'

type Item = { id: string; name: string; qty: number; memo: string }
const initial: Item[] = Array.from({ length: 20 }, (_, i) => ({ id: `R${i + 1}`, name: `品目 ${i + 1}`, qty: i * 10, memo: '' }))

function App() {
  const [rows, setRows] = useState(initial)
  const [showQty, setShowQty] = useState(true)
  const ref = useRef<SpreadsheetGridHandle<Item>>(null)
  const columns = useMemo<GridColumn<Item>[]>(
    () => [
      { key: 'id', title: 'ID', width: 80, editable: false },
      { key: 'name', title: '品名', width: 140 },
      ...(showQty ? [{ key: 'qty', title: '数量', width: 100, editor: { type: 'number' as const, min: 0 } }] : []),
      { key: 'memo', title: 'メモ', width: 200 },
    ],
    [showQty],
  )
  useEffect(() => {
    ;(window as unknown as { __grid: unknown }).__grid = ref.current
  })
  return (
    <>
      <button type="button" onClick={() => setShowQty((v) => !v)}>数量の列を{showQty ? '外す' : '戻す'}</button>
      <button type="button" onClick={() => console.log(JSON.stringify(ref.current?.getChanges()))}>getChanges</button>
      <SpreadsheetGrid
        ref={ref}
        rows={rows}
        onRowsChange={setRows}
        columns={columns}
        rowKeyGetter={(r) => r.id}
        trackChanges
        height={500}
        detailRow={{
          height: 80,
          render: ({ row }) => (
            <label>
              メモ(フォーム)
              <input aria-label="フォームのメモ" defaultValue={row.memo} onBlur={(e) => setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, memo: e.target.value } : r)))} />
            </label>
          ),
        }}
      />
    </>
  )
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
