// 受注明細(1.9.0 までのやり方)
//   - 末尾に空の行を rows に足しておき、そこに打つと次の空の行を足す(Excel 的な入力グリッドの定石)
//   - trackChanges(true)で直したセルを控え、保存で getChanges() を送る
//   - 新しい行・消した行はアプリが自分で見分ける(サーバーにある id の集合と比べる)
//   - Ctrl+D(下へコピー)はグリッドを包む要素の onKeyDown で自前に
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import {
  SpreadsheetGrid,
  numberFormatter,
  type GridChangesSummary,
  type GridColumn,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid'
import { CUSTOMERS, PRODUCTS, STATUSES, createBlankOrder, createOrders, isBlankOrder, type Order } from '../data'
import { saveOrders, serverConfig } from '../api'
import { exposeGrid, log } from '../debugLog'

const toOptions = (values: readonly string[]) => values.map((value) => ({ value, label: value }))
const yen = numberFormatter({ maximumFractionDigits: 0 })

/** 末尾がいつも空の行になるようにする */
const ensureBlank = (rows: Order[]): Order[] => {
  const last = rows[rows.length - 1]
  if (last && isBlankOrder(last)) return rows
  return [...rows, createBlankOrder()]
}

const rowKeyGetter = (row: Order) => row.id

const columns: GridColumn<Order>[] = [
  { key: 'orderNo', title: '受注番号', width: 110, pinned: 'left', editable: false, aggFunc: 'count' },
  { key: 'customer', title: '得意先', width: 130, editable: true, editor: { type: 'select', options: toOptions(CUSTOMERS) }, filterType: 'set' },
  { key: 'product', title: '品名', width: 150, editable: true, editor: { type: 'select', options: toOptions(PRODUCTS) }, filterType: 'text' },
  {
    key: 'qty',
    title: '数量',
    width: 80,
    align: 'right',
    editable: true,
    editor: { type: 'number', min: 1, integer: true },
    validate: ({ row, value }) => (isBlankOrder(row) || value === null || (Number(value) >= 1) ? true : '1 以上で入力してください'),
    aggFunc: 'sum',
    filterType: 'number',
  },
  { key: 'price', title: '単価', width: 90, align: 'right', editable: true, editor: { type: 'number', min: 0 }, valueFormatter: yen, aggFunc: 'avg' },
  {
    key: 'amount',
    title: '金額',
    width: 110,
    align: 'right',
    getValue: (row) => (row.qty !== null && row.price !== null ? row.qty * row.price : null),
    valueFormatter: yen,
    aggFunc: 'sum',
  },
  { key: 'dueDate', title: '納期', width: 120, editable: true, editor: { type: 'date' }, filterType: 'date' },
  { key: 'status', title: '状態', width: 100, editable: true, editor: { type: 'select', options: toOptions(STATUSES) }, filterType: 'set' },
  { key: 'note', title: '備考', width: 200, editable: true },
]

const editableKeys = ['customer', 'product', 'qty', 'price', 'dueDate', 'status', 'note'] as const

const target: Order = { id: 'pin-target', orderNo: '今月目標', customer: '', product: '', qty: 3000, price: null, dueDate: null, status: '', note: '' }
const lastMonth: Order = { id: 'pin-last', orderNo: '前月実績', customer: '', product: '', qty: 2710, price: null, dueDate: null, status: '', note: '' }

export function OrdersPage() {
  const [rows, setRows] = useState<Order[]>(() => ensureBlank(createOrders(300)))
  const [serverIds, setServerIds] = useState<Set<string>>(() => new Set(createOrders(300).map((r) => r.id)))
  const [summary, setSummary] = useState<GridChangesSummary>({ rowCount: 0, cellCount: 0 })
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [readOnly, setReadOnly] = useState(false)
  const [failNext, setFailNext] = useState(false)
  const gridRef = useRef<SpreadsheetGridHandle<Order>>(null)
  const rowsRef = useRef(rows)
  useEffect(() => {
    rowsRef.current = rows
  }, [rows])

  useEffect(() => {
    exposeGrid('orders', gridRef.current)
    window.__e6.app.ordersRows = () => rowsRef.current
    window.__e6.app.setOrdersRows = (next: Order[]) => setRows(next)
    window.__e6.app.setReadOnly = setReadOnly
  })

  const onRowsChange = useCallback((next: Order[]) => {
    log('orders.onRowsChange', { length: next.length, last: next[next.length - 1]?.id })
    setRows(ensureBlank(next))
  }, [])

  const newRowIds = useMemo(() => rows.filter((r) => !serverIds.has(r.id) && !isBlankOrder(r)).map((r) => r.id), [rows, serverIds])
  const deletedIds = useMemo(() => {
    const current = new Set(rows.map((r) => r.id))
    return [...serverIds].filter((id) => !current.has(id))
  }, [rows, serverIds])

  const save = async () => {
    const grid = gridRef.current
    if (!grid) return
    const changes = grid.getChanges()
    const current = rowsRef.current
    const inserts = current.filter((r) => !serverIds.has(r.id) && !isBlankOrder(r))
    const insertIds = new Set(inserts.map((r) => r.id))
    const updates = changes.rows
      .filter((c) => !insertIds.has(String(c.rowKey)) && serverIds.has(String(c.rowKey)))
      .map(({ rowKey, columnKeys, row }) => ({ id: String(rowKey), columnKeys: [...columnKeys], row }))
    const deletes = deletedIds
    log('orders.save.changes', changes)
    if (inserts.length === 0 && updates.length === 0 && deletes.length === 0) {
      setMessage('保存するものはありません')
      return
    }
    setSaving(true)
    setMessage('保存中…')
    serverConfig.failNextSave = failNext
    try {
      const result = await saveOrders({ insert: inserts, update: updates, delete: deletes })
      grid.markChangesSaved(changes)
      const byId = new Map([...result.inserted, ...result.updated].map((r) => [r.id, r]))
      // 採番した受注番号を取り込む(保存済みの値として)
      grid.applyRows((prev) => prev.map((r) => byId.get(r.id) ?? r), { asSaved: true })
      setServerIds((prev) => {
        const next = new Set(prev)
        for (const r of inserts) next.add(r.id)
        for (const id of deletes) next.delete(id)
        return next
      })
      setMessage(`保存しました(追加 ${inserts.length}・更新 ${updates.length}・削除 ${deletes.length})`)
    } catch (error) {
      setMessage(`保存に失敗しました: ${(error as Error).message}`)
    } finally {
      setSaving(false)
    }
  }

  const deleteSelected = () => {
    const grid = gridRef.current
    if (!grid) return
    const keys = new Set(grid.getSelectedRowKeys())
    if (keys.size === 0) return
    grid.applyRows((prev) => ensureBlank(prev.filter((r) => !keys.has(r.id) || isBlankOrder(r))))
    grid.clearRowSelection()
  }

  // 「行を追加」: 末尾の空の行の品名へ移って編集を始める
  const addRow = () => {
    const grid = gridRef.current
    const blank = rowsRef.current[rowsRef.current.length - 1]
    if (!grid || !blank) return
    const viewRowIndex = grid.getViewRowIndex(blank.id)
    const colIndex = grid.getColIndex('customer')
    if (viewRowIndex >= 0 && colIndex >= 0) grid.startEditing(viewRowIndex, colIndex)
  }

  // 自前の Ctrl+D(下へコピー)
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey || event.key.toLowerCase() !== 'd') return
    const grid = gridRef.current
    const selection = grid?.getSelection()
    if (!grid || !selection || selection.type !== 'cell') return
    event.preventDefault()
    const { start, end } = selection.range
    const c0 = Math.min(start.col, end.col)
    const c1 = Math.max(start.col, end.col)
    const selected = grid.getSelectedRows()
    if (selected.length < 2) return
    const keys = editableKeys.filter((key) => {
      const colIndex = grid.getColIndex(key)
      return colIndex >= c0 && colIndex <= c1
    })
    const [first, ...rest] = selected
    if (!first || keys.length === 0) return
    const targetIds = new Set(rest.map((r) => r.id))
    log('orders.customCtrlD', { from: first.id, to: [...targetIds], keys })
    grid.applyRows((prev) =>
      ensureBlank(
        prev.map((r) => {
          if (!targetIds.has(r.id)) return r
          const next = { ...r } as Record<string, unknown>
          for (const key of keys) next[key] = (first as Record<string, unknown>)[key]
          return next as Order
        }),
      ),
    )
  }

  return (
    <>
      <div className="toolbar">
        <h1>受注明細</h1>
        <button type="button" onClick={() => void save()} disabled={saving} data-testid="save">
          保存
        </button>
        <label>
          <input type="checkbox" checked={failNext} onChange={(e) => setFailNext(e.target.checked)} data-testid="fail" /> 次の保存を失敗させる
        </label>
        <button type="button" onClick={deleteSelected} data-testid="delete">
          選んだ行を消す
        </button>
        <button type="button" onClick={addRow} data-testid="add">
          行を追加
        </button>
        <button type="button" onClick={() => gridRef.current?.revertChanges()} data-testid="revert">
          すべて取り消す
        </button>
        <label>
          <input type="checkbox" checked={readOnly} onChange={(e) => setReadOnly(e.target.checked)} data-testid="readonly" /> 読み取り専用
        </label>
        <span className="status" data-testid="summary">
          未保存 {summary.rowCount} 行 / {summary.cellCount} セル・新規 {newRowIds.length}・削除 {deletedIds.length}
        </span>
        <span className="status" data-testid="message">
          {message}
        </span>
      </div>
      <div className="grid-area" onKeyDown={onKeyDown}>
        <SpreadsheetGrid
          ref={gridRef}
          ariaLabel="受注明細"
          rows={rows}
          columns={columns}
          onRowsChange={onRowsChange}
          rowKeyGetter={rowKeyGetter}
          createRow={createBlankOrder}
          readOnly={readOnly}
          height="100%"
          trackChanges
          onChangesChange={(next) => {
            log('orders.onChangesChange', next)
            setSummary(next)
          }}
          isRowExportable={(row) => !isBlankOrder(row)}
          getRowClassName={(row) => (isBlankOrder(row) ? 'row-blank' : undefined)}
          enableRowSelection
          onRowSelectionChange={(model) => log('orders.onRowSelectionChange', model)}
          enableRowDrag
          isRowDraggable={(row) => !isBlankOrder(row)}
          onRowMove={({ rowKey, fromIndex, toIndex }) => log('orders.onRowMove', { rowKey, fromIndex, toIndex })}
          detailRow={{
            height: 90,
            isExpandable: (row) => !isBlankOrder(row),
            render: ({ row, collapse }) => (
              <div className="detail-card">
                <div>
                  <div>
                    <b>{row.orderNo || '(未採番)'}</b> {row.customer} / {row.product}
                  </div>
                  <button type="button" onClick={collapse}>
                    閉じる
                  </button>
                </div>
                <textarea
                  aria-label="備考(詳細)"
                  defaultValue={row.note}
                  onBlur={(e) => {
                    const value = e.target.value
                    if (value === row.note) return
                    gridRef.current?.applyRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, note: value } : r)))
                  }}
                />
              </div>
            ),
          }}
          fillHandle
          find
          totalRow
          pinnedTopRows={[target]}
          pinnedBottomRows={[lastMonth]}
          onActiveCellChange={(cell) => log('orders.onActiveCellChange', cell ? { rowKey: cell.rowKey, columnKey: cell.columnKey } : null)}
        />
      </div>
    </>
  )
}
