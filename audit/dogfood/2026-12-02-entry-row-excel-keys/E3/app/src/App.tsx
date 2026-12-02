// 棚卸し: 在庫 100,000 行 × 15 列。
//   入力行(newRow)で見つかった品目を足し、実棚数を打ち、保存で擬似サーバーへ挿入・更新・削除をまとめて送る。
//   比べるための設定は URL のクエリ: ?rows=100000&newRow=0&track=0|true|rows&excel=0
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  SpreadsheetGrid,
  numberFormatter,
  type GridChanges,
  type GridChangesSummary,
  type GridColumn,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid'
import { CATEGORIES, STAFF, STATUSES, UNITS, WAREHOUSES, createEmptyItem, createItems, type Item } from './data'
import { FakeServer } from './fakeServer'

const params = new URLSearchParams(location.search)
const ROW_COUNT = Number(params.get('rows') ?? 100_000)
const USE_NEW_ROW = params.get('newRow') !== '0'
const TRACK = params.get('track') ?? 'rows' // 'rows' | 'true' | '0'
const USE_EXCEL = params.get('excel') !== '0'
const USE_TOTAL = params.get('total') !== '0'
// 保存の応答の取り込み方: merge = 今の行に返った行を重ねて asSaved / fetch = サーバーの全件を asSaved / none = 取り込まない
const SAVE_APPLY = params.get('saveApply') ?? 'merge' // ドキュメントの書き方(返った行を今の行に重ねて asSaved)

const toOptions = (values: readonly string[]) => values.map((value) => ({ value, label: value }))
const yen = numberFormatter({ maximumFractionDigits: 0 })
const qty = numberFormatter()

const isNewItem = (row: Item) => row.id.startsWith('new-')

// 大きな表なので rowKeyGetter はコンポーネントの外で定義する(ドキュメントの注意どおり)
const rowKeyGetter = (row: Item) => row.id

const columns: GridColumn<Item>[] = [
  {
    key: 'code',
    title: '品番',
    width: 120,
    pinned: 'left',
    editable: true,
    filterType: 'text',
    validate: ({ value }) => (String(value ?? '').trim() === '' ? '品番を入力してください' : true),
  },
  { key: 'name', title: '品名', width: 200, editable: true, filterType: 'text' },
  { key: 'category', title: 'カテゴリ', width: 100, editable: true, editor: { type: 'select', options: toOptions(CATEGORIES) }, filterType: 'set' },
  { key: 'warehouse', title: '倉庫', width: 100, editable: true, editor: { type: 'select', options: toOptions(WAREHOUSES) }, filterType: 'set' },
  { key: 'location', title: '棚番', width: 90, editable: true, filterType: 'text' },
  { key: 'unit', title: '単位', width: 70, editable: true, editor: { type: 'select', options: toOptions(UNITS) }, filterType: 'set' },
  {
    key: 'bookQty',
    title: '帳簿数',
    width: 90,
    align: 'right',
    editable: true, // 既存の品目は canEditCell で読み取り専用
    editor: { type: 'number', min: 0, integer: true },
    valueFormatter: qty,
    filterType: 'number',
    aggFunc: 'sum',
  },
  {
    key: 'countQty',
    title: '実棚数',
    width: 90,
    align: 'right',
    editable: true,
    editor: { type: 'number', min: 0, integer: true },
    valueFormatter: qty,
    filterType: 'number',
    aggFunc: 'sum',
  },
  {
    key: 'diff',
    title: '差異',
    width: 80,
    align: 'right',
    getValue: (row) => (row.countQty == null || row.bookQty == null ? null : row.countQty - row.bookQty),
    valueFormatter: qty,
    filterType: 'number',
  },
  { key: 'price', title: '単価', width: 100, align: 'right', editable: true, editor: { type: 'number', min: 0 }, valueFormatter: yen, filterType: 'number' },
  {
    key: 'amount',
    title: '評価額',
    width: 120,
    align: 'right',
    getValue: (row) => (row.countQty == null || row.price == null ? null : row.countQty * row.price),
    valueFormatter: yen,
    aggFunc: 'sum',
  },
  { key: 'countedAt', title: '棚卸日', width: 120, editable: true, editor: { type: 'date' }, filterType: 'dateSet' },
  { key: 'staff', title: '担当者', width: 110, editable: true, editor: { type: 'select', options: toOptions(STAFF) }, filterType: 'set' },
  { key: 'status', title: '状態', width: 100, editable: true, editor: { type: 'select', options: toOptions(STATUSES) }, filterType: 'set' },
  { key: 'note', title: '備考', width: 200, editable: true, filterType: 'text' },
]

// 品番と帳簿数は、新しく見つけた品目(入力行で足した行)だけ直せる
const canEditCell = (_rowIndex: number, _colIndex: number, row: Item, column: GridColumn<Item>) => {
  if (column.key === 'code' || column.key === 'bookQty') return isNewItem(row)
  return true
}

// createRow を呼んだ回数を数える(開いて閉じただけで呼ばれないかを見る)
const createRowCounted = () => {
  if (window.__e3) window.__e3.createRowCount += 1
  return createEmptyItem()
}

type Probe = {
  createRowCount: number
  grid: () => SpreadsheetGridHandle<Item> | null
  server: FakeServer
  rows: () => Item[]
  rowsChangeCount: number
  lastRowsChangeAt: number
  lastKeyAt: number
  frameTimings: { kind: string; rowsChangeToFrame: number; keyToFrame: number; rowsLength: number }[]
  saveLog: string[]
  config: Record<string, unknown>
}

declare global {
  interface Window {
    __e3: Probe
  }
}

const initialRows = createItems(ROW_COUNT)
const server = new FakeServer(initialRows)

export function App() {
  const [rows, setRows] = useState<Item[]>(initialRows)
  const gridRef = useRef<SpreadsheetGridHandle<Item>>(null)
  const [summary, setSummary] = useState<GridChangesSummary>({ rowCount: 0, cellCount: 0 })
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [dark, setDark] = useState(false)
  const [failSave, setFailSave] = useState(false)
  const rowsRef = useRef(rows)

  useEffect(() => {
    rowsRef.current = rows
  }, [rows])

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
  }, [dark])

  useEffect(() => {
    server.failNext = failSave
  }, [failSave])

  // 計測用(Playwright から読む)
  useEffect(() => {
    requestAnimationFrame(() => {
      const channel = new MessageChannel()
      channel.port1.onmessage = () => performance.mark('e3-first-frame')
      channel.port2.postMessage(null)
    })
    window.__e3 = {
      createRowCount: 0,
      grid: () => gridRef.current,
      server,
      rows: () => rowsRef.current,
      rowsChangeCount: 0,
      lastRowsChangeAt: 0,
      lastKeyAt: 0,
      frameTimings: [],
      saveLog: [],
      config: { ROW_COUNT, USE_NEW_ROW, TRACK, USE_EXCEL, USE_TOTAL, SAVE_APPLY },
    }
  }, [])

  const handleRowsChange = useCallback((next: Item[]) => {
    const probe = window.__e3
    if (probe) {
      probe.rowsChangeCount += 1
      probe.lastRowsChangeAt = performance.now()
    }
    setRows(next)
  }, [])

  // onRowsChange から次の描画のフレームまで
  useEffect(() => {
    const probe = window.__e3
    if (!probe || probe.lastRowsChangeAt === 0) return
    const started = probe.lastRowsChangeAt
    const length = rows.length
    requestAnimationFrame(() => {
      const channel = new MessageChannel()
      channel.port1.onmessage = () => {
        const now = performance.now()
        probe.frameTimings.push({ kind: 'rows', rowsChangeToFrame: now - started, keyToFrame: probe.lastKeyAt ? now - probe.lastKeyAt : -1, rowsLength: length })
      }
      channel.port2.postMessage(null)
    })
  }, [rows])

  const trackChanges = TRACK === 'rows' ? { rows: true } : TRACK === 'true'

  const save = async () => {
    const grid = gridRef.current
    if (!grid || saving) return
    const changes: GridChanges<Item> = grid.getChanges()
    const changed = new Set(changes.rows.flatMap((change) => change.columnKeys.map((key) => `${String(change.rowKey)}:${key}`)))
    const addedKeys = new Set((changes.added ?? []).map((added) => String(added.rowKey)))
    const invalid = grid
      .getInvalidCells()
      .filter((cell) => changed.has(`${String(cell.rowKey)}:${cell.columnKey}`) || addedKeys.has(String(cell.rowKey)))
    if (invalid.length > 0) {
      setMessage(`入力に誤りがあります(${invalid.length} セル)。直してから保存してください。`)
      return
    }
    if (changes.rowCount === 0 && !changes.addedCount && !changes.removedCount) {
      setMessage('保存する変更はありません')
      return
    }
    setSaving(true)
    setMessage('保存中…')
    try {
      const result = await server.save({
        insert: changes.added?.map(({ row }) => row) ?? [],
        update: changes.rows.map(({ rowKey, row, columnKeys }) => ({ id: String(rowKey), columnKeys, row })),
        delete: changes.removed?.map(({ rowKey }) => String(rowKey)) ?? [],
      })
      window.__e3?.saveLog.push(`ok insert=${changes.addedCount ?? 0} update=${changes.rowCount} delete=${changes.removedCount ?? 0}`)
      // 送った内容だけを保存済みにしてから、サーバーが直した値を取り込む
      grid.markChangesSaved(changes)
      const returned = new Map(result.saved.map((row) => [row.id, row]))
      if (SAVE_APPLY === 'merge' && returned.size > 0) {
        grid.applyRows((prev) => prev.map((row) => returned.get(row.id) ?? row), { asSaved: true })
      } else if (SAVE_APPLY === 'mergeCopy' && returned.size > 0) {
        grid.applyRows((prev) => prev.map((row) => returned.get(row.id) ?? { ...row }), { asSaved: true })
      } else if (SAVE_APPLY === 'mergeExternal' && returned.size > 0) {
        grid.applyRows((prev) => prev.map((row) => returned.get(row.id) ?? row), { undoable: false })
      } else if (SAVE_APPLY === 'fetch') {
        grid.applyRows(await server.fetchAll(), { asSaved: true })
      }
      setMessage(`保存しました(追加 ${changes.addedCount ?? 0} 行・更新 ${changes.rowCount} 行・削除 ${changes.removedCount ?? 0} 行)`)
    } catch (error) {
      window.__e3?.saveLog.push(`ng ${(error as Error).message}`)
      setMessage(`保存に失敗しました: ${(error as Error).message}`)
    } finally {
      setSaving(false)
      setFailSave(false)
    }
  }

  const deleteSelected = () => {
    const grid = gridRef.current
    if (!grid) return
    const keys = new Set(grid.getSelectedRowKeys())
    if (keys.size === 0) {
      setMessage('消す行を行番号のチェックで選んでください')
      return
    }
    grid.applyRows(rows.filter((row) => !keys.has(row.id)))
    grid.clearRowSelection()
    setMessage(`${keys.size.toLocaleString()} 行を消しました(保存するまでサーバーには残ります)`)
  }

  const reload = async () => {
    setMessage('サーバーから読み込み中…')
    const fresh = await server.fetchAll()
    gridRef.current?.applyRows(fresh, { asSaved: true })
    setMessage(`サーバーから ${fresh.length.toLocaleString()} 行を読み込みました`)
  }

  const unsavedLabel = useMemo(() => {
    const parts = [`更新 ${summary.rowCount} 行`]
    if (summary.addedCount) parts.push(`追加 ${summary.addedCount} 行`)
    if (summary.removedCount) parts.push(`削除 ${summary.removedCount} 行`)
    return parts.join(' / ')
  }, [summary])
  const hasUnsaved = summary.rowCount + (summary.addedCount ?? 0) + (summary.removedCount ?? 0) > 0

  return (
    <div className="flex h-full flex-col gap-2 bg-white p-3 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="flex flex-wrap items-center gap-2">
        <h1 className="mr-4 text-lg font-bold">棚卸し(在庫 {rows.length.toLocaleString()} 行)</h1>
        <button
          type="button"
          className="rounded bg-blue-600 px-3 py-1 text-sm text-white disabled:opacity-40"
          disabled={!hasUnsaved || saving}
          onClick={() => void save()}
        >
          保存
        </button>
        <button
          type="button"
          className="rounded border border-slate-300 px-3 py-1 text-sm dark:border-slate-600"
          onClick={() => gridRef.current?.focusNewRow()}
        >
          行を追加
        </button>
        <button type="button" className="rounded border border-slate-300 px-3 py-1 text-sm dark:border-slate-600" onClick={deleteSelected}>
          選んだ行を消す
        </button>
        <button
          type="button"
          className="rounded border border-slate-300 px-3 py-1 text-sm dark:border-slate-600"
          disabled={!hasUnsaved}
          onClick={() => gridRef.current?.revertChanges()}
        >
          すべて取り消す
        </button>
        <button type="button" className="rounded border border-slate-300 px-3 py-1 text-sm dark:border-slate-600" onClick={() => void reload()}>
          サーバーから再読込
        </button>
        <label className="ml-2 flex items-center gap-1 text-sm">
          <input type="checkbox" checked={failSave} onChange={(event) => setFailSave(event.target.checked)} />
          次の保存を失敗させる
        </label>
        <label className="flex items-center gap-1 text-sm">
          <input type="checkbox" checked={dark} onChange={(event) => setDark(event.target.checked)} />
          ダーク
        </label>
        <span className="ml-auto text-sm text-slate-600 dark:text-slate-300" data-testid="unsaved">
          未保存: {unsavedLabel}
        </span>
      </header>
      <p className="text-sm text-slate-600 dark:text-slate-300" data-testid="message" role="status">
        {message || '実棚数を打って保存。見つかった品目は表の最後の行(＊)に打つと足せます。'}
      </p>
      <div className="min-h-0 flex-1">
        <SpreadsheetGrid
          ref={gridRef}
          ariaLabel="棚卸しの在庫"
          rows={rows}
          onRowsChange={handleRowsChange}
          columns={columns}
          rowKeyGetter={rowKeyGetter}
          createRow={createRowCounted}
          canEditCell={canEditCell}
          height="100%"
          theme="class"
          newRow={USE_NEW_ROW ? { placeholder: '見つかった品目の品番を入力' } : undefined}
          trackChanges={trackChanges}
          onChangesChange={setSummary}
          excelShortcuts={USE_EXCEL ? true : undefined}
          enableRowSelection
          showFilterChipBar
          totalRow={USE_TOTAL}
        />
      </div>
    </div>
  )
}
