import { useEffect, useMemo, useRef, useState } from 'react'
import {
  SpreadsheetGrid,
  numberFormatter,
  type GridColumn,
  type GridContextMenuItem,
  type GridContextMenuParams,
  type GridChangesSummary,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid'
import {
  ACTUAL_DAYS,
  CATEGORIES,
  CHANNELS,
  DAY_COUNT,
  PRIORITIES,
  REGIONS,
  STATUSES,
  STORES,
  createPlan,
  createSales,
  dayKey,
  type PlanRow,
  type SaleRow,
} from './data'
import { saveChanges, serverOptions, type SavePayload } from './fakeServer'

const params = new URLSearchParams(location.search)
const initialTable = params.get('table') === 'plan' ? 'plan' : 'sales'
const initialTrack = params.get('track') !== '0'
const initialHighlight = params.get('hl') === '1'
const initialDark = params.get('dark') === '1'
const salesCount = Number(params.get('n') ?? 1_000_000)
const planCount = Number(params.get('pn') ?? 5_000)
// 切り分け用: cf=0 で条件付き書式なし、total=0 で合計行なし
const useCf = params.get('cf') !== '0'
const useTotal = params.get('total') !== '0'
// 回避策の確認用: stable=1 で rowKeyGetter をモジュールの関数にする
const stableKeys = params.get('stable') === '1'
const saleKey = (row: SaleRow) => row.id

// 計測と点検のための足場(開発者がデバッグ用に置くもの)
type Perf = { rowsChangeAt: number; commitAt: number; paintAt: number; changesAt: number; rowsChangeCount: number }
const perf: Perf = { rowsChangeAt: 0, commitAt: 0, paintAt: 0, changesAt: 0, rowsChangeCount: 0 }
declare global {
  interface Window {
    __c6: {
      grid: SpreadsheetGridHandle<any> | null
      perf: Perf
      summary: GridChangesSummary
      setRows?: (fn: (prev: any[]) => any[]) => void
      server: typeof serverOptions
      lastSave?: { ok: boolean; rows: number; ms: { check: number; getChanges: number; payload: number; total: number } }
    }
  }
}
window.__c6 = { grid: null, perf, summary: { rowCount: 0, cellCount: 0 }, server: serverOptions }

const yen = numberFormatter({ maximumFractionDigits: 0 })
const opts = (values: readonly string[]) => values.map((v) => ({ value: v, label: v }))

const salesColumnsBase: GridColumn<SaleRow>[] = [
  { key: 'id', title: '伝票No', width: 96, pinned: 'left', editable: false },
  { key: 'date', title: '売上日', width: 120, editor: { type: 'date' }, filterType: 'dateSet' },
  { key: 'store', title: '店舗', width: 150, editor: { type: 'select', options: opts(STORES) }, filterType: 'select' },
  { key: 'staff', title: '担当者', width: 110 },
  { key: 'customer', title: '顧客', width: 150 },
  { key: 'product', title: '商品', width: 190 },
  { key: 'category', title: '分類', width: 90, editor: { type: 'select', options: opts(CATEGORIES) }, filterType: 'select' },
  {
    key: 'qty',
    title: '数量',
    width: 100,
    align: 'right',
    editor: { type: 'number', min: 0, integer: true },
    filterType: 'number',
    conditionalFormat: { dataBar: {} },
    aggFunc: 'sum',
  },
  { key: 'price', title: '単価', width: 100, align: 'right', editor: { type: 'number', min: 0 }, valueFormatter: yen, filterType: 'number' },
  {
    key: 'amount',
    title: '金額',
    width: 120,
    align: 'right',
    getValue: (row) => (row.qty ?? 0) * (row.price ?? 0),
    editable: false,
    valueFormatter: yen,
  },
  {
    key: 'discount',
    title: '割引%',
    width: 90,
    align: 'right',
    editor: { type: 'number', min: 0, max: 100 },
    conditionalFormat: { colorScale: {} },
  },
  {
    key: 'status',
    title: '状態',
    width: 100,
    editor: { type: 'select', options: opts(STATUSES) },
    filterType: 'select',
    conditionalFormat: { chips: { 受付: 'info', 出荷済: 'good', 保留: 'warning', 取消: 'critical' } },
  },
  { key: 'paid', title: '入金', width: 70, editor: { type: 'checkbox' } },
  {
    key: 'margin',
    title: '粗利率',
    width: 90,
    align: 'right',
    editor: { type: 'number' },
    conditionalFormat: { colorScale: { type: 'diverging' } },
  },
  { key: 'stock', title: '在庫', width: 80, align: 'right', editor: { type: 'number', min: 0, integer: true } },
  { key: 'region', title: '地域', width: 80, editor: { type: 'select', options: opts(REGIONS) } },
  { key: 'channel', title: '販路', width: 80, editor: { type: 'select', options: opts(CHANNELS) } },
  { key: 'note', title: '備考', width: 160 },
  { key: 'cost', title: '原価', width: 90, align: 'right', editor: { type: 'number' }, valueFormatter: yen },
  { key: 'tax', title: '税額', width: 90, align: 'right', editor: { type: 'number' }, valueFormatter: yen },
  { key: 'ship', title: '送料', width: 80, align: 'right', editor: { type: 'number' } },
  { key: 'points', title: 'ポイント', width: 90, align: 'right', editor: { type: 'number' } },
  { key: 'returns', title: '返品', width: 70, align: 'right', editor: { type: 'number' } },
  { key: 'rating', title: '評価', width: 70, align: 'right', editor: { type: 'number', min: 1, max: 5, integer: true } },
  { key: 'lead', title: '納期日数', width: 90, align: 'right', editor: { type: 'number' } },
  { key: 'weight', title: '重量kg', width: 90, align: 'right', editor: { type: 'number' } },
  { key: 'lot', title: 'ロット', width: 90 },
  { key: 'priority', title: '優先度', width: 80, editor: { type: 'select', options: opts(PRIORITIES) } },
  { key: 'memo', title: '社内メモ', width: 160 },
  { key: 'updatedBy', title: '更新者', width: 110 },
]

const salesColumns: GridColumn<SaleRow>[] = useCf ? salesColumnsBase : salesColumnsBase.map(({ conditionalFormat: _cf, ...c }) => c)

const planColumns: GridColumn<PlanRow>[] = [
  { key: 'id', title: '品番', width: 90, pinned: 'left', editable: false },
  { key: 'name', title: '品名', width: 180, pinned: 'left' },
  { key: 'category', title: '分類', width: 80, editor: { type: 'select', options: opts(CATEGORIES) } },
  {
    key: 'total',
    title: '合計',
    width: 90,
    align: 'right',
    editable: false,
    getValue: (row) => {
      let s = 0
      for (let d = 1; d <= DAY_COUNT; d++) s += row[dayKey(d)] ?? 0
      return s
    },
  },
  ...Array.from({ length: DAY_COUNT }, (_, i): GridColumn<PlanRow> => ({
    key: dayKey(i + 1),
    title: `${i + 1}日目`,
    width: 64,
    align: 'right',
    editor: { type: 'number', min: 0, integer: true },
    conditionalFormat: i < ACTUAL_DAYS ? { colorScale: {} } : undefined,
  })),
]

function useSaveFlow<T extends object>(gridRef: React.RefObject<SpreadsheetGridHandle<T> | null>, notify: (m: string, kind?: 'ok' | 'ng') => void) {
  const [saving, setSaving] = useState(false)
  const save = async () => {
    const grid = gridRef.current
    if (!grid || saving) return
    const t0 = performance.now()
    const invalid = grid.getInvalidCells()
    const t1 = performance.now()
    if (invalid.length > 0) {
      const first = invalid[0]!
      notify(`入力エラーが ${invalid.length.toLocaleString()} 件あります(${String(first.rowKey)} の ${first.columnKey})`, 'ng')
      grid.scrollToRow?.(first.sourceRowIndex)
      return
    }
    const changes = grid.getChanges()
    const t2 = performance.now()
    if (changes.rowCount === 0) {
      notify('保存する変更はありません')
      return
    }
    const payload: SavePayload = changes.rows.map(({ rowKey, columnKeys, row }) => ({
      id: rowKey,
      values: Object.fromEntries(columnKeys.map((k) => [k, (row as Record<string, unknown>)[k]])),
    }))
    const t3 = performance.now()
    setSaving(true)
    try {
      await saveChanges(payload)
      grid.markChangesSaved(changes)
      window.__c6.lastSave = { ok: true, rows: changes.rowCount, ms: { check: t1 - t0, getChanges: t2 - t1, payload: t3 - t2, total: performance.now() - t0 } }
      notify(`${changes.rowCount.toLocaleString()} 行(${changes.cellCount.toLocaleString()} セル)を保存しました`, 'ok')
    } catch (e) {
      window.__c6.lastSave = { ok: false, rows: changes.rowCount, ms: { check: t1 - t0, getChanges: t2 - t1, payload: t3 - t2, total: performance.now() - t0 } }
      notify(e instanceof Error ? e.message : '保存に失敗しました', 'ng')
    } finally {
      setSaving(false)
    }
  }
  return { save, saving }
}

function useRowsPerf<T>(rows: T[]) {
  useEffect(() => {
    perf.commitAt = performance.now()
    requestAnimationFrame(() => {
      // 次の描画の後
      setTimeout(() => {
        perf.paintAt = performance.now()
      }, 0)
    })
  }, [rows])
}

type GridProps = {
  track: boolean
  highlight: boolean
  dark: boolean
  onSummary: (s: GridChangesSummary) => void
  notify: (m: string, kind?: 'ok' | 'ng') => void
  registerSave: (fn: (() => Promise<void>) | null, saving: boolean) => void
}

function buildMenu<T>(params: GridContextMenuParams<T>, notify: GridProps['notify']): GridContextMenuItem[] {
  const revert = params.revertItems ?? []
  return [
    ...revert,
    ...(revert.length ? [{ kind: 'separator' as const, id: 'sep-revert' }] : []),
    {
      id: 'copy-key',
      label: '行のキーをコピー',
      onSelect: () => {
        void navigator.clipboard?.writeText(String(params.target.rowKey))
        notify(`${String(params.target.rowKey)} をコピーしました`)
      },
    },
  ]
}

function SalesGrid({ track, highlight, dark, onSummary, notify, registerSave }: GridProps) {
  const [rows, setRows] = useState<SaleRow[]>(() => createSales(salesCount))
  const gridRef = useRef<SpreadsheetGridHandle<SaleRow>>(null)
  const { save, saving } = useSaveFlow(gridRef, notify)
  // 列の選び方(備考の列を表示 / columns から外す / visible: false で隠す)
  const [noteMode, setNoteMode] = useState<'shown' | 'removed' | 'hidden'>('shown')
  const columns = useMemo(
    () =>
      noteMode === 'removed'
        ? salesColumns.filter((c) => c.key !== 'note')
        : noteMode === 'hidden'
          ? salesColumns.map((c) => (c.key === 'note' ? { ...c, visible: false } : c))
          : salesColumns,
    [noteMode],
  )
  useRowsPerf(rows)
  useEffect(() => {
    window.__c6.grid = gridRef.current
    window.__c6.setRows = setRows as never
  })
  useEffect(() => {
    registerSave(save, saving)
  })

  // 外からの更新(他の端末で在庫が変わった想定。先頭 200 行の在庫を書き換える)
  const pullStock = () => {
    setRows((prev) => {
      const next = prev.slice()
      for (let i = 0; i < 200 && i < next.length; i++) {
        const r = next[i]!
        next[i] = { ...r, stock: (r.stock ?? 0) + 1 }
      }
      return next
    })
    notify('サーバーから在庫を更新しました(先頭 200 行)')
  }
  // 一括値上げ(大阪梅田店の単価を 5% 上げる)
  const bulkRaise = () => {
    const grid = gridRef.current
    if (!grid) return
    const t0 = performance.now()
    grid.applyRows((prev) =>
      prev.map((r) => (r.store === '大阪梅田店' ? { ...r, price: Math.round((r.price ?? 0) * 1.05) } : r)),
    )
    notify(`大阪梅田店の単価を 5% 上げました(${Math.round(performance.now() - t0)}ms)`)
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div className="flex flex-wrap gap-2 text-sm">
        <button type="button" className="rounded border border-slate-300 px-2 py-1 hover:bg-slate-100 dark:border-slate-600 dark:hover:bg-slate-800" onClick={pullStock}>
          サーバーから在庫を更新
        </button>
        <button type="button" className="rounded border border-slate-300 px-2 py-1 hover:bg-slate-100 dark:border-slate-600 dark:hover:bg-slate-800" onClick={bulkRaise}>
          大阪梅田店を 5% 値上げ
        </button>
        <select
          aria-label="備考の列"
          className="rounded border border-slate-300 px-2 py-1 dark:border-slate-600 dark:bg-slate-900"
          value={noteMode}
          onChange={(e) => setNoteMode(e.target.value as typeof noteMode)}
        >
          <option value="shown">備考: 表示</option>
          <option value="removed">備考: 列から外す</option>
          <option value="hidden">備考: 隠す(visible: false)</option>
        </select>
      </div>
      <div className="min-h-0 flex-1">
        <SpreadsheetGrid
          ref={gridRef}
          ariaLabel="売上明細"
          rows={rows}
          onRowsChange={(next) => {
            perf.rowsChangeAt = performance.now()
            perf.rowsChangeCount++
            setRows(next)
          }}
          rowKeyGetter={stableKeys ? saleKey : (row) => row.id}
          columns={columns}
          height="100%"
          theme={dark ? 'dark' : 'light'}
          trackChanges={track}
          onChangesChange={(s) => {
            perf.changesAt = performance.now()
            onSummary(s)
          }}
          highlightChanges={highlight}
          fillHandle
          enableContextMenu
          getContextMenuItems={(p) => buildMenu(p, notify)}
          totalRow={useTotal}
        />
      </div>
    </div>
  )
}

function PlanGrid({ track, highlight, dark, onSummary, notify, registerSave }: GridProps) {
  const [rows, setRows] = useState<PlanRow[]>(() => createPlan(planCount))
  const gridRef = useRef<SpreadsheetGridHandle<PlanRow>>(null)
  const { save, saving } = useSaveFlow(gridRef, notify)
  useRowsPerf(rows)
  useEffect(() => {
    window.__c6.grid = gridRef.current
    window.__c6.setRows = setRows as never
  })
  useEffect(() => {
    registerSave(save, saving)
  })
  return (
    <div className="min-h-0 flex-1">
      <SpreadsheetGrid
        ref={gridRef}
        ariaLabel="出荷計画"
        rows={rows}
        onRowsChange={(next) => {
          perf.rowsChangeAt = performance.now()
          perf.rowsChangeCount++
          setRows(next)
        }}
        rowKeyGetter={(row) => row.id}
        columns={planColumns}
        height="100%"
        theme={dark ? 'dark' : 'light'}
        trackChanges={track}
        onChangesChange={(s) => {
          perf.changesAt = performance.now()
          onSummary(s)
        }}
        highlightChanges={highlight}
        fillHandle
        enableContextMenu
        getContextMenuItems={(p) => buildMenu(p, notify)}
      />
    </div>
  )
}

export function App() {
  const [table, setTable] = useState<'sales' | 'plan'>(initialTable)
  const [track, setTrack] = useState(initialTrack)
  const [highlight, setHighlight] = useState(initialHighlight)
  const [dark, setDark] = useState(initialDark)
  const [forceFail, setForceFail] = useState(false)
  const [summary, setSummary] = useState<GridChangesSummary>({ rowCount: 0, cellCount: 0 })
  const [toast, setToast] = useState<{ text: string; kind: 'ok' | 'ng' | 'info' } | null>(null)
  const saveRef = useRef<{ fn: (() => Promise<void>) | null; saving: boolean }>({ fn: null, saving: false })
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
  }, [dark])
  useEffect(() => {
    serverOptions.forceFail = forceFail
  }, [forceFail])

  const notify = useMemo(
    () => (text: string, kind: 'ok' | 'ng' | 'info' = 'info') => setToast({ text, kind }),
    [],
  )
  const onSummary = (s: GridChangesSummary) => {
    window.__c6.summary = s
    setSummary(s)
  }
  const registerSave = (fn: (() => Promise<void>) | null, s: boolean) => {
    saveRef.current = { fn, saving: s }
    if (s !== saving) setSaving(s)
  }

  // 未保存があるときにページを離れようとしたら確かめる
  useEffect(() => {
    if (summary.rowCount === 0) return
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault()
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [summary.rowCount])

  const switchTable = (next: 'sales' | 'plan') => {
    if (next === table) return
    if (summary.rowCount > 0 && !window.confirm('未保存の変更があります。保存せずに表を切り替えますか?')) return
    setSummary({ rowCount: 0, cellCount: 0 })
    setTable(next)
  }

  const gridProps: GridProps = { track, highlight, dark, onSummary, notify, registerSave }

  return (
    <div className="flex h-full flex-col gap-3 bg-white p-4 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="flex flex-wrap items-center gap-3">
        <h1 className="text-lg font-bold">売上明細の一括修正</h1>
        <div className="flex overflow-hidden rounded-md border border-slate-300 text-sm dark:border-slate-600">
          <button
            type="button"
            className={`px-3 py-1 ${table === 'sales' ? 'bg-blue-600 text-white' : ''}`}
            onClick={() => switchTable('sales')}
          >
            売上明細(100 万行 × 30 列)
          </button>
          <button
            type="button"
            className={`px-3 py-1 ${table === 'plan' ? 'bg-blue-600 text-white' : ''}`}
            onClick={() => switchTable('plan')}
          >
            出荷計画(5,000 行 × 200 列)
          </button>
        </div>
        <label className="flex items-center gap-1 text-sm">
          <input type="checkbox" checked={track} onChange={(e) => setTrack(e.target.checked)} data-testid="track" />
          変更の追跡
        </label>
        <label className="flex items-center gap-1 text-sm">
          <input type="checkbox" checked={highlight} onChange={(e) => setHighlight(e.target.checked)} />
          変更を光らせる
        </label>
        <label className="flex items-center gap-1 text-sm">
          <input type="checkbox" checked={dark} onChange={(e) => setDark(e.target.checked)} />
          ダーク
        </label>
        <label className="flex items-center gap-1 text-sm">
          <input type="checkbox" checked={forceFail} onChange={(e) => setForceFail(e.target.checked)} />
          保存を失敗させる
        </label>
        <div className="ml-auto flex items-center gap-2">
          <span className="text-sm text-slate-600 dark:text-slate-300" data-testid="unsaved">
            {summary.rowCount > 0
              ? `未保存 ${summary.rowCount.toLocaleString()} 行 / ${summary.cellCount.toLocaleString()} セル`
              : '未保存の変更なし'}
          </span>
          <button
            type="button"
            className="rounded-md border border-slate-300 px-3 py-1 text-sm disabled:opacity-40 dark:border-slate-600"
            disabled={summary.rowCount === 0}
            onClick={() => {
              const t0 = performance.now()
              window.__c6.grid?.revertChanges()
              notify(`すべて取り消しました(${Math.round(performance.now() - t0)}ms)`)
            }}
          >
            すべて取り消す
          </button>
          <button
            type="button"
            data-testid="save"
            className="rounded-md bg-blue-600 px-3 py-1 text-sm font-semibold text-white disabled:opacity-40"
            disabled={summary.rowCount === 0 || saving}
            onClick={() => void saveRef.current.fn?.()}
          >
            {saving ? '保存中…' : '保存'}
          </button>
        </div>
      </header>
      {toast && (
        <div
          role="status"
          data-testid="toast"
          className={`rounded-md px-3 py-2 text-sm ${
            toast.kind === 'ng'
              ? 'bg-red-50 text-red-800 dark:bg-red-950 dark:text-red-200'
              : toast.kind === 'ok'
                ? 'bg-green-50 text-green-800 dark:bg-green-950 dark:text-green-200'
                : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'
          }`}
        >
          {toast.text}
        </div>
      )}
      {table === 'sales' ? <SalesGrid key="sales" {...gridProps} /> : <PlanGrid key="plan" {...gridProps} />}
    </div>
  )
}
