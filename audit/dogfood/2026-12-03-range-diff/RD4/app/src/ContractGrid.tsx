// 条項の表。アプリの中で 2 か所(画面とダイアログ)に置くので、列や設定をここにまとめる。
// React 18 なので、ref を受けるために forwardRef で包む(ドキュメント「React で気をつけること」)。
import { forwardRef } from 'react'
import {
  SpreadsheetGrid,
  type GridColumn,
  type GridRangeDecoration,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid'
import { OWNERS, type Clause } from './data'

const columns: GridColumn<Clause>[] = [
  { key: 'article', title: '条番号', width: 110, pinned: 'left', filterType: 'text' },
  {
    key: 'heading',
    title: '見出し',
    width: 180,
    editable: true,
    filterType: 'text',
    validate: ({ value }) => (typeof value === 'string' && value.trim() !== '') || '見出しを入れてください',
    cellNote: ({ row }) => (row.id === 'cl-003' ? '前回の会議で論点になった条' : undefined),
  },
  {
    key: 'body',
    title: '本文',
    width: 440,
    editable: true,
    autoHeight: true,
    editor: { type: 'text', multiline: true },
    filterType: 'text',
  },
  {
    key: 'owner',
    title: '担当',
    width: 120,
    editable: true,
    editor: { type: 'select', options: OWNERS.map((value) => ({ value, label: value })) },
    filterType: 'set',
  },
  { key: 'due', title: '期限', width: 130, editable: true, editor: { type: 'date' }, filterType: 'dateSet' },
]

export type ContractGridProps = {
  rows: Clause[]
  baseline: Clause[]
  onRowsChange: (next: Clause[]) => void
  decorations: GridRangeDecoration[]
  showRemoved: boolean
  changedOnly: boolean
  showOriginal: boolean
  readOnly?: boolean
  ariaLabel: string
  height?: number | string
  motion?: 'auto' | 'off'
  theme?: 'light' | 'dark' | 'auto'
}

export const ContractGrid = forwardRef<SpreadsheetGridHandle<Clause>, ContractGridProps>(function ContractGrid(props, ref) {
  return (
    <SpreadsheetGrid
      ref={ref}
      ariaLabel={props.ariaLabel}
      rows={props.rows}
      columns={columns}
      onRowsChange={props.onRowsChange}
      rowKeyGetter={(row) => row.id}
      height={props.height ?? 560}
      autoHeight
      imeDirectInput
      readOnly={props.readOnly}
      motion={props.motion}
      theme={props.theme}
      activeCellFollows={new URLSearchParams(location.search).get('follow') === 'row' ? 'row' : 'position'}
      enableContextMenu
      getContextMenuItems={(params) => [
        ...(params.revertItems ?? []),
        ...(params.revertItems?.length ? [{ kind: 'separator' as const, id: 'sep-revert' }] : []),
        {
          id: 'comment',
          label: 'この条にコメント',
          onSelect: () => {
            ;(window as unknown as { __rd4?: { menuLog?: string[] } }).__rd4!.menuLog = [
              ...((window as unknown as { __rd4?: { menuLog?: string[] } }).__rd4?.menuLog ?? []),
              String(params.target.type),
            ]
          },
        },
      ]}
      find
      trackChanges={{
        baseline: props.baseline,
        showRemoved: props.showRemoved,
        changedOnly: props.changedOnly,
        showOriginal: props.showOriginal,
      }}
      rangeDecorations={props.decorations}
    />
  )
})
