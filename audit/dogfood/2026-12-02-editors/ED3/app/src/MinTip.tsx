// 最小再現: 切れているチップのセルに検査のエラーがあるとき、ポインタを乗せたツールチップ
import { useState } from 'react'
import { SpreadsheetGrid, type GridColumn } from '@ishibashi0112/spreadsheet-grid'

type Row = { id: number; text: string; tags: string[]; tags2: string[]; note: string }
const TAGS = [
  { value: 'a', label: 'アルファ' },
  { value: 'b', label: 'ブラボー' },
  { value: 'c', label: 'チャーリー' },
]
const tooMany = ({ value }: { value: unknown }) => (Array.isArray(value) && value.length > 1 ? 'タグは 1 つまでです' : true)
const columns: GridColumn<Row>[] = [
  { key: 'text', title: '文字(切れる)', width: 80, editable: true, validate: ({ value }) => (String(value).length > 4 ? '4 文字までです' : true) },
  { key: 'tags', title: 'タグ(切れる)', width: 120, editable: true, editor: { type: 'select', multiple: true, options: TAGS }, validate: tooMany, cellNote: ({ row }) => (row.id === 2 ? 'タグのメモ' : null) },
  { key: 'tags2', title: 'タグ(広い)', width: 300, editable: true, editor: { type: 'select', multiple: true, options: TAGS }, validate: tooMany, cellNote: ({ row }) => (row.id === 2 ? 'タグのメモ2' : null) },
  { key: 'note', title: 'タグ(メモ)', width: 120, editable: true, cellNote: ({ row }) => (row.id === 1 ? 'メモです' : null) },
]
export function MinTip() {
  const [rows, setRows] = useState<Row[]>([
    { id: 1, text: 'とても長い文字です', tags: ['a', 'b', 'c'], tags2: ['a', 'b'], note: 'x' },
    { id: 2, text: 'ok', tags: ['a', 'b'], tags2: ['a', 'b'], note: 'y' },
  ])
  return <SpreadsheetGrid rows={rows} onRowsChange={setRows} columns={columns} rowKeyGetter={(r) => r.id} showCellOverflowTooltip />
}
