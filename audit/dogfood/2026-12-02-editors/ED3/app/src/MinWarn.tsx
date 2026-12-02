// 開発時の警告の確認: multiple + allowFreeText / fillRow
import { useState } from 'react'
import { SpreadsheetGrid, type GridColumn } from '@ishibashi0112/spreadsheet-grid'

type Row = { id: number; tags: string[]; when: string | null }
const TAGS = [
  { value: 'a', label: 'アルファ' },
  { value: 'b', label: 'ブラボー' },
]
const columns: GridColumn<Row>[] = [
  { key: 'tags', title: 'タグ', width: 160, editable: true, editor: { type: 'select', multiple: true, options: TAGS, allowFreeText: true, fillRow: () => ({}) } },
  { key: 'when', title: '日時', width: 160, editable: true, editor: { type: 'datetime', defaultTime: '9時' } },
]
export function MinWarn() {
  const [rows, setRows] = useState<Row[]>([{ id: 1, tags: ['a'], when: null }, { id: 2, tags: [], when: '2026-12-01' }])
  return <SpreadsheetGrid rows={rows} onRowsChange={setRows} columns={columns} rowKeyGetter={(r) => r.id} />
}
