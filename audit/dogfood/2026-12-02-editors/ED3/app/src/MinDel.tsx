// 最小再現: 空の複数選択のセルで Delete を押すと onRowsChange が呼ばれ、元に戻すの履歴が増える
import { useState } from 'react'
import { SpreadsheetGrid, type GridColumn } from '@ishibashi0112/spreadsheet-grid'

type Row = { id: number; tags: string[]; qty: number | null }
const TAGS = [{ value: 'a', label: 'アルファ' }]
const columns: GridColumn<Row>[] = [
  { key: 'tags', title: 'タグ', width: 160, editable: true, editor: { type: 'select', multiple: true, options: TAGS } },
  { key: 'qty', title: '数', width: 100, editable: true, editor: { type: 'number' } },
]
;(window as unknown as { __calls: number }).__calls = 0
export function MinDel() {
  const [rows, setRows] = useState<Row[]>([{ id: 1, tags: [], qty: null }])
  return (
    <SpreadsheetGrid
      rows={rows}
      onRowsChange={(next) => {
        ;(window as unknown as { __calls: number }).__calls += 1
        setRows(next)
      }}
      columns={columns}
      rowKeyGetter={(r) => r.id}
    />
  )
}
