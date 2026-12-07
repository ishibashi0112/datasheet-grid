import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  SpreadsheetGrid,
  numberFormatter,
  type GridColumn,
  type GridFilterState,
  type GridState,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid'
import { ACCOUNTS, DEPTS, shapeRows, type Structure, type Txn } from './data'
import { fetchLedger, saveRows } from './fakeServer'

const yen = numberFormatter({ maximumFractionDigits: 0 })
const STATUS_OPTIONS = [
  { value: 'draft', label: '未承認' },
  { value: 'approved', label: '承認済' },
  { value: 'returned', label: '差戻し' },
] as const

const rowKeyGetter = (row: Txn) => row.id
const VIEW_KEY = 'hf3-ledger-view'

type Log = { at: number; filters: GridFilterState }

declare global {
  interface Window {
    __app?: {
      grid: () => SpreadsheetGridHandle<Txn> | null
      filterLog: Log[]
      renders: number
    }
  }
}

const filterLog: Log[] = []

export default function App() {
  const params = new URLSearchParams(location.search)
  const count = Number(params.get('rows') ?? 200000)
  const gridRef = useRef<SpreadsheetGridHandle<Txn>>(null)
  const [rows, setRows] = useState<Txn[]>([])
  const [loading, setLoading] = useState(true)
  const [structure, setStructure] = useState<Structure>((params.get('structure') as Structure) ?? 'flat')
  const [pagination, setPagination] = useState(params.has('pagination'))
  const [grouping, setGrouping] = useState(params.has('group'))
  const [pinned, setPinned] = useState(params.has('pinned'))
  const [autoHeight, setAutoHeight] = useState(params.has('autoHeight'))
  const [dark, setDark] = useState(params.has('dark'))
  const [operators, setOperators] = useState(params.has('operators'))
  const noHf = params.has('nohf')
  const [unsaved, setUnsaved] = useState(0)
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [filterCount, setFilterCount] = useState(0)
  const [lastFilters, setLastFilters] = useState<GridFilterState | null>(null)
  const [shown, setShown] = useState<{ shown: number; total: number } | null>(null)

  useEffect(() => {
    let alive = true
    void fetchLedger(count).then((data) => {
      if (!alive) return
      setRows(shapeRows(data, structure))
      setLoading(false)
    })
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count])

  useEffect(() => {
    window.__app = { grid: () => gridRef.current, filterLog, renders: 0 }
  }, [])
  useEffect(() => {
    ;(window as unknown as { __rows: Txn[] }).__rows = rows
  }, [rows])

  const changeStructure = (next: Structure) => {
    setStructure(next)
    setRows((prev) => shapeRows(prev, next))
  }

  const columns = useMemo<GridColumn<Txn>[]>(
    () => [
      { key: 'id', title: '明細番号', width: 110, pinned: 'left', editable: false, filterType: 'text' },
      { key: 'date', title: '日付', width: 120, filterType: 'dateSet', editor: { type: 'date' } },
      { key: 'dept', title: '部門', width: 100, filterType: 'set', rowGroup: grouping, filterOptions: DEPTS.map((d) => ({ value: d, label: d })) },
      { key: 'account', title: '勘定科目', width: 130, filterType: 'textSet', filterOptions: ACCOUNTS.map((a) => ({ value: a, label: a })) },
      {
        key: 'memo',
        title: '摘要',
        width: autoHeight ? 150 : 240,
        filterType: 'text',
        autoHeight,
        ...(autoHeight ? { editor: { type: 'text' as const, multiline: true } } : {}),
      },
      {
        key: 'amount',
        title: '金額',
        width: 130,
        align: 'right',
        filterType: 'number',
        editor: { type: 'number' },
        valueFormatter: yen,
        aggFunc: 'sum',
      },
      { key: 'owner', title: '担当', width: 120, filterType: 'text', aggFunc: 'count' },
      {
        key: 'status',
        title: '状態',
        width: 100,
        pinned: 'right',
        filterType: 'select',
        editor: { type: 'select', options: STATUS_OPTIONS },
        valueFormatter: ({ value }) => STATUS_OPTIONS.find((o) => o.value === value)?.label ?? '',
      },
    ],
    [grouping, autoHeight],
  )

  const pinnedTop = useMemo<Txn[]>(
    () => [{ id: 'budget', date: '', dept: '', account: '', memo: '月予算(目安)', amount: 50_000_000, owner: '', status: '' }],
    [],
  )
  const pinnedBottom = useMemo<Txn[]>(
    () => [{ id: 'prev', date: '', dept: '', account: '', memo: '前年同月', amount: 48_300_000, owner: '', status: '' }],
    [],
  )

  const onFiltersChange = useCallback((filters: GridFilterState) => {
    filterLog.push({ at: performance.now(), filters })
    setFilterCount((n) => n + 1)
    setLastFilters(filters)
  }, [])

  useEffect(() => {
    const id = window.setInterval(() => {
      const c = gridRef.current?.getRowCounts()
      if (c) setShown((prev) => (prev && prev.shown === c.shown && prev.total === c.total ? prev : { shown: c.shown, total: c.total }))
    }, 500)
    return () => window.clearInterval(id)
  }, [])

  const save = async () => {
    const grid = gridRef.current
    if (!grid) return
    const changes = grid.getChanges()
    if (changes.rowCount === 0) return
    setSaving(true)
    try {
      await saveRows(changes.rows.map((c) => c.row))
      grid.markChangesSaved(changes)
      setToast(`${changes.rowCount} 行を保存しました`)
    } catch (e) {
      setToast(`保存に失敗しました: ${(e as Error).message}`)
    } finally {
      setSaving(false)
    }
  }

  const saveView = () => {
    const state = gridRef.current?.getState()
    if (!state) return
    localStorage.setItem(VIEW_KEY, JSON.stringify(state))
    setToast('表示を保存しました')
  }
  const loadView = () => {
    const raw = localStorage.getItem(VIEW_KEY)
    if (!raw) return setToast('保存した表示はありません')
    const state = JSON.parse(raw) as GridState
    gridRef.current?.applyState(state)
    setToast('表示を呼び出しました')
  }

  useEffect(() => {
    if (!toast) return
    const id = window.setTimeout(() => setToast(null), 3000)
    return () => window.clearTimeout(id)
  }, [toast])

  return (
    <div className={`min-h-screen p-4 ${dark ? 'dark bg-zinc-900 text-zinc-100' : 'bg-zinc-50 text-zinc-900'}`}>
      <header className="mb-3 flex flex-wrap items-center gap-3">
        <h1 className="text-lg font-bold">取引明細</h1>
        <label className="flex items-center gap-1 text-sm">
          構造
          <select
            className="rounded border border-zinc-300 px-1 py-0.5 text-sm dark:bg-zinc-800"
            value={structure}
            onChange={(e) => changeStructure(e.target.value as Structure)}
          >
            <option value="flat">明細</option>
            <option value="label">月の見出し(ラベル行)</option>
            <option value="tree">伝票ごと(ツリー)</option>
          </select>
        </label>
        {(
          [
            ['ページ送り', pagination, setPagination],
            ['部門でグループ', grouping, setGrouping],
            ['固定行と合計行', pinned, setPinned],
            ['摘要を折り返す', autoHeight, setAutoHeight],
            ['条件のボタン', operators, setOperators],
            ['ダーク', dark, setDark],
          ] as const
        ).map(([label, value, set]) => (
          <label key={label} className="flex items-center gap-1 text-sm">
            <input type="checkbox" checked={value} onChange={(e) => set(e.target.checked)} />
            {label}
          </label>
        ))}
      </header>
      <div className="mb-2 flex flex-wrap items-center gap-2 text-sm">
        <input data-testid="outside-input" className="rounded border border-zinc-300 px-2 py-1 dark:bg-zinc-800" placeholder="仕訳メモ(グリッドの外)" />
        <button type="button" className="rounded bg-blue-600 px-3 py-1 text-white disabled:opacity-50" disabled={unsaved === 0 || saving} onClick={() => void save()}>
          {saving ? '保存中…' : `保存(${unsaved} 行)`}
        </button>
        <button type="button" className="rounded border border-zinc-400 px-3 py-1" onClick={saveView}>
          表示を保存
        </button>
        <button type="button" className="rounded border border-zinc-400 px-3 py-1" onClick={loadView}>
          表示を呼び出す
        </button>
        <span data-testid="shown" className="ml-auto tabular-nums">
          表示 {shown?.shown ?? '-'} / {shown?.total ?? '-'} 行 ・ 絞り込みの通知 {filterCount} 回
        </span>
      </div>
      <div>
        <SpreadsheetGrid
          ref={gridRef}
          rows={rows}
          onRowsChange={setRows}
          columns={columns}
          rowKeyGetter={rowKeyGetter}
          height={560}
          loading={loading}
          theme={dark ? 'dark' : 'light'}
          headerFilters={noHf ? undefined : operators ? { operators: true } : true}
          filterConditions={noHf ? undefined : 2}
          onFiltersChange={onFiltersChange}
          trackChanges
          onChangesChange={({ rowCount }) => setUnsaved(rowCount)}
          find
          pagination={pagination ? { pageSize: 100 } : undefined}
          labelRow={
            structure === 'label'
              ? { isLabelRow: (row) => row.kind === 'label', getLabel: (row) => row.memo, sticky: true }
              : undefined
          }
          treeData={structure === 'tree' ? { getParentKey: (row) => row.parentId ?? null, column: 'memo', defaultOpenDepth: 'all' } : undefined}
          pinnedTopRows={pinned ? pinnedTop : undefined}
          pinnedBottomRows={pinned ? pinnedBottom : undefined}
          totalRow={pinned}
          autoHeight={autoHeight}
        />
      </div>
      <details className="mt-2 text-xs" open>
        <summary>onFiltersChange の最後の記述子</summary>
        <pre data-testid="last-filters" className="max-h-40 overflow-auto whitespace-pre-wrap">
          {lastFilters ? JSON.stringify(lastFilters, null, 1) : '(まだ無い)'}
        </pre>
      </details>
      {toast && (
        <div role="status" className="fixed bottom-4 right-4 rounded bg-zinc-800 px-4 py-2 text-sm text-white shadow">
          {toast}
        </div>
      )}
    </div>
  )
}
