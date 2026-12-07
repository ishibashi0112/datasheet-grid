// 1.17.0 までの書き方(新しい props を使わない): 自分の項目だけのメニュー + 列の cellNote
import { createSignal } from 'solid-js'
import { SpreadsheetGrid, type GridColumn, type GridContextMenuItem, type GridContextMenuParams, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid-solid'
import '@ishibashi0112/spreadsheet-grid-solid/style.css'
import { createHandovers, type Handover } from './data'

const columns: GridColumn<Handover>[] = [
  { key: 'date', title: '日付', width: 120, pinned: 'left', editable: true },
  { key: 'store', title: '店舗', width: 100, editable: true },
  { key: 'staff', title: '担当', width: 120, editable: true },
  { key: 'category', title: '区分', width: 100, editable: true },
  { key: 'count', title: '件数', width: 90, align: 'right', editable: true, cellNote: ({ value }) => (value === 0 ? '件数が 0 件です' : undefined) },
  { key: 'content', title: '内容', width: 280, editable: true },
  { key: 'shift', title: '時間帯', width: 90, editable: true },
  { key: 'checker', title: '確認者', width: 120, editable: true },
  { key: 'status', title: '対応状況', width: 110, pinned: 'right', editable: true },
]

export function App() {
  const [rows, setRows] = createSignal<Handover[]>(createHandovers(20_000))
  let grid: SpreadsheetGridHandle<Handover> | undefined
  const w = window as unknown as { __mn5: Record<string, unknown> }
  w.__mn5 = { log: [{ kind: 'loaded' }], getRows: () => rows(), getNotes: () => [] }
  const items = (p: GridContextMenuParams<Handover>): GridContextMenuItem[] => [
    { kind: 'label', label: '操作' },
    { label: 'コピー(自作)', onSelect: () => void grid },
    { label: '項目 2', onSelect: () => {} },
    { label: '項目 3', onSelect: () => {} },
    { kind: 'separator' },
    { label: '項目 4', onSelect: () => {} },
    { label: '項目 5', disabled: true, onSelect: () => {} },
    { label: '項目 6', onSelect: () => {} },
    { label: '項目 7', onSelect: () => {} },
    { kind: 'separator' },
    { label: '項目 8', onSelect: () => {} },
    { label: '項目 9', onSelect: () => {} },
    { label: '項目 10', onSelect: () => {} },
    { label: 'この行を削除', danger: true, onSelect: () => setRows((r) => r.filter((x) => x.id !== p.target.rowKey)) },
    ...(p.revertItems ?? []),
  ]
  return (
    <div class="app">
      <header class="toolbar"><h1>1.17.0 の書き方</h1></header>
      <div class="grid-area">
        <SpreadsheetGrid
          ref={(h) => { grid = h; w.__mn5.grid = h }}
          rows={rows()}
          columns={columns}
          onRowsChange={(next) => setRows(next)}
          rowKeyGetter={(row) => row.id}
          enableContextMenu
          getContextMenuItems={items}
          trackChanges
          height="100%"
        />
      </div>
    </div>
  )
}
