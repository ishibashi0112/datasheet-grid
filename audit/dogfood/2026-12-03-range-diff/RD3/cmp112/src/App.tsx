// 商品マスタの取り込み。取り込む前の版を baseline にして、取り込みファイルとの差分を見せる。
import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import {
  SpreadsheetGrid,
  numberFormatter,
  type GridChangesSummary,
  type GridColumn,
  type GridRangeDecoration,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid'
import { CATEGORIES, MAKERS, STATUSES, SUPPLIERS, UNITS, createMaster, type Product } from './data'
import { buildImportCsv, parseImportCsv, type Correction } from './importer'
import { createFakeServer, type FakeServer } from './fakeServer'

const toOptions = (values: readonly string[]) => values.map((value) => ({ value, label: value }))
const yen = numberFormatter({ maximumFractionDigits: 0 })

// 大きな表なのでコンポーネントの外で定義する(ドキュメントの「大きなデータでの注意点」)
const rowKeyGetter = (row: Product) => row.code

const columns: GridColumn<Product>[] = [
  { key: 'code', title: '品番', width: 120, pinned: 'left', filterType: 'text' },
  { key: 'name', title: '品名', width: 240, editable: true, filterType: 'text' },
  { key: 'category', title: 'カテゴリ', width: 100, editable: true, editor: { type: 'select', options: toOptions(CATEGORIES) }, filterType: 'set' },
  { key: 'maker', title: 'メーカー', width: 120, editable: true, editor: { type: 'select', options: toOptions(MAKERS) }, filterType: 'set' },
  { key: 'spec', title: '規格', width: 90, editable: true, filterType: 'text' },
  { key: 'unit', title: '単位', width: 70, editable: true, editor: { type: 'select', options: toOptions(UNITS) }, filterType: 'set' },
  {
    key: 'price',
    title: '単価',
    width: 110,
    align: 'right',
    editable: true,
    editor: { type: 'number', min: 0, integer: true },
    valueFormatter: yen,
    filterType: 'number',
  },
  { key: 'cost', title: '原価', width: 110, align: 'right', editable: true, editor: { type: 'number', min: 0 }, valueFormatter: yen, filterType: 'number' },
  {
    key: 'stock',
    title: '在庫数',
    width: 100,
    align: 'right',
    editable: true,
    editor: { type: 'number', min: 0, integer: true },
    valueFormatter: numberFormatter(),
    filterType: 'number',
  },
  { key: 'supplier', title: '仕入先', width: 120, editable: true, editor: { type: 'select', options: toOptions(SUPPLIERS) }, filterType: 'set' },
  { key: 'updatedAt', title: '更新日', width: 120, editable: true, editor: { type: 'date' }, filterType: 'dateSet' },
  {
    key: 'status',
    title: '状態',
    width: 110,
    pinned: 'right',
    editable: true,
    editor: { type: 'select', options: toOptions(STATUSES) },
    filterType: 'set',
    conditionalFormat: { chips: { 販売中: 'good', 入荷待ち: 'warning', 販売終了: 'critical' } },
  },
]

const params = new URLSearchParams(location.search)
const ROW_COUNT = Number(params.get('rows') ?? 100_000)
// 計測用: track=off で trackChanges なし、track=true で trackChanges(true)、既定は baseline
const TRACK = params.get('track') ?? 'baseline'
// 計測用: initial=imported で、開いたときから取り込んだ後の表(baseline は取り込む前)
const INITIAL_IMPORTED = params.get('initial') === 'imported'
const INITIAL_DECO = (params.get('deco') ?? '200') as DecoMode

const NEW_BLOCK = Array.from({ length: 200 }, (_, i) => `P${String(100_001 + i).padStart(6, '0')}`)

type DecoMode = 'none' | '200' | 'all' | 'dense' | 'grouped'

// 計測用: 先頭の 120 行 × 10 列に 1 セルずつの飾り(1,200 個)を密に置く
const DENSE_KEYS: (keyof Product)[] = ['name', 'category', 'maker', 'spec', 'unit', 'price', 'cost', 'stock', 'supplier', 'updatedAt']

// 単価が 3 割を超えて動いた行(要確認)を探す
const findReview = (before: readonly Product[], after: readonly Product[]): string[] => {
  const map = new Map(before.map((row) => [row.code, row]))
  const keys: string[] = []
  for (const row of after) {
    const old = map.get(row.code)
    if (old?.price && row.price != null && Math.abs(row.price - old.price) / old.price > 0.3) keys.push(row.code)
  }
  return keys
}

const toDecorations = (corrections: readonly Correction[], mode: DecoMode, review: readonly string[], newBlock: readonly string[]): GridRangeDecoration[] => {
  if (mode === 'none') return []
  const extra: GridRangeDecoration[] = [
    { id: 'review', rowKeys: review, columnKeys: ['price'], label: '要確認', color: '#d97706', fill: true, lineStyle: 'dashed' },
    { id: 'new-block', rowKeys: newBlock, columnKeys: ['code', 'name', 'category', 'maker', 'spec', 'unit', 'price', 'cost', 'stock', 'supplier', 'updatedAt', 'status'], label: '仕入先の新商品', color: '#16a34a' },
  ]
  if (mode === 'dense') {
    const out: GridRangeDecoration[] = []
    for (let i = 1; i <= 120; i += 1) {
      for (const key of DENSE_KEYS) out.push({ id: `dense:${i}:${key}`, rowKeys: [`P${String(i).padStart(6, '0')}`], columnKeys: [key], label: 'AI', color: i % 2 ? '#7c3aed' : '#0891b2' })
    }
    return out
  }
  if (mode === 'grouped') {
    // 列ごとに 1 つの飾りにまとめる(行は離れていてよい)
    const byColumn = new Map<string, string[]>()
    for (const c of corrections) byColumn.set(c.columnKey, [...(byColumn.get(c.columnKey) ?? []), c.code])
    return [...extra, ...[...byColumn].map(([columnKey, rowKeys]) => ({ id: `fix:${columnKey}`, rowKeys, columnKeys: [columnKey], label: '自動補正', color: '#7c3aed' }))]
  }
  const list = mode === '200' ? corrections.slice(0, 200) : corrections
  return [...extra, ...list.map((c) => ({
    id: `fix:${c.code}:${c.columnKey}`,
    rowKeys: [c.code],
    columnKeys: [c.columnKey],
    label: '自動補正',
    color: '#7c3aed',
  }))]
}

declare global {
  interface Window {
    __app?: {
      grid: () => SpreadsheetGridHandle<Product> | null
      rows: () => Product[]
      baseline: () => Product[]
      server: FakeServer
      corrections: () => Correction[]
      events: { t: number; type: string; detail?: unknown }[]
      importAt: number
    }
  }
}

const events: { t: number; type: string; detail?: unknown }[] = []
const record = (type: string, detail?: unknown) => events.push({ t: performance.now(), type, detail })

export function App() {
  const [initial] = useState(() => createMaster(ROW_COUNT))
  const [server] = useState(() => createFakeServer(initial))
  const [preImported] = useState(() => (INITIAL_IMPORTED ? parseImportCsv(buildImportCsv(initial)) : null))
  const [rows, setRows] = useState<Product[]>(preImported?.rows ?? initial)
  const [baseline, setBaseline] = useState<Product[]>(initial)
  const [corrections, setCorrections] = useState<Correction[]>(preImported?.corrections ?? [])
  const [review, setReview] = useState<string[]>(() => (preImported ? findReview(initial, preImported.rows) : []))
  const [decoMode, setDecoMode] = useState<DecoMode>(INITIAL_DECO)
  const [showRemoved, setShowRemoved] = useState(true)
  const [changedOnly, setChangedOnly] = useState(false)
  const [showOriginal, setShowOriginal] = useState(false)
  const [summary, setSummary] = useState<GridChangesSummary>({ rowCount: 0, cellCount: 0 })
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)
  const gridRef = useRef<SpreadsheetGridHandle<Product>>(null)
  const rowsHolder = useRef(rows)
  const baselineHolder = useRef(baseline)
  const correctionsHolder = useRef(corrections)

  useEffect(() => {
    rowsHolder.current = rows
    baselineHolder.current = baseline
    correctionsHolder.current = corrections
  })

  useEffect(() => {
    window.__app = {
      grid: () => gridRef.current,
      rows: () => rowsHolder.current,
      baseline: () => baselineHolder.current,
      server,
      corrections: () => correctionsHolder.current,
      events,
      importAt: 0,
    }
  }, [server])

  const applyImport = (text: string) => {
    const started = performance.now()
    const parsed = parseImportCsv(text)
    record('parsed', { ms: performance.now() - started, rows: parsed.rows.length, corrections: parsed.corrections.length })
    if (window.__app) window.__app.importAt = performance.now()
    // 取り込む前の行を比べる相手にして、取り込んだ行を今の行にする
    setBaseline(rows)
    setRows(parsed.rows)
    setCorrections(parsed.corrections)
    setReview(findReview(rows, parsed.rows))
    setMessage(`取り込みました: ${parsed.rows.length.toLocaleString()} 行(自動補正 ${parsed.corrections.length} か所)`)
  }

  const importSample = () => applyImport(buildImportCsv(rows))

  const importFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    applyImport(await file.text())
    event.target.value = ''
  }

  const save = async () => {
    const grid = gridRef.current
    if (!grid) return
    const changes = grid.getChanges()
    const payload = {
      insert: changes.added?.map(({ row }) => row) ?? [],
      update: changes.rows.map(({ row }) => row),
      delete: changes.removed?.map(({ rowKey }) => String(rowKey)) ?? [],
    }
    if (payload.insert.length + payload.update.length + payload.delete.length === 0) {
      setMessage('保存する変更はありません')
      return
    }
    setSaving(true)
    setMessage(`保存しています…(追加 ${payload.insert.length}・更新 ${payload.update.length}・削除 ${payload.delete.length})`)
    try {
      await server.save(payload)
      setBaseline(rows) // 保存した行を新しい比べる相手に
      setCorrections([])
      setReview([])
      setMessage('保存しました')
    } catch (error) {
      setMessage(`保存できませんでした: ${(error as Error).message}`)
    } finally {
      setSaving(false)
    }
  }

  const revertSelected = () => {
    const grid = gridRef.current
    if (!grid) return
    const keys = grid.getSelectedRows().map(rowKeyGetter)
    grid.revertChanges(keys)
  }

  const newBlock = corrections.length ? NEW_BLOCK : []
  const decorations = toDecorations(corrections, decoMode, review, newBlock)

  return (
    <div className="flex h-full flex-col gap-2 bg-slate-50 p-3 text-slate-900">
      <header className="flex flex-wrap items-center gap-2">
        <h1 className="mr-4 text-lg font-bold">商品マスタの取り込み</h1>
        <button type="button" className="rounded bg-blue-600 px-3 py-1.5 text-sm text-white hover:bg-blue-700" onClick={importSample} data-testid="import-sample">
          サンプルの取り込みファイルで取り込む
        </button>
        <label className="cursor-pointer rounded border border-slate-300 bg-white px-3 py-1.5 text-sm hover:bg-slate-100">
          取り込みファイルを選ぶ
          <input type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => void importFile(e)} data-testid="import-file" />
        </label>
        <button type="button" className="rounded border border-slate-300 bg-white px-3 py-1.5 text-sm hover:bg-slate-100" onClick={() => gridRef.current?.goToPrevChange()}>
          ▲ 前の変更
        </button>
        <button type="button" className="rounded border border-slate-300 bg-white px-3 py-1.5 text-sm hover:bg-slate-100" onClick={() => gridRef.current?.goToNextChange()}>
          ▼ 次の変更
        </button>
        <button type="button" className="rounded border border-slate-300 bg-white px-3 py-1.5 text-sm hover:bg-slate-100" onClick={revertSelected}>
          選んだ行を取り込み前に戻す
        </button>
        <button type="button" className="rounded border border-slate-300 bg-white px-3 py-1.5 text-sm hover:bg-slate-100" onClick={() => gridRef.current?.revertChanges()}>
          すべて取り込み前に戻す
        </button>
        <button type="button" className="rounded border border-slate-300 bg-white px-3 py-1.5 text-sm hover:bg-slate-100" onClick={() => gridRef.current?.downloadCsv('products.csv')}>
          CSV に書き出す
        </button>
        <button
          type="button"
          disabled={saving}
          className="rounded bg-emerald-600 px-3 py-1.5 text-sm text-white hover:bg-emerald-700 disabled:opacity-50"
          onClick={() => void save()}
          data-testid="save"
        >
          {saving ? '保存中…' : '保存'}
        </button>
      </header>
      <div className="flex flex-wrap items-center gap-4 text-sm">
        <label className="flex items-center gap-1">
          <input type="checkbox" checked={showRemoved} onChange={(e) => setShowRemoved(e.target.checked)} data-testid="opt-removed" />
          削除した行を出す
        </label>
        <label className="flex items-center gap-1">
          <input type="checkbox" checked={changedOnly} onChange={(e) => setChangedOnly(e.target.checked)} data-testid="opt-changed-only" />
          変更のある行だけ
        </label>
        <label className="flex items-center gap-1">
          <input type="checkbox" checked={showOriginal} onChange={(e) => setShowOriginal(e.target.checked)} data-testid="opt-original" />
          前の値も出す
        </label>
        <label className="flex items-center gap-1">
          自動補正の印
          <select className="rounded border border-slate-300 bg-white px-1 py-0.5" value={decoMode} onChange={(e) => setDecoMode(e.target.value as DecoMode)} data-testid="deco-mode">
            <option value="none">出さない</option>
            <option value="200">最初の 200 か所</option>
            <option value="all">すべて</option>
            <option value="grouped">すべて(列ごとにまとめる)</option>
          </select>
        </label>
        <span className="text-slate-600" data-testid="summary">
          未保存: 変更 {summary.cellCount} セル({summary.rowCount} 行)・追加 {summary.addedCount ?? 0}・削除 {summary.removedCount ?? 0}
        </span>
        <span className="text-slate-600" data-testid="message">
          {message}
        </span>
      </div>
      <div className="min-h-0 flex-1">
        <SpreadsheetGrid
          ref={gridRef}
          rows={rows}
          onRowsChange={(next) => {
            if (params.has('logInRowsChange')) {
              const c = gridRef.current?.getChanges()
              record('inRowsChange', { cells: c?.cellCount, rows: c?.rowCount, added: c?.addedCount, removed: c?.removedCount })
            }
            setRows(next)
          }}
          rowKeyGetter={rowKeyGetter}
          columns={columns}
          height="100%"
          trackChanges={TRACK === 'off' ? false : TRACK === 'true' ? true : { baseline, showRemoved, changedOnly, showOriginal }}
          onChangesChange={(next) => {
            record('changes', next)
            setSummary(next)
          }}
          rangeDecorations={decorations}
          fillHandle
          find
          activeCellFollows={params.get('follow') === 'row' ? 'row' : 'position'}
          enableContextMenu
          getContextMenuItems={(params) => [
            ...(params.revertItems ?? []),
            ...(params.revertItems?.length ? [{ kind: 'separator' as const, id: 'sep-revert' }] : []),
            { id: 'next-change', label: '次の変更へ', onSelect: () => gridRef.current?.goToNextChange() },
          ]}
        />
      </div>
    </div>
  )
}
