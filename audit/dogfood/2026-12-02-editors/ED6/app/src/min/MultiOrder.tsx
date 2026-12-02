// 最小再現: 候補の並びと違う順の配列を持つ行(サーバーや 1.10 の文字から移した値)
//   rowGroup の列にすると同じ名前のグループが 2 つ、並べ替えでは同じ中身の行が離れる
import { useState } from 'react'
import { SpreadsheetGrid, type GridColumn } from '@ishibashi0112/spreadsheet-grid'

type Row = { id: number; name: string; tags: string[]; hours: number }
const OPTIONS = [
  { value: 'a', label: 'A' },
  { value: 'b', label: 'B' },
  { value: 'c', label: 'C' },
]
const INITIAL: Row[] = [
  { id: 1, name: '一', tags: ['a', 'b'], hours: 1 },
  { id: 2, name: '二', tags: ['c'], hours: 2 },
  { id: 3, name: '三', tags: ['b', 'a'], hours: 4 },
  { id: 4, name: '四', tags: ['a', 'b'], hours: 8 },
  { id: 5, name: '五', tags: ['a', 'c'], hours: 16 },
  { id: 6, name: '六', tags: ['b'], hours: 32 },
  { id: 7, name: '七', tags: ['c', 'a'], hours: 64 },
]

export function MultiOrder({ group }: { group: boolean }) {
  const [rows, setRows] = useState(INITIAL)
  const columns: GridColumn<Row>[] = [
    { key: 'name', title: '名前', width: 100 },
    { key: 'tags', title: 'タグ', width: 160, rowGroup: group, editor: { type: 'select', multiple: true, options: OPTIONS }, filterType: 'set' },
    { key: 'hours', title: '工数', width: 80, aggFunc: 'sum' },
  ]
  return (
    <div style={{ height: 300 }}>
      <SpreadsheetGrid
        ref={(h) => {
          window.__grid = h
        }}
        rows={rows}
        onRowsChange={setRows}
        columns={columns}
        rowKeyGetter={(r) => r.id}
        height="100%"
      />
    </div>
  )
}
