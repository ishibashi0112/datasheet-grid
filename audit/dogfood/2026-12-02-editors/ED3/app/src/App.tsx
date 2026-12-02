// 課題の一覧(50,000 行 × 12 列)。
//   ?mode=text で、新しいエディタを使わない同じ表(複数選択・日時・カレンダーを text の列に)を出す(速さの比べ用)。
//   ?rows=N で行数を変える。
import { useCallback, useMemo, useRef, useState } from 'react'
import {
  SpreadsheetGrid,
  type GridColumn,
  type GridChangesSummary,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid'
import { LABELS, MILESTONES, PRIORITIES, STAFF, STATUSES, createIssues, type Issue } from './data'
import { saveIssues, searchReviewers, type SavePayload } from './fakeServer'

const params = new URLSearchParams(location.search)
const MODE = params.get('mode') === 'text' ? 'text' : 'new'
const ROW_COUNT = Number(params.get('rows') ?? 50_000)
const LIMIT = params.get('limit') === 'reject' ? ('reject' as const) : params.get('limit') === 'mark' ? ('mark' as const) : undefined
const REV_EMPTY = params.get('revopts') === 'empty'
const CLIP = params.get('clip') === 'label' ? ('label' as const) : undefined

const labelOf = (options: { value: string; label: string }[]) => {
  const map = new Map(options.map((o) => [o.value, o.label]))
  return ({ value }: { value: unknown }) => (typeof value === 'string' ? (map.get(value) ?? value) : '')
}

const rowKeyGetter = (row: { id: number }) => row.id

// 新しいエディタの列
const newColumns: GridColumn<Issue>[] = [
  { key: 'code', title: '番号', width: 100, pinned: 'left', filterType: 'text' },
  { key: 'title', title: '題名', width: 260, editable: true, filterType: 'text' },
  {
    key: 'status',
    title: '状態',
    width: 100,
    editable: true,
    filterType: 'set',
    editor: { type: 'select', options: STATUSES, clipboard: 'label' },
    valueFormatter: labelOf(STATUSES),
  },
  {
    key: 'priority',
    title: '優先度',
    width: 100,
    editable: true,
    filterType: 'set',
    editor: { type: 'select', options: PRIORITIES },
    valueFormatter: labelOf(PRIORITIES),
  },
  {
    key: 'labels',
    title: 'ラベル',
    width: 220,
    editable: true,
    filterType: 'set',
    editor: { type: 'select', multiple: true, options: LABELS, clipboard: CLIP },
    ...(LIMIT
      ? {
          validationMode: LIMIT,
          validate: ({ value }: { value: unknown }) => (Array.isArray(value) && value.length > 3 ? 'ラベルは 3 つまでです' : true),
        }
      : {}),
  },
  {
    key: 'assignees',
    title: '担当',
    width: 200,
    editable: true,
    filterType: 'set',
    editor: { type: 'select', multiple: true, search: true, options: STAFF, clipboard: CLIP },
  },
  {
    key: 'reviewers',
    title: 'レビュアー',
    width: 180,
    editable: true,
    editor: {
      type: 'select',
      multiple: true,
      options: REV_EMPTY ? [] : STAFF, // 今の値の名前を引くため
      loadOptions: ({ query, signal }) => searchReviewers(query, signal),
    },
  },
  { key: 'due', title: '期限', width: 120, editable: true, filterType: 'dateSet', editor: { type: 'date', picker: 'calendar' } },
  {
    key: 'estimate',
    title: '見積(h)',
    width: 90,
    align: 'right',
    editable: true,
    filterType: 'number',
    editor: { type: 'number', min: 0, step: 0.5 },
  },
  {
    key: 'milestone',
    title: 'マイルストーン',
    width: 120,
    editable: true,
    filterType: 'set',
    editor: { type: 'select', options: MILESTONES.map((m) => ({ value: m, label: m })) },
  },
  {
    key: 'updatedAt',
    title: '更新日時',
    width: 160,
    editable: true,
    filterType: 'auto',
    editor: { type: 'datetime', timeInput: true, defaultTime: '09:00' },
  },
  { key: 'id', title: 'ID', width: 70, align: 'right', filterType: 'number' },
]

// 比べ用: 新しいエディタを使わない同じ表(値は文字)
type TextIssue = Omit<Issue, 'labels' | 'assignees' | 'reviewers'> & { labels: string; assignees: string; reviewers: string }
const labelName = new Map(LABELS.map((o) => [o.value, o.label]))
const staffName = new Map(STAFF.map((o) => [o.value, o.label]))
const textColumns: GridColumn<TextIssue>[] = newColumns.map((c) => {
  if (c.key === 'labels' || c.key === 'assignees' || c.key === 'reviewers') {
    return { key: c.key, title: c.title, width: c.width, editable: true, filterType: 'text' } as GridColumn<TextIssue>
  }
  if (c.key === 'due' || c.key === 'updatedAt') {
    return { key: c.key, title: c.title, width: c.width, editable: true, filterType: 'text' } as GridColumn<TextIssue>
  }
  return c as unknown as GridColumn<TextIssue>
})

function toTextRows(rows: Issue[]): TextIssue[] {
  return rows.map((r) => ({
    ...r,
    labels: r.labels.map((v) => labelName.get(v) ?? v).join('、'),
    assignees: r.assignees.map((v) => staffName.get(v) ?? v).join('、'),
    reviewers: r.reviewers.map((v) => staffName.get(v) ?? v).join('、'),
  }))
}

type AppDebug = {
  rows: () => unknown[]
  grid: () => SpreadsheetGridHandle<Issue> | null
  rowsChangeCount: number
  lastRowsChange: unknown[] | null
  saveResults: string[]
}
const debug: AppDebug = { rows: () => [], grid: () => null, rowsChangeCount: 0, lastRowsChange: null, saveResults: [] }
;(window as unknown as { __app: AppDebug }).__app = debug

export function App() {
  if (MODE === 'text') return <TextApp />
  return <IssuesApp />
}

function IssuesApp() {
  const [rows, setRows] = useState(() => { performance.mark('data-start'); const r = createIssues(ROW_COUNT); if (params.get('nulls')) for (let i = 1; i < r.length; i += 10) { (r[i] as unknown as { labels: null }).labels = null; (r[i] as unknown as { assignees: undefined }).assignees = undefined }
    performance.mark('data-end'); return r })
  const gridRef = useRef<SpreadsheetGridHandle<Issue>>(null)
  const [summary, setSummary] = useState<GridChangesSummary>({ rowCount: 0, cellCount: 0 })
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [dark, setDark] = useState(false)

  debug.rows = () => rows
  debug.grid = () => gridRef.current

  const onRowsChange = useCallback((next: Issue[]) => {
    debug.rowsChangeCount += 1
    debug.lastRowsChange = next
    setRows(next)
  }, [])

  const save = async () => {
    const grid = gridRef.current
    if (!grid) return
    const changes = grid.getChanges()
    if (changes.rowCount === 0) return
    const payload: SavePayload[] = changes.rows.map(({ rowKey, columnKeys, row }) => ({
      id: Number(rowKey),
      changes: Object.fromEntries(columnKeys.map((k) => [k, row[k as keyof Issue]])) as Partial<Issue>,
    }))
    setSaving(true)
    setMessage('保存中…')
    try {
      await saveIssues(payload)
      grid.markChangesSaved(changes)
      setMessage(`${payload.length} 件を保存しました`)
      debug.saveResults.push('ok')
    } catch (e) {
      setMessage(`保存に失敗しました: ${(e as Error).message}`)
      debug.saveResults.push('fail')
    } finally {
      setSaving(false)
    }
  }

  const toggleDark = () => {
    const next = !dark
    setDark(next)
    document.documentElement.classList.toggle('dark', next)
  }

  const columns = useMemo(() => newColumns, [])

  return (
    <div className="flex h-full flex-col bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100">
      <header className="flex flex-wrap items-center gap-3 border-b border-slate-200 px-4 py-2 dark:border-slate-700">
        <h1 className="text-lg font-bold">課題の一覧</h1>
        <span className="text-sm text-slate-500" data-testid="unsaved">
          未保存 {summary.rowCount} 行・{summary.cellCount} セル
        </span>
        <button
          type="button"
          data-testid="save"
          className="rounded bg-blue-600 px-3 py-1 text-sm font-medium text-white disabled:opacity-40"
          disabled={saving || summary.rowCount === 0}
          onClick={() => void save()}
        >
          保存
        </button>
        <button
          type="button"
          className="rounded border border-slate-300 px-3 py-1 text-sm dark:border-slate-600"
          onClick={() => gridRef.current?.downloadCsv('issues.csv')}
        >
          CSV
        </button>
        <button type="button" data-testid="dark" className="rounded border border-slate-300 px-3 py-1 text-sm dark:border-slate-600" onClick={toggleDark}>
          {dark ? 'ライト' : 'ダーク'}
        </button>
        <span className="text-sm" data-testid="message">
          {message}
        </span>
      </header>
      <main className="min-h-0 flex-1 p-2">
        <SpreadsheetGrid
          ref={gridRef}
          rows={rows}
          columns={columns}
          onRowsChange={onRowsChange}
          rowKeyGetter={rowKeyGetter}
          height="100%"
          theme="class"
          find
          fillHandle
          trackChanges
          onChangesChange={setSummary}
          ariaLabel="課題の一覧"
        />
      </main>
    </div>
  )
}

function TextApp() {
  const [rows, setRows] = useState(() => { performance.mark('data-start'); const r = toTextRows(createIssues(ROW_COUNT)); performance.mark('data-end'); return r })
  const gridRef = useRef<SpreadsheetGridHandle<TextIssue>>(null)
  debug.rows = () => rows
  debug.grid = () => gridRef.current as unknown as SpreadsheetGridHandle<Issue> | null
  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center gap-3 border-b border-slate-200 px-4 py-2">
        <h1 className="text-lg font-bold">課題の一覧(text の列)</h1>
      </header>
      <main className="min-h-0 flex-1 p-2">
        <SpreadsheetGrid
          ref={gridRef}
          rows={rows}
          columns={textColumns}
          onRowsChange={setRows}
          rowKeyGetter={rowKeyGetter}
          height="100%"
          theme="class"
          find
          fillHandle
          trackChanges
          ariaLabel="課題の一覧"
        />
      </main>
    </div>
  )
}
