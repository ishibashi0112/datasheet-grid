// ツリー・行グループ・ラベル行・サーバーの表
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  SpreadsheetGrid,
  numberFormatter,
  type GridColumn,
  type ServerSideDataSource,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid'
import {
  createDeptBudgets,
  createQuoteLines,
  createSales,
  type DeptBudget,
  type QuoteLine,
  type Sale,
} from './data'
import { ORDER_STATUSES, fetchOrders, saveOrders, type Order } from './fakeServer'
import { track } from './log'
import { copyProps, findProps } from './flags'

const yen = numberFormatter()

function useExpose<T>(name: string, rows?: readonly T[]) {
  const ref = useRef<SpreadsheetGridHandle<T>>(null)
  useEffect(() => {
    ;(window as unknown as Record<string, unknown>)[name] = ref.current
    ;(window as unknown as Record<string, unknown>)[name + 'Rows'] = rows
  })
  return ref
}

// ---- 部署予算(ツリー)----
const deptColumns: GridColumn<DeptBudget>[] = [
  { key: 'name', title: '部署', width: 260 },
  { key: 'manager', title: '責任者', width: 140 },
  { key: 'budget', title: '予算', width: 140, align: 'right', aggFunc: 'sum', valueFormatter: yen, editor: { type: 'number', min: 0 } },
  { key: 'note', title: 'メモ', width: 220 },
]

export function TreeGrid() {
  const [rows, setRows] = useState(createDeptBudgets)
  const ref = useExpose<DeptBudget>('__tree', rows)
  const rowKeyGetter = useCallback((row: DeptBudget) => row.id, [])
  return (
    <div className="page">
      <div className="toolbar">
        <button onClick={() => ref.current?.expandAllTreeRows()}>すべて開く</button>
        <button onClick={() => ref.current?.collapseAllTreeRows()}>すべて閉じる</button>
      </div>
      <div className="grid-area">
        <SpreadsheetGrid
          ref={ref}
          rows={rows}
          onRowsChange={(next) => {
            track('tree', 'onRowsChange', { length: next.length })
            setRows(next)
          }}
          columns={deptColumns}
          rowKeyGetter={rowKeyGetter}
          treeData={{ getParentKey: (row) => row.parentId, column: 'name', defaultOpenDepth: 1 }}
          trackChanges
          {...findProps}
          {...copyProps}
          onFindChange={(s) => track('tree', 'onFindChange', s)}
          height="100%"
        />
      </div>
    </div>
  )
}

// ---- 売上(行グループ)----
const saleColumns: GridColumn<Sale>[] = [
  { key: 'region', title: '地域', width: 100, rowGroup: true },
  { key: 'rep', title: '担当', width: 100 },
  { key: 'product', title: '商品', width: 180 },
  { key: 'amount', title: '金額', width: 120, align: 'right', aggFunc: 'sum', valueFormatter: yen, editor: { type: 'number' } },
  { key: 'memo', title: 'メモ', width: 200 },
]

export function GroupGrid() {
  const [rows, setRows] = useState(() => createSales(200))
  const ref = useExpose<Sale>('__group', rows)
  const rowKeyGetter = useCallback((row: Sale) => row.id, [])
  return (
    <div className="page">
      <div className="toolbar">
        <button onClick={() => ref.current?.expandAllGroups()}>すべて開く</button>
        <button onClick={() => ref.current?.collapseAllGroups()}>すべて閉じる</button>
      </div>
      <div className="grid-area">
        <SpreadsheetGrid
          ref={ref}
          rows={rows}
          onRowsChange={(next) => {
            track('group', 'onRowsChange', { length: next.length })
            setRows(next)
          }}
          columns={saleColumns}
          rowKeyGetter={rowKeyGetter}
          {...findProps}
          {...copyProps}
          onFindChange={(s) => track('group', 'onFindChange', s)}
          totalRow
          height="100%"
        />
      </div>
    </div>
  )
}

// ---- 見積書(ラベル行)----
const quoteColumns: GridColumn<QuoteLine>[] = [
  { key: 'code', title: 'コード', width: 100, readOnly: true },
  { key: 'name', title: '項目', width: 220 },
  { key: 'qty', title: '数量', width: 80, align: 'right', editor: { type: 'number' }, aggFunc: 'sum' },
  { key: 'unitPrice', title: '単価', width: 120, align: 'right', editor: { type: 'number' }, valueFormatter: yen },
  { key: 'memo', title: 'メモ', width: 200 },
]

export function LabelGrid() {
  const [rows, setRows] = useState(createQuoteLines)
  const ref = useExpose<QuoteLine>('__label', rows)
  const rowKeyGetter = useCallback((row: QuoteLine) => row.id, [])
  return (
    <div className="page">
      <div className="grid-area">
        <SpreadsheetGrid
          ref={ref}
          rows={rows}
          onRowsChange={(next) => {
            track('label', 'onRowsChange', { length: next.length })
            setRows(next)
          }}
          columns={quoteColumns}
          rowKeyGetter={rowKeyGetter}
          labelRow={{ isLabelRow: (row) => row.kind === 'label', getLabel: (row) => row.name }}
          {...findProps}
          {...copyProps}
          onFindChange={(s) => track('label', 'onFindChange', s)}
          totalRow
          height="100%"
        />
      </div>
    </div>
  )
}

// ---- 受注(サーバー)----
const STATUS_OPTIONS = ORDER_STATUSES.map((value) => ({ value, label: value }))
const orderColumns: GridColumn<Order>[] = [
  { key: 'code', title: '受注番号', width: 120, readOnly: true },
  { key: 'customer', title: '取引先', width: 180 },
  { key: 'status', title: '状態', width: 110, editor: { type: 'select', options: STATUS_OPTIONS } },
  { key: 'qty', title: '数量', width: 90, align: 'right', editor: { type: 'number', min: 0 } },
  { key: 'memo', title: 'メモ', width: 220 },
]

const dataSource: ServerSideDataSource<Order> = {
  getRows: (params) => fetchOrders(params),
  updateRows: async ({ updates }) => {
    track('server', 'updateRows', updates.map((u) => u.row))
    await saveOrders(updates.map((u) => u.row))
  },
  initialRowCount: 10_000,
}

export function ServerGrid() {
  const ref = useExpose<Order>('__server')
  const [error, setError] = useState('')
  return (
    <div className="page">
      <div className="toolbar">
        <button onClick={() => ref.current?.refreshServerSide()}>取り直す</button>
        <span className="status error">{error}</span>
      </div>
      <div className="grid-area">
        <SpreadsheetGrid
          ref={ref}
          dataSource={dataSource}
          columns={orderColumns}
          rowKeyGetter={(row) => row.id}
          {...findProps}
          {...copyProps}
          onFindChange={(s) => track('server', 'onFindChange', s)}
          onServerSideWriteError={(e) => setError(`保存に失敗: ${(e as Error).message}`)}
          height="100%"
        />
      </div>
    </div>
  )
}


