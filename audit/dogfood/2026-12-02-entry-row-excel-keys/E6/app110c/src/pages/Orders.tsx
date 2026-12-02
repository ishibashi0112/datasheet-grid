// 受注明細(1.10.0 の候補へ上げた後: 入力行 + 行の追加と削除の追跡 + Excel のキー)
//   ?nr=0 で入力行を外す / ?xl=0 で excelShortcuts を外す / ?tr=0 で trackChanges を true に /
//   ?blank=1 で 1.9.0 の「末尾の空の行」も残す(移行の途中) / ?cd=0 で自前の Ctrl+D を外す
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import {
  SpreadsheetGrid,
  numberFormatter,
  type GridChangesSummary,
  type GridColumn,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid'
import { CUSTOMERS, PRODUCTS, STATUSES, createBlankOrder, createOrders, isBlankOrder, type Order } from '../data'
import { fetchOrders, getServerOrders, saveOrders, serverConfig } from '../api'
import { exposeGrid, log } from '../debugLog'

const params = new URLSearchParams(window.location.hash.split('?')[1] ?? '')
const flag = (name: string, def: boolean) => (params.has(name) ? params.get(name) !== '0' : def)
const OPT = { newRow: flag('nr', true), excel: flag('xl', true), rowsTrack: flag('tr', true), blank: flag('blank', false), customD: flag('cd', true) }

const toOptions = (values: readonly string[]) => values.map((value) => ({ value, label: value }))
const yen = numberFormatter({ maximumFractionDigits: 0 })

const ensureBlank = (rows: Order[]): Order[] => {
  if (!OPT.blank) return rows
  const last = rows[rows.length - 1]
  if (last && isBlankOrder(last)) return rows
  return [...rows, createBlankOrder()]
}

let newSeq = 0
/** 新しい行(id はブラウザで決める。受注番号は保存のときにサーバーが採番) */
const createOrder = (): Order => {
  const row: Order = { id: `n-${++newSeq}`, orderNo: '', customer: '', product: '', qty: null, price: null, dueDate: null, status: '受付', note: '' }
  log('orders.createRow', row.id)
  return row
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
    validate: ({ row, value }) => (isBlankOrder(row) || value === null || Number(value) >= 1 ? true : '1 以上で入力してください'),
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
const compareKeys = ['orderNo', ...editableKeys] as const

const target: Order = { id: 'pin-target', orderNo: '今月目標', customer: '', product: '', qty: 3000, price: null, dueDate: null, status: '', note: '' }
const lastMonth: Order = { id: 'pin-last', orderNo: '前月実績', customer: '', product: '', qty: 2710, price: null, dueDate: null, status: '', note: '' }

/** サーバーの今の行と比べた「保存に送るべき内容」(点検の答え合わせ用) */
const expectedChanges = (rows: Order[]) => {
  const server = getServerOrders()
  const serverById = new Map(server.map((r) => [r.id, r]))
  const currentIds = new Set(rows.map((r) => r.id))
  const added = rows.filter((r) => !serverById.has(r.id) && !isBlankOrder(r)).map((r) => r.id)
  const removed = server.filter((r) => !currentIds.has(r.id)).map((r) => r.id)
  const updated: string[] = []
  for (const r of rows) {
    const s = serverById.get(r.id)
    if (!s) continue
    const cols = compareKeys.filter((k) => s[k] !== r[k])
    if (cols.length) updated.push(`${r.id}:${cols.join('+')}`)
  }
  return { added: added.sort(), removed: removed.sort(), updated: updated.sort() }
}

export function OrdersPage() {
  const [rows, setRows] = useState<Order[]>(() => ensureBlank(createOrders(300)))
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
    window.__e6.app.expectedOrderChanges = () => expectedChanges(rowsRef.current)
    window.__e6.app.serverOrders = () => getServerOrders()
    window.__e6.app.opt = OPT
  })

  const onRowsChange = useCallback((next: Order[]) => {
    log('orders.onRowsChange', { length: next.length, last: next[next.length - 1]?.id })
    setRows(ensureBlank(next))
  }, [])

  const save = async () => {
    const grid = gridRef.current
    if (!grid) return
    const changes = grid.getChanges()
    log('orders.save.changes', changes)
    const insert = changes.added?.map(({ row }) => row) ?? []
    const update = changes.rows.map(({ rowKey, row, columnKeys }) => ({ id: String(rowKey), columnKeys: [...columnKeys], row }))
    const del = changes.removed?.map(({ rowKey }) => String(rowKey)) ?? []
    if (insert.length === 0 && update.length === 0 && del.length === 0) {
      setMessage('保存するものはありません')
      return
    }
    setSaving(true)
    setMessage('保存中…')
    serverConfig.failNextSave = failNext
    try {
      const result = await saveOrders({ insert, update, delete: del })
      grid.markChangesSaved(changes)
      const byId = new Map([...result.inserted, ...result.updated].map((r) => [r.id, r]))
      // 採番した受注番号を保存済みの値として取り込む(ドキュメントの「サーバーが値を直して返す」)
      grid.applyRows((prev) => prev.map((r) => byId.get(r.id) ?? r), { asSaved: true })
      setMessage(`保存しました(追加 ${insert.length}・更新 ${update.length}・削除 ${del.length})`)
    } catch (error) {
      setMessage(`保存に失敗しました: ${(error as Error).message}`)
    } finally {
      setSaving(false)
    }
  }

  const refreshFromServer = async () => {
    const serverRows = await fetchOrders()
    gridRef.current?.applyRows(serverRows, { asSaved: true })
    setMessage('最新を取り込みました')
  }

  const deleteSelected = () => {
    const grid = gridRef.current
    if (!grid) return
    const keys = new Set(grid.getSelectedRowKeys())
    if (keys.size === 0) return
    grid.applyRows((prev) => ensureBlank(prev.filter((r) => !keys.has(r.id))))
    grid.clearRowSelection()
  }

  // 自前の Ctrl+D(1.9.0 のときに書いたもの。そのまま残している)
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!OPT.customD) return
    if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey || event.key.toLowerCase() !== 'd') return
    const grid = gridRef.current
    const selection = grid?.getSelection()
    if (!grid || !selection || selection.type !== 'cell') return
    log('orders.customCtrlD.event', { defaultPrevented: event.defaultPrevented })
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

  const added = summary.addedCount ?? 0
  const removed = summary.removedCount ?? 0
  const label = useMemo(() => `未保存 ${summary.rowCount} 行 / ${summary.cellCount} セル・追加 ${added}・削除 ${removed}`, [summary, added, removed])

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
        <button type="button" onClick={() => gridRef.current?.focusNewRow()} data-testid="add">
          行を追加
        </button>
        <button type="button" onClick={() => gridRef.current?.revertChanges()} data-testid="revert">
          すべて取り消す
        </button>
        <button type="button" onClick={() => void refreshFromServer()} data-testid="refresh">
          最新を取り込む
        </button>
        <label>
          <input type="checkbox" checked={readOnly} onChange={(e) => setReadOnly(e.target.checked)} data-testid="readonly" /> 読み取り専用
        </label>
        <span className="status" data-testid="summary">
          {label}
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
          createRow={OPT.blank ? createBlankOrder : createOrder}
          newRow={OPT.newRow ? { placeholder: '得意先を選んで受注を追加' } : false}
          excelShortcuts={OPT.excel}
          readOnly={readOnly}
          height="100%"
          trackChanges={OPT.rowsTrack ? { rows: true } : true}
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
          onFindChange={(p) => log('orders.onFindChange', { query: p.query, matchCount: p.matchCount })}
          totalRow
          pinnedTopRows={[target]}
          pinnedBottomRows={[lastMonth]}
          onActiveCellChange={(cell) => log('orders.onActiveCellChange', cell ? { rowKey: cell.rowKey, columnKey: cell.columnKey } : null)}
        />
      </div>
    </>
  )
}
