// 商品マスタ(100,000 行 × 12 列)。画面いっぱいの高さで、高さに合わせてページに区切る。
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  SpreadsheetGrid,
  numberFormatter,
  type GridColumn,
  type GridPageInfo,
  type GridState,
  type SpreadsheetGridHandle,
  type GridChangesSummary,
  type RowSelectionModel,
} from '@ishibashi0112/spreadsheet-grid'
import { BRANDS, CATEGORIES, STATUSES, SUPPLIERS, type Product } from './data'
import { fetchImport, fetchProducts, saveProducts } from './fakeServer'

const toOptions = (values: readonly string[]) => values.map((value) => ({ value, label: value }))
const yen = numberFormatter({ maximumFractionDigits: 0 })

const columns: GridColumn<Product>[] = [
  { key: 'code', title: '品番', width: 110, pinned: 'left', filterType: 'text' },
  { key: 'name', title: '品名', width: 220, editable: true, filterType: 'text' },
  {
    key: 'category',
    title: 'カテゴリ',
    width: 100,
    editable: true,
    editor: { type: 'select', options: toOptions(CATEGORIES) },
    filterType: 'set',
  },
  {
    key: 'brand',
    title: 'ブランド',
    width: 130,
    editable: true,
    editor: { type: 'select', options: toOptions(BRANDS) },
    filterType: 'set',
  },
  { key: 'jan', title: 'JAN', width: 140, editable: true, filterType: 'text' },
  {
    key: 'supplier',
    title: '仕入先',
    width: 120,
    editable: true,
    editor: { type: 'select', options: toOptions(SUPPLIERS) },
    filterType: 'set',
  },
  {
    key: 'price',
    title: '売価',
    width: 100,
    align: 'right',
    editable: true,
    editor: { type: 'number', min: 0, integer: true },
    valueFormatter: yen,
    filterType: 'number',
  },
  {
    key: 'cost',
    title: '原価',
    width: 100,
    align: 'right',
    editable: true,
    editor: { type: 'number', min: 0, integer: true },
    valueFormatter: yen,
    filterType: 'number',
  },
  {
    key: 'stock',
    title: '在庫',
    width: 90,
    align: 'right',
    editable: true,
    editor: { type: 'number', min: 0, integer: true },
    valueFormatter: yen,
    filterType: 'number',
  },
  {
    key: 'releaseDate',
    title: '発売日',
    width: 120,
    editable: true,
    editor: { type: 'date' },
    filterType: 'dateSet',
  },
  {
    key: 'status',
    title: '状態',
    width: 100,
    editable: true,
    editor: { type: 'select', options: toOptions(STATUSES) },
    filterType: 'set',
    conditionalFormat: { chips: { 販売中: 'good', 入荷待ち: 'warning', 販売終了: 'critical' } },
  },
  { key: 'note', title: '備考', width: 160, editable: true, filterType: 'text' },
]

const rowKeyGetter = (row: Product) => row.id

const STATE_KEY = 'pg3-products-grid'
const NO_PAGE = new URLSearchParams(location.search).has('nopage')

function loadSavedState(): Partial<GridState> | undefined {
  try {
    const raw = localStorage.getItem(STATE_KEY)
    return raw ? (JSON.parse(raw) as Partial<GridState>) : undefined
  } catch {
    return undefined
  }
}

declare global {
  interface Window {
    __grid: SpreadsheetGridHandle<Product> | null
    __app: {
      pageChanges: GridPageInfo[]
      rowsChanges: number
      lastRowsChange: { at: number; changedIds: number[] } | null
      stateChanges: number
      changes: GridChangesSummary | null
      rows: () => Product[]
      baseline: () => Product[]
    }
  }
}

window.__app = {
  pageChanges: [],
  rowsChanges: 0,
  lastRowsChange: null,
  stateChanges: 0,
  changes: null,
  rows: () => [],
  baseline: () => [],
}

export function App() {
  const [rows, setRows] = useState<Product[]>([])
  const [baseline, setBaseline] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [autoPage, setAutoPage] = useState(true)
  const [showRemoved, setShowRemoved] = useState(false)
  const [dark, setDark] = useState(false)
  const [page, setPage] = useState<GridPageInfo | null>(null)
  const [changes, setChanges] = useState<GridChangesSummary>({ rowCount: 0, cellCount: 0 })
  const [selectedCount, setSelectedCount] = useState(0)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)
  const gridRef = useRef<SpreadsheetGridHandle<Product>>(null)
  const [initialState] = useState(loadSavedState)

  window.__app.rows = () => rows
  window.__app.baseline = () => baseline

  useEffect(() => {
    window.__grid = gridRef.current
  })

  const load = useCallback(async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const data = await fetchProducts()
      setRows(data.rows)
      setBaseline(data.rows)
    } catch (error) {
      setLoadError(String(error))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
  }, [dark])

  const handleRowsChange = useCallback((next: Product[]) => {
    window.__app.rowsChanges += 1
    // 検証用: どの行が変わったか(参照が変わった行)
    const prev = window.__app.rows()
    const changedIds: number[] = []
    const prevById = new Map(prev.map((row) => [row.id, row]))
    for (const row of next) if (prevById.get(row.id) !== row) changedIds.push(row.id)
    window.__app.lastRowsChange = { at: performance.now(), changedIds }
    setRows(next)
  }, [])

  const reload = () => {
    if (changes.rowCount > 0 && !confirm('保存していない変更があります。破棄して読み込み直しますか?')) return
    void load()
  }

  const importPriceList = async () => {
    setLoading(true)
    try {
      const next = await fetchImport()
      setRows(next)
      setMessage({ kind: 'ok', text: '価格表を取り込みました。保存するまでサーバーには反映されません。' })
    } finally {
      setLoading(false)
    }
  }

  const save = async () => {
    const grid = gridRef.current
    if (!grid) return
    const result = grid.getChanges()
    const sent = rows // 送る時点の行
    setSaving(true)
    setMessage(null)
    try {
      await saveProducts({
        insert: result.added?.map(({ row }) => row) ?? [],
        update: result.rows.map(({ row }) => row),
        delete: result.removed?.map(({ rowKey }) => rowKey) ?? [],
      })
      setBaseline(sent)
      setMessage({ kind: 'ok', text: `${result.rows.length + (result.added?.length ?? 0) + (result.removed?.length ?? 0)} 件を保存しました` })
    } catch (error) {
      setMessage({ kind: 'error', text: error instanceof Error ? error.message : String(error) })
    } finally {
      setSaving(false)
    }
  }

  const discontinueSelected = () => {
    const grid = gridRef.current
    if (!grid) return
    const keys = new Set(grid.getSelectedRowKeys())
    if (keys.size === 0) return
    if (!confirm(`${keys.size} 件の商品を販売終了にしますか?`)) return
    grid.applyRows((prev) => prev.map((row) => (keys.has(row.id) && row.status !== '販売終了' ? { ...row, status: '販売終了' } : row)))
  }

  const downloadCsv = (scope: 'view' | 'page') => {
    gridRef.current?.downloadCsv(scope === 'page' ? 'products-page.csv' : 'products.csv', { scope })
  }

  const pagination = useMemo(
    () => (autoPage ? { autoPageSize: true } : { pageSize: 100, pageSizeOptions: [100, 500, 1000] }),
    [autoPage],
  )
  const trackChanges = useMemo(() => ({ baseline, showRemoved }), [baseline, showRemoved])

  return (
    <div className="flex h-full flex-col bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="flex flex-nowrap items-center gap-2 overflow-x-auto whitespace-nowrap border-b border-slate-200 px-4 py-2 dark:border-slate-800">
        <h1 className="mr-4 text-lg font-bold">商品マスタ</h1>
        <button
          type="button"
          className="rounded border border-slate-300 px-3 py-1 text-sm hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800"
          onClick={reload}
          disabled={loading}
        >
          再読み込み
        </button>
        <button
          type="button"
          className="rounded border border-slate-300 px-3 py-1 text-sm hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800"
          onClick={() => void importPriceList()}
          disabled={loading}
        >
          価格表を取り込む
        </button>
        <button
          type="button"
          className="rounded bg-blue-600 px-3 py-1 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          onClick={() => void save()}
          disabled={saving || loading || changes.rowCount + (changes.addedCount ?? 0) + (changes.removedCount ?? 0) === 0}
        >
          {saving ? '保存中…' : `保存(${changes.rowCount + (changes.addedCount ?? 0) + (changes.removedCount ?? 0)} 件)`}
        </button>
        <button
          type="button"
          className="rounded border border-slate-300 px-3 py-1 text-sm hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800"
          onClick={discontinueSelected}
          disabled={selectedCount === 0}
        >
          選択した {selectedCount} 件を販売終了に
        </button>
        <span className="mx-2 h-5 w-px bg-slate-300 dark:bg-slate-700" />
        <label className="flex items-center gap-1 text-sm">
          <input type="checkbox" checked={autoPage} onChange={(e) => setAutoPage(e.target.checked)} />
          高さに合わせる
        </label>
        <label className="flex items-center gap-1 text-sm">
          <input type="checkbox" checked={showRemoved} onChange={(e) => setShowRemoved(e.target.checked)} />
          廃番の行も出す
        </label>
        <label className="flex items-center gap-1 text-sm">
          <input type="checkbox" checked={dark} onChange={(e) => setDark(e.target.checked)} />
          ダーク
        </label>
        <span className="mx-2 h-5 w-px bg-slate-300 dark:bg-slate-700" />
        <button
          type="button"
          className="rounded border border-slate-300 px-3 py-1 text-sm hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
          onClick={() => downloadCsv('view')}
        >
          CSV(全件)
        </button>
        <button
          type="button"
          className="rounded border border-slate-300 px-3 py-1 text-sm hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
          onClick={() => downloadCsv('page')}
        >
          CSV(このページ)
        </button>
        <span data-testid="page-info" className="ml-auto w-56 shrink-0 text-right text-sm text-slate-500 dark:text-slate-400">
          {page ? `${page.page + 1} / ${page.pageCount} ページ(1 ページ ${page.pageSize} 行)` : ''}
        </span>
      </header>
      {message && (
        <div
          role="status"
          className={
            message.kind === 'ok'
              ? 'bg-emerald-50 px-4 py-1 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200'
              : 'bg-red-50 px-4 py-1 text-sm text-red-800 dark:bg-red-950 dark:text-red-200'
          }
        >
          {message.text}
        </div>
      )}
      {loadError && (
        <div role="alert" className="bg-red-50 px-4 py-1 text-sm text-red-800">
          読み込みに失敗しました: {loadError}
        </div>
      )}
      <main className="min-h-0 flex-1 p-2">
        <SpreadsheetGrid
          ref={gridRef}
          rows={rows}
          onRowsChange={handleRowsChange}
          columns={columns}
          rowKeyGetter={rowKeyGetter}
          height="100%"
          theme="class"
          loading={loading}
          pagination={NO_PAGE ? undefined : pagination}
          onPageChange={(info) => {
            window.__app.pageChanges.push(info)
            setPage(info)
          }}
          initialState={initialState}
          onStateChange={(state) => {
            window.__app.stateChanges += 1
            localStorage.setItem(STATE_KEY, JSON.stringify(state))
          }}
          fillHandle
          find={{ replace: true }}
          trackChanges={trackChanges}
          onChangesChange={(summary) => {
            window.__app.changes = summary
            setChanges(summary)
          }}
          enableRowSelection
          onRowSelectionChange={(model: RowSelectionModel) => {
            setSelectedCount(gridRef.current?.getSelectedRowCount() ?? (model.type === 'include' ? model.rowKeys.length : 0))
          }}
        />
      </main>
    </div>
  )
}
