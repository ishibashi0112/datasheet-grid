// 商品マスタ(100,000 行 × 14 列)。探して直して保存する・表の一部を Excel やメールへ写す。
import { useCallback, useMemo, useRef, useState } from 'react'
import {
  SpreadsheetGrid,
  numberFormatter,
  type GridColumn,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid'
import { CATEGORY_OPTIONS, STATUSES, UNITS, createProducts, type Product } from './data'
import { saveProducts, seedServer } from './fakeServer'

const ROW_COUNT = Number(new URLSearchParams(location.search).get('rows') ?? 100_000)

// 10 万行なので rowKeyGetter はコンポーネントの外で定義する(ガイド「大きなデータ」)
const rowKeyGetter = (row: Product) => row.id

const categoryLabel = new Map<string, string>(CATEGORY_OPTIONS.map((o) => [o.value, o.label]))

const columns: GridColumn<Product>[] = [
  { key: 'code', title: '品番', width: 110, pinned: 'left', readOnly: true, filterType: 'text' },
  { key: 'name', title: '品名', width: 200, editable: true, filterType: 'textSet' },
  {
    key: 'category',
    title: '分類',
    width: 100,
    editable: true,
    editor: { type: 'select', options: CATEGORY_OPTIONS, clipboard: 'label' },
    // 値はコード、画面は名前(ガイド「値と表示名が別の列」)
    valueFormatter: ({ value }) => categoryLabel.get(String(value)) ?? String(value ?? ''),
    filterType: 'set',
    filterOptions: CATEGORY_OPTIONS,
  },
  { key: 'maker', title: 'メーカー', width: 170, editable: true, filterType: 'textSet' },
  { key: 'spec', title: '規格', width: 100, editable: true, filterType: 'text' },
  { key: 'color', title: '色', width: 90, editable: true, filterType: 'set' },
  {
    key: 'unit',
    title: '単位',
    width: 80,
    editable: true,
    editor: { type: 'select', options: UNITS.map((value) => ({ value, label: value })) },
    filterType: 'set',
  },
  {
    key: 'price',
    title: '単価',
    width: 100,
    align: 'right',
    editable: true,
    editor: { type: 'number', min: 0 },
    valueFormatter: numberFormatter({ maximumFractionDigits: 0 }),
    filterType: 'number',
  },
  {
    key: 'stock',
    title: '在庫',
    width: 90,
    align: 'right',
    editable: true,
    editor: { type: 'number', min: 0, integer: true },
    filterType: 'number',
    conditionalFormat: { colorScale: { min: 0, max: 1000 } },
  },
  { key: 'jan', title: 'JAN', width: 140, editable: true, selectionAggregate: false, filterType: 'text' },
  { key: 'origin', title: '産地', width: 90, editable: true, filterType: 'set' },
  {
    key: 'status',
    title: '状態',
    width: 100,
    editable: true,
    editor: { type: 'select', options: STATUSES.map((value) => ({ value, label: value })) },
    filterType: 'set',
    conditionalFormat: { chips: { 販売中: 'good', 取扱停止: 'critical', 新規: 'info' } },
  },
  { key: 'updatedAt', title: '更新日', width: 120, editable: true, editor: { type: 'date' }, filterType: 'dateSet' },
  { key: 'description', title: '説明', width: 320, editable: true, filterType: 'text' },
]

type Message = { kind: 'info' | 'error'; text: string } | null

declare global {
  interface Window {
    __rc3?: {
      handle: () => SpreadsheetGridHandle<Product> | null
      rows: () => readonly Product[]
      initial: readonly Product[]
      rowsChangeLog: { at: number; size: number; changed: number }[]
    }
  }
}

export function App() {
  const [rows, setRows] = useState<Product[]>(() => {
    const initial = createProducts(ROW_COUNT)
    seedServer(initial)
    return initial
  })
  const gridRef = useRef<SpreadsheetGridHandle<Product>>(null)
  const [unsaved, setUnsaved] = useState({ rowCount: 0, cellCount: 0 })
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<Message>(null)
  const [dark, setDark] = useState(false)
  const [findLabel, setFindLabel] = useState('')

  // テスト用に中身を覗けるようにしておく(本物のアプリなら置かない)
  const rowsHolder = useMemo(() => ({ current: rows }), [rows])
  if (!window.__rc3) {
    window.__rc3 = { handle: () => null, rows: () => [], initial: rows, rowsChangeLog: [] }
  }
  window.__rc3.handle = () => gridRef.current
  window.__rc3.rows = () => rowsHolder.current

  const handleRowsChange = useCallback((next: Product[]) => {
    setRows((prev) => {
      let changed = 0
      const n = Math.min(prev.length, next.length)
      for (let i = 0; i < n; i += 1) if (prev[i] !== next[i]) changed += 1
      window.__rc3?.rowsChangeLog.push({ at: performance.now(), size: next.length, changed })
      return next
    })
  }, [])

  const save = async () => {
    const grid = gridRef.current
    if (!grid) return
    const changes = grid.getChanges()
    if (changes.rowCount === 0) return
    setSaving(true)
    setMessage({ kind: 'info', text: `${changes.rowCount} 行を保存しています…` })
    try {
      await saveProducts(changes.rows.map(({ rowKey, columnKeys, row }) => ({ id: Number(rowKey), columnKeys, row })))
      grid.markChangesSaved(changes)
      setMessage({ kind: 'info', text: `${changes.rowCount} 行・${changes.cellCount} セルを保存しました` })
    } catch (error) {
      setMessage({ kind: 'error', text: `保存に失敗しました: ${(error as Error).message}` })
    } finally {
      setSaving(false)
    }
  }

  // ガイド「ボタンから置換する」の書き方そのまま
  const fixMakerNames = async () => {
    gridRef.current?.openFind({ query: '(株)', replace: true })
    const started = performance.now()
    const { replaced, skipped } = (await gridRef.current?.replaceAll('株式会社')) ?? { replaced: 0, skipped: 0 }
    setMessage({
      kind: 'info',
      text: `${replaced} 件を置換、${skipped} 件は飛ばしました(${Math.round(performance.now() - started)}ms)`,
    })
  }

  return (
    <div className={`flex h-screen flex-col gap-2 p-3 ${dark ? 'dark bg-zinc-900 text-zinc-100' : 'bg-white text-zinc-900'}`}>
      <header className="flex flex-wrap items-center gap-2">
        <h1 className="mr-2 text-lg font-bold">商品マスタ</h1>
        <span className="text-sm text-zinc-500">{rows.length.toLocaleString()} 件</span>
        <button
          type="button"
          className="rounded border border-zinc-300 px-3 py-1 text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800"
          onClick={() => gridRef.current?.openFind()}
        >
          検索
        </button>
        <button
          type="button"
          data-testid="open-replace"
          className="rounded border border-zinc-300 px-3 py-1 text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800"
          onClick={() => gridRef.current?.openFind({ replace: true })}
        >
          置換
        </button>
        <button
          type="button"
          data-testid="fix-makers"
          className="rounded border border-zinc-300 px-3 py-1 text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800"
          onClick={() => void fixMakerNames()}
        >
          メーカー名の「(株)」を「株式会社」に直す
        </button>
        <button
          type="button"
          data-testid="save"
          className="rounded bg-blue-600 px-3 py-1 text-sm font-medium text-white disabled:opacity-40"
          disabled={saving || unsaved.rowCount === 0}
          onClick={() => void save()}
        >
          {saving ? '保存中…' : `保存(${unsaved.rowCount} 行)`}
        </button>
        <label className="flex items-center gap-1 text-sm">
          <input type="checkbox" checked={dark} onChange={(event) => setDark(event.target.checked)} />
          ダーク
        </label>
        <span className="text-xs text-zinc-500" data-testid="find-label">
          {findLabel}
        </span>
      </header>
      {message && (
        <p
          data-testid="message"
          className={`text-sm ${message.kind === 'error' ? 'text-red-600' : 'text-emerald-700 dark:text-emerald-400'}`}
        >
          {message.text}
        </p>
      )}
      <div className="min-h-0 flex-1">
        <SpreadsheetGrid
          ref={gridRef}
          rows={rows}
          onRowsChange={handleRowsChange}
          rowKeyGetter={rowKeyGetter}
          columns={columns}
          height="100%"
          theme={dark ? 'dark' : 'light'}
          fillHandle
          trackChanges
          onChangesChange={({ rowCount, cellCount }) => setUnsaved({ rowCount, cellCount })}
          find={{ replace: true }}
          onFindChange={({ query, matchCount, currentIndex, truncated, open }) =>
            setFindLabel(
              open && query ? `検索「${query}」 ${currentIndex === null ? 0 : currentIndex + 1} / ${matchCount}${truncated ? '+' : ''}` : '',
            )
          }
          copyFormat="rich"
          copyHeaders
        />
      </div>
    </div>
  )
}
