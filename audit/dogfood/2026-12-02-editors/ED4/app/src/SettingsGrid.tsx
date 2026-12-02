// 設定の表。グリッドを自分のコンポーネントで包む(React 18 なので forwardRef)。
import { forwardRef, useCallback, useMemo } from 'react'
import {
  SpreadsheetGrid,
  type GridColumn,
  type GridContextMenuItem,
  type GridContextMenuParams,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid'
import { KIND_OPTIONS, OPTION_SETS, type Setting } from './data'
import { editorForSetting } from './editors'

const LABEL_MODE = new URLSearchParams(location.search).get('labels')
// 1 つ選ぶ select の行に名前を出す(複数選択の行もそのまま文字になる)
const labelOf = (row: Setting | undefined, value: unknown): string => {
  if (!row || (row.kind !== 'select' && row.kind !== 'multi')) return Array.isArray(value) ? value.join(',') : value == null ? '' : String(value)
  const opts = OPTION_SETS[row.optionSet ?? 'theme']
  const one = (v: unknown) => opts.find((o) => o.value === v)?.label ?? String(v ?? '')
  return Array.isArray(value) ? value.map(one).join('、') : one(value)
}

const columns: GridColumn<Setting>[] = [
  { key: 'key', title: 'キー', width: 170, pinned: 'left', filterType: 'text' },
  { key: 'name', title: '項目名', width: 260, filterType: 'text' },
  {
    key: 'kind',
    title: '種類',
    width: 110,
    editable: true,
    filterType: 'set',
    editor: { type: 'select', options: KIND_OPTIONS, clipboard: 'label' },
    valueFormatter: ({ value }) => KIND_OPTIONS.find((o) => o.value === value)?.label ?? String(value ?? ''),
  },
  {
    key: 'value',
    title: '値',
    width: 240,
    editable: true,
    editor: { type: 'text' },
    editorForRow: editorForSetting,
    ...(LABEL_MODE === 'fmt' ? { valueFormatter: ({ row, value }) => labelOf(row, value) } : {}),
    ...(LABEL_MODE === 'render'
      ? { renderCell: (ctx) => (ctx.row.kind === 'select' ? <span>{labelOf(ctx.row, ctx.value)}</span> : undefined) }
      : {}),
  },
  {
    key: 'defaultValue',
    title: '既定値',
    width: 200,
    editable: false,
    editorForRow: editorForSetting,
  },
  {
    key: 'updatedAt',
    title: '更新日時',
    width: 160,
    editable: false,
    editor: { type: 'datetime' },
    filterType: 'dateSet',
  },
]

const params = new URLSearchParams(location.search)
const FILL = params.get('fill') === '1'
const THEME = (params.get('theme') ?? 'light') as 'light' | 'dark' | 'auto'

export type SettingsGridProps = {
  rows: Setting[]
  onRowsChange: (rows: Setting[]) => void
  ariaLabel: string
  onChangesChange?: (summary: { rowCount: number; cellCount: number }) => void
  height?: number | string
}

export const SettingsGrid = forwardRef<SpreadsheetGridHandle<Setting>, SettingsGridProps>(function SettingsGrid(
  { rows, onRowsChange, ariaLabel, onChangesChange, height = 520 },
  ref,
) {
  const rowKeyGetter = useCallback((row: Setting) => row.id, [])
  const getContextMenuItems = useCallback(
    (params: GridContextMenuParams<Setting>): GridContextMenuItem[] => {
      const items: GridContextMenuItem[] = [...(params.revertItems ?? [])]
      const target = params.target
      if (target.type === 'cell' && target.column.key === 'value') {
        const row = target.row
        items.push({
          id: 'reset',
          label: '既定値に戻す',
          onSelect: () => {
            onRowsChange(rows.map((r) => (r.id === row.id ? { ...r, value: structuredClone(r.defaultValue) } : r)))
          },
        })
      }
      return items
    },
    [rows, onRowsChange],
  )
  const memoColumns = useMemo(() => columns, [])
  return (
    <SpreadsheetGrid
      ref={ref}
      ariaLabel={ariaLabel}
      rows={rows}
      onRowsChange={onRowsChange}
      columns={memoColumns}
      rowKeyGetter={rowKeyGetter}
      height={height}
      trackChanges
      onChangesChange={onChangesChange}
      imeDirectInput
      enableContextMenu
      getContextMenuItems={getContextMenuItems}
      enableColumnFilter
      excelShortcuts
      fillHandle={FILL}
      theme={THEME}
    />
  )
})