// 最小再現: 固定行の複数選択の列 / グリッドの外の入力欄 / 幅の足りないセルのツールチップ
import { useState } from 'react'
import { SpreadsheetGrid, type GridColumn } from '@ishibashi0112/spreadsheet-grid'

type Row = { id: number; name: string; note: string; tags: string[]; done: boolean; start: string; day: string }
const OPTIONS = [
  { value: 'a', label: '屋外' },
  { value: 'b', label: '高所' },
  { value: 'c', label: '夜間' },
  { value: 'd', label: '要立会い' },
]
const INITIAL: Row[] = [
  { id: 1, name: '一', note: '短い', tags: ['a'], done: false, start: '09:00', day: '2026-12-01' },
  { id: 2, name: '二', note: '短い', tags: [], done: true, start: '10:00', day: '2026-12-02' },
]
const columns: GridColumn<Row>[] = [
  { key: 'name', title: '名前', width: 80 },
  { key: 'note', title: 'メモ', width: 70, editor: { type: 'text' } },
  { key: 'tags', title: 'タグ', width: Number(new URLSearchParams(location.search).get('tagw') || 90), editor: { type: 'select', multiple: true, options: OPTIONS }, validate: ({ value }) => (Array.isArray(value) && value.length > 2 ? 'タグは 2 つまで' : true), cellNote: ({ row }) => (row.id === 2 ? '現場で確認' : null) },
  { key: 'done', title: '済', width: 60, editor: { type: 'checkbox' } },
  { key: 'start', title: '開始', width: 80, editor: { type: 'time' } },
  { key: 'day', title: '日付', width: 110, editor: { type: 'date', picker: 'calendar' } },
]
const PINNED: Row[] = [{ id: -1, name: '目標', note: '-', tags: ['a', 'c'], done: true, start: '08:30', day: '2026-12-31' }]

export function MinPinned() {
  const [rows, setRows] = useState(INITIAL)
  window.__rows = rows as never
  return (
    <div>
      <label>
        グリッドの外の入力欄 <input data-testid="outside" />
      </label>
      <div style={{ height: 260 }}>
        <SpreadsheetGrid
          ref={(h) => {
            window.__grid = h as never
          }}
          rows={rows}
          onRowsChange={setRows}
          columns={columns}
          rowKeyGetter={(r) => r.id}
          height="100%"
          pinnedTopRows={PINNED}
          trackChanges
        />
      </div>
    </div>
  )
}
