// アプリのグリッド部品。React 18 なので ref は forwardRef で受けて SpreadsheetGrid へ渡す。
import { forwardRef, type ReactNode } from 'react'
import {
  SpreadsheetGrid,
  type GridContextMenuItem,
  type GridContextMenuParams,
  type GridRowKey,
  type SpreadsheetGridHandle,
  type SpreadsheetGridSlotContext,
  type GridChangesSummary,
  type GridTheme,
  type UndoRedoState,
} from '@ishibashi0112/spreadsheet-grid'
import { columnGroups, columns } from './columns'
import { STANDARD_ROW, isInspection, type Row, type SectionLabel } from './data'

export type InspectionGridProps = {
  rows: Row[]
  onRowsChange: (rows: Row[]) => void
  ariaLabel: string
  height?: number | string
  theme?: GridTheme
  className?: string
  onChangesChange?: (summary: GridChangesSummary) => void
  renderDetail?: (ctx: { row: Row; rowKey: GridRowKey; collapse: () => void }) => ReactNode
  onCompleteRow?: (rowKey: GridRowKey) => void
  saving?: boolean
  trackChanges?: boolean
  onUndoRedoStateChange?: (state: UndoRedoState) => void
}

export const InspectionGrid = forwardRef<SpreadsheetGridHandle<Row>, InspectionGridProps>(function InspectionGrid(
  { rows, onRowsChange, ariaLabel, height = 560, theme, className, onChangesChange, renderDetail, onCompleteRow, saving, trackChanges = true, onUndoRedoStateChange },
  ref,
) {
  const getContextMenuItems = (params: GridContextMenuParams<Row>): GridContextMenuItem[] => {
    const items: GridContextMenuItem[] = []
    const revert = params.revertItems ?? []
    items.push(...revert)
    if (revert.length > 0) items.push({ kind: 'separator', id: 'sep-revert' })
    const row = params.target.row
    const rowKey = params.target.rowKey
    if (isInspection(row) && row.status !== '完了' && onCompleteRow) {
      items.push({ id: 'complete', label: 'この点検を完了にする', onSelect: () => onCompleteRow(rowKey) })
    }
    items.push({
      id: 'copy-id',
      label: '点検IDをコピー',
      onSelect: () => void navigator.clipboard?.writeText(String(rowKey)),
    })
    return items
  }

  const renderBottomBar = (ctx: SpreadsheetGridSlotContext<Row>) => {
    const unsaved = ctx.unsavedChanges
    const dataRows = ctx.filteredRows.filter(isInspection).length
    return (
      <div className="app-bottom-bar" role="status">
        <span>
          {dataRows.toLocaleString()} 件 / 全 {ctx.rows.filter(isInspection).length.toLocaleString()} 件
        </span>
        <span>{ctx.activeCell ? `行 ${ctx.activeCell.row + 1} ・列 ${ctx.activeCell.col + 1}` : 'セル未選択'}</span>
        <span className={unsaved && unsaved.cellCount > 0 ? 'bar-unsaved bar-unsaved--on' : 'bar-unsaved'}>
          {unsaved == null ? '変更の追跡なし' : unsaved.cellCount === 0 ? '未保存の変更なし' : `未保存 ${unsaved.rowCount} 件(${unsaved.cellCount} セル)`}
        </span>
        {saving && <span className="bar-saving">保存中…</span>}
      </div>
    )
  }

  return (
    <SpreadsheetGrid<Row, SectionLabel>
      ref={ref}
      ariaLabel={ariaLabel}
      className={className}
      theme={theme}
      rows={rows}
      onRowsChange={onRowsChange}
      columns={columns}
      columnGroups={columnGroups}
      rowKeyGetter={(row) => row.id}
      height={height}
      trackChanges={trackChanges}
      onChangesChange={onChangesChange}
      onUndoRedoStateChange={onUndoRedoStateChange}
      enableContextMenu
      getContextMenuItems={getContextMenuItems}
      labelRow={{
        isLabelRow: (row): row is SectionLabel => row.kind === 'label',
        getLabel: (row) => row.title,
        sticky: true,
      }}
      pinnedTopRows={[STANDARD_ROW]}
      detailRow={
        renderDetail
          ? {
              height: 150,
              isExpandable: (row) => isInspection(row),
              render: ({ row, rowKey, collapse }) => renderDetail({ row, rowKey, collapse }),
            }
          : undefined
      }
      renderBottomBar={new URLSearchParams(location.search).get('bar') === 'default' ? undefined : renderBottomBar}
    />
  )
})
