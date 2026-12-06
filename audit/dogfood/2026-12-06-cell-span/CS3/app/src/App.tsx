import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  SpreadsheetGrid,
  numberFormatter,
  type GridColumn,
  type SpreadsheetGridHandle,
  type LabelRowOptions,
} from '@ishibashi0112/spreadsheet-grid'
import { STATUS_OPTIONS, fakeServer, type CustomerLabel, type OrderHeader, type OrderLine, type Row, type SavePayload } from './data'

type Mode = 'plain' | 'group' | 'label' | 'page' | 'detail' | 'tree' | 'drag'

const params = new URLSearchParams(location.search)
const initialMode = (params.get('mode') as Mode | null) ?? 'plain'
const initialSpan = params.get('span') !== '0'
const initialAutoHeight = params.get('autoh') !== '0'
const lineCount = Number(params.get('n') ?? 100_000)
const parentColSpan = Number(params.get('cs') ?? 1)
const statusColSpan = Number(params.get('css') ?? 1)

// 大きな表なのでコンポーネントの外で定義する(ドキュメントのとおり)
const rowKeyGetter = (row: Row) => row.id
const isLabelRow = (row: Row): row is CustomerLabel => row.kind === 'label'

const yen = numberFormatter({ maximumFractionDigits: 0 })

function buildColumns(opts: { span: boolean; autoHeight: boolean; mode: Mode; orderTotals: Map<string, number> }): GridColumn<Row>[] {
  const { span, autoHeight, mode, orderTotals } = opts
  return [
    {
      key: 'orderNo',
      title: '注文番号',
      width: 120,
      pinned: 'left',
      spanRows: span ? true : undefined,
      filterType: 'text',
    },
    {
      key: 'customer',
      title: '顧客',
      width: 190,
      spanRows: span ? true : undefined,
      filterType: 'text',
      editable: true,
    },
    {
      key: 'orderDate',
      title: '注文日',
      width: 110,
      // 同じ注文の中だけ日付を結ぶ(別の注文の同じ日はつなげない)
      spanRows: span ? ({ rowA, rowB }) => rowA.orderNo === rowB.orderNo && rowA.orderDate === rowB.orderDate : undefined,
      editor: { type: 'date' },
      editable: true,
      filterType: 'date',
    },
    {
      key: 'month',
      title: '月',
      width: 90,
      visible: mode === 'group',
      rowGroup: mode === 'group',
    },
    {
      key: 'product',
      title: '品名',
      width: 220,
      editable: true,
      filterType: 'text',
      // ツリーの親(注文)の行は品名を右へ広げる
      colSpan: parentColSpan > 1 ? ({ row }) => (row.kind === 'order' ? parentColSpan : 1) : undefined,
    },
    {
      key: 'qty',
      title: '数量',
      width: 80,
      align: 'right',
      editable: true,
      editor: { type: 'number', min: 0, integer: true },
      filterType: 'number',
      aggFunc: mode === 'group' || mode === 'tree' ? 'sum' : undefined,
    },
    {
      key: 'unitPrice',
      title: '単価',
      width: 100,
      align: 'right',
      editable: true,
      editor: { type: 'number', min: 0 },
      valueFormatter: yen,
      filterType: 'number',
    },
    {
      key: 'amount',
      title: '金額',
      width: 120,
      align: 'right',
      getValue: (row) => (row.kind === 'label' ? null : row.qty * row.unitPrice),
      valueFormatter: yen,
      filterType: 'number',
      aggFunc: mode === 'group' || mode === 'tree' ? 'sum' : undefined,
    },
    {
      key: 'orderTotal',
      title: '注文合計',
      width: 120,
      align: 'right',
      getValue: (row) => (row.kind === 'label' ? null : orderTotals.get(row.orderNo) ?? null),
      valueFormatter: yen,
      // 同じ注文の中だけ結ぶ
      spanRows: span ? ({ rowA, rowB }) => rowA.orderNo === rowB.orderNo : undefined,
    },
    {
      key: 'status',
      title: '状態',
      width: 180,
      // ツリーの親(注文)の行は状態をメモまで広げる
      colSpan: statusColSpan > 1 ? ({ row }) => (row.kind === 'order' ? statusColSpan : 1) : undefined,
      editable: true,
      editor: { type: 'select', multiple: true, options: STATUS_OPTIONS },
      filterType: 'auto',
    },
    {
      key: 'memo',
      title: 'メモ',
      width: 240,
      editable: true,
      autoHeight,
      editor: { type: 'text', multiline: true },
    },
  ]
}

// ラベル行(顧客ごと)のための並べ替え
function toCustomerSections(lines: OrderLine[]): Row[] {
  const byCustomer = new Map<string, OrderLine[]>()
  for (const l of lines) {
    let arr = byCustomer.get(l.customer)
    if (!arr) byCustomer.set(l.customer, (arr = []))
    arr.push(l)
  }
  const out: Row[] = []
  for (const [customer, arr] of [...byCustomer.entries()].sort((a, b) => a[0].localeCompare(b[0], 'ja'))) {
    out.push({
      kind: 'label',
      id: `L:${customer}`,
      customer,
      orderNo: '',
      orderDate: '',
      month: '',
      product: customer,
      qty: 0,
      unitPrice: 0,
      status: [],
      memo: '',
    })
    out.push(...arr)
  }
  return out
}

// ツリー(注文を親、明細を子)
function toTree(lines: OrderLine[]): Row[] {
  const out: Row[] = []
  let current: OrderHeader | null = null
  for (const l of lines) {
    if (!current || current.orderNo !== l.orderNo) {
      current = {
        kind: 'order',
        id: `O:${l.orderNo}`,
        orderNo: l.orderNo,
        customer: l.customer,
        orderDate: l.orderDate,
        month: l.month,
        product: `注文 ${l.orderNo}`,
        qty: 0,
        unitPrice: 0,
        status: [],
        memo: '',
        parentId: null,
      }
      out.push(current)
    }
    out.push({ ...l, parentId: current.id })
  }
  return out
}

function shapeRows(lines: OrderLine[], mode: Mode): Row[] {
  if (mode === 'label') return toCustomerSections(lines)
  if (mode === 'tree') return toTree(lines)
  return lines
}

type RowsChangeLog = { at: number; changedKeys: string[]; changedFields: Record<string, string[]>; added: string[]; removed: string[]; reordered: boolean }

declare global {
  interface Window {
    __grid?: SpreadsheetGridHandle<Row> | null
    __rowsLog: RowsChangeLog[]
    __rows?: () => Row[]
    __saved: SavePayload[]
    __saveLog: { ok: boolean; payload: SavePayload; error?: string }[]
    __pasteSkipped: { rowKey: string; columnKey: string; reason: string }[][]
  }
}
window.__rowsLog = []
window.__saved = fakeServer.saved
window.__saveLog = []
window.__pasteSkipped = []

function diffRows(prev: Row[], next: Row[]): RowsChangeLog {
  const prevByKey = new Map(prev.map((r) => [r.id, r]))
  const nextKeys = new Set<string>()
  const changedKeys: string[] = []
  const changedFields: Record<string, string[]> = {}
  const added: string[] = []
  for (const r of next) {
    nextKeys.add(r.id)
    const p = prevByKey.get(r.id)
    if (!p) {
      added.push(r.id)
      continue
    }
    if (p !== r) {
      changedKeys.push(r.id)
      const fields: string[] = []
      for (const k of Object.keys(r) as (keyof Row)[]) {
        if (JSON.stringify(p[k]) !== JSON.stringify(r[k])) fields.push(String(k))
      }
      changedFields[r.id] = fields
    }
  }
  const removed = prev.filter((r) => !nextKeys.has(r.id)).map((r) => r.id)
  let reordered = false
  if (prev.length === next.length) {
    for (let i = 0; i < prev.length; i++) {
      if (prev[i]!.id !== next[i]!.id) {
        reordered = true
        break
      }
    }
  }
  return { at: Date.now(), changedKeys, changedFields, added, removed, reordered }
}

export function App() {
  const gridRef = useRef<SpreadsheetGridHandle<Row>>(null)
  const [mode, setMode] = useState<Mode>(initialMode)
  const [span, setSpan] = useState(initialSpan)
  const [autoHeight, setAutoHeight] = useState(initialAutoHeight)
  const [lines, setLines] = useState<OrderLine[] | null>(null)
  const [rows, setRows] = useState<Row[]>([])
  const [loading, setLoading] = useState(true)
  const [unsaved, setUnsaved] = useState({ rowCount: 0, cellCount: 0 })
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    fakeServer.fetchLines(lineCount).then((ls) => {
      if (cancelled) return
      setLines(ls)
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [])

  // モードが変わったら行の形を作り直す
  useEffect(() => {
    if (lines) setRows(shapeRows(lines, mode))
  }, [lines, mode])

  const rowsRef = useRef(rows)
  rowsRef.current = rows
  useEffect(() => {
    window.__rows = () => rowsRef.current
  })

  const onRowsChange = useCallback((next: Row[]) => {
    window.__rowsLog.push(diffRows(rowsRef.current, next))
    setRows(next)
  }, [])

  const orderTotals = useMemo(() => {
    const m = new Map<string, number>()
    for (const r of rows) if (r.kind === 'line') m.set(r.orderNo, (m.get(r.orderNo) ?? 0) + r.qty * r.unitPrice)
    return m
  }, [rows])
  const columns = useMemo(() => buildColumns({ span, autoHeight, mode, orderTotals }), [span, autoHeight, mode, orderTotals])

  const labelRow = useMemo<LabelRowOptions<Row, CustomerLabel> | undefined>(
    () =>
      mode === 'label'
        ? {
            isLabelRow,
            getLabel: (row) => row.customer,
            sticky: true,
          }
        : undefined,
    [mode],
  )

  const save = async () => {
    const grid = gridRef.current
    if (!grid) return
    const changes = grid.getChanges()
    if (changes.rowCount === 0) return
    const payload: SavePayload = changes.rows.map(({ rowKey, columnKeys, row }) => ({
      rowKey: String(rowKey),
      changes: Object.fromEntries(columnKeys.map((k) => [k, (row as Record<string, unknown>)[k]])),
    }))
    setSaving(true)
    setMessage('保存中…')
    try {
      await fakeServer.save(payload)
      window.__saveLog.push({ ok: true, payload })
      grid.markChangesSaved(changes)
      setMessage(`${payload.length} 行を保存しました`)
    } catch (e) {
      window.__saveLog.push({ ok: false, payload, error: String(e) })
      setMessage(`保存に失敗しました: ${(e as Error).message}`)
    } finally {
      setSaving(false)
    }
  }

  useEffect(() => {
    window.__grid = gridRef.current
  })

  return (
    <div className="flex h-screen flex-col gap-2 bg-slate-50 p-3 text-slate-800">
      <header className="flex flex-wrap items-center gap-3">
        <h1 className="text-lg font-bold">注文明細</h1>
        <label className="flex items-center gap-1 text-sm">
          表示
          <select
            data-testid="mode"
            className="rounded border border-slate-300 bg-white px-2 py-1"
            value={mode}
            onChange={(e) => setMode(e.target.value as Mode)}
          >
            <option value="plain">明細</option>
            <option value="group">月ごとのグループ</option>
            <option value="label">顧客ごとの見出し</option>
            <option value="page">ページ送り</option>
            <option value="detail">展開行</option>
            <option value="tree">注文のツリー</option>
            <option value="drag">行の並べ替え</option>
          </select>
        </label>
        <label className="flex items-center gap-1 text-sm">
          <input data-testid="span" type="checkbox" checked={span} onChange={(e) => setSpan(e.target.checked)} />
          同じ注文を結合
        </label>
        <label className="flex items-center gap-1 text-sm">
          <input type="checkbox" checked={autoHeight} onChange={(e) => setAutoHeight(e.target.checked)} />
          メモの高さを合わせる
        </label>
        <button
          type="button"
          data-testid="save"
          className="rounded bg-blue-600 px-3 py-1 text-sm text-white disabled:bg-slate-300"
          disabled={unsaved.rowCount === 0 || saving}
          onClick={() => void save()}
        >
          保存({unsaved.rowCount} 行)
        </button>
        <button
          type="button"
          className="rounded border border-slate-300 bg-white px-3 py-1 text-sm"
          onClick={() => gridRef.current?.downloadCsv('注文明細.csv')}
        >
          CSV
        </button>
        <span data-testid="message" className="text-sm text-slate-600">
          {message}
        </span>
      </header>
      <div className="min-h-0 flex-1">
        <SpreadsheetGrid<Row, CustomerLabel>
          ref={gridRef}
          rows={rows}
          onRowsChange={onRowsChange}
          columns={columns}
          rowKeyGetter={rowKeyGetter}
          loading={loading}
          autoHeight={autoHeight}
          height="100%"
          trackChanges
          onPasteSkipped={({ cells }) => {
            window.__pasteSkipped.push(cells.map((c) => ({ rowKey: String(c.rowKey), columnKey: c.columnKey, reason: c.reason })))
            setMessage(`${cells.length} セルは貼り付けませんでした`)
          }}
          onChangesChange={({ rowCount, cellCount }) => setUnsaved({ rowCount, cellCount })}
          find
          enableColumnFilter
          enableGlobalFilter
          labelRow={labelRow}
          pagination={mode === 'page' ? { pageSize: 50 } : undefined}
          detailRow={
            mode === 'detail'
              ? {
                  height: 120,
                  isExpandable: (row) => row.kind === 'line',
                  render: ({ row }) => (
                    <div className="p-3 text-sm">
                      <div className="font-bold">
                        {row.orderNo} / {row.customer}
                      </div>
                      <div>
                        {row.product} × {row.qty}(単価 {row.unitPrice.toLocaleString()} 円)
                      </div>
                      <div className="text-slate-500">メモ: {row.memo || '(なし)'}</div>
                    </div>
                  ),
                }
              : undefined
          }
          treeData={
            mode === 'tree'
              ? { getParentKey: (row) => row.parentId ?? null, column: 'product', defaultOpenDepth: 'all' }
              : undefined
          }
          enableRowDrag={mode === 'drag'}
          isRowDraggable={(row) => row.kind === 'line'}
        />
      </div>
    </div>
  )
}
