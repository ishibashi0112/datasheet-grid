// 型の書き心地を確かめる(tsc だけ。画面には出さない)。
import {
  SpreadsheetGrid,
  type GridCellNote,
  type GridCellNoteChange,
  type GridColumn,
  type GridContextMenuItem,
  type GridContextMenuItemName,
  type GridContextMenuParams,
} from '@ishibashi0112/spreadsheet-grid'

type Row = { id: number; name: string }
const columns: GridColumn<Row>[] = [{ key: 'name', title: '品名', width: 160 }]

// 1) モジュールに置いた as const の名前の並び
const MENU = ['copy', 'paste', 'separator', 'filterByValue'] as const
export const A = () => <SpreadsheetGrid<Row> rows={[]} columns={columns} enableContextMenu="standard" getContextMenuItems={() => MENU} />

// 2) 少しずつ積む
export function build(p: GridContextMenuParams<Row>) {
  const items: (GridContextMenuItem | GridContextMenuItemName)[] = []
  items.push(...(p.defaultItems ?? []))
  items.push('separator', { label: '自分の項目', onSelect: () => undefined })
  return items
}
export const B = () => <SpreadsheetGrid<Row> rows={[]} columns={columns} enableContextMenu="standard" getContextMenuItems={build} />

// 3) change の種類で note を絞れるか
export function onChange(next: GridCellNote[], change: GridCellNoteChange) {
  if (change.type === 'add') {
    const text: string = change.note.text // add なら note はある、のはず
    void text
  }
  if (change.type === 'delete') {
    const prev: string = change.previous.text
    void prev
  }
  void next
}

// 4) 名前の打ち間違い
export const C = () => <SpreadsheetGrid<Row> rows={[]} columns={columns} enableContextMenu="standard" getContextMenuItems={() => ['copy', 'cpoy']} />
