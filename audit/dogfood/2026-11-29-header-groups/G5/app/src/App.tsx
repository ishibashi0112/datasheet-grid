// 見積と工程: 作業ごとの計画 / 実績と週別の工数。担当者で行をまとめ、週は月のグループで閉じられる。
import { useMemo, useRef, useState } from 'react'
import {
  SpreadsheetGrid,
  numberFormatter,
  type ColumnGroupOpenChangeParams,
  type GridColumn,
  type GridColumnGroup,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid'
import '@ishibashi0112/spreadsheet-grid/style.css'
import { ALL_WEEKS, MONTHS, STATUSES, createTasks, weekKey, type Task } from './data'

const hours = numberFormatter({ maximumFractionDigits: 0 })
const sumWeeks = (row: Task, weeks: string[]) => {
  let total = 0
  let any = false
  for (const w of weeks) {
    const v = row[weekKey(w) as `w${string}`]
    if (typeof v === 'number') {
      total += v
      any = true
    }
  }
  return any ? total : null
}
const dayDiff = (a: string, b: string) =>
  a && b ? Math.round((Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / 86400000) : null

const weekTitle = (iso: string) => `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}週`

function buildColumns(): GridColumn<Task>[] {
  const weekCols: GridColumn<Task>[] = MONTHS.flatMap((m) => [
    ...m.weeks.map<GridColumn<Task>>((w) => ({
      key: weekKey(w),
      title: weekTitle(w),
      width: 72,
      align: 'right',
      editor: { type: 'number', min: 0, max: 60 },
      valueFormatter: hours,
      aggFunc: 'sum',
      filterType: 'number',
      conditionalFormat: { dataBar: { min: 0, max: 40 } },
    })),
    {
      key: `${m.key}Total`,
      title: `${Number(m.weeks[0]!.slice(5, 7))}月計`,
      width: 80,
      align: 'right',
      editable: false,
      getValue: (row: Task) => sumWeeks(row, m.weeks),
      valueFormatter: hours,
      aggFunc: 'sum',
    },
  ])
  return [
    { key: 'name', title: '作業名', width: 180, pinned: 'left', filterType: 'text' },
    { key: 'assignee', title: '担当者', width: 90, rowGroup: true, filterType: 'set' },
    {
      key: 'status',
      title: '状態',
      width: 100,
      editor: { type: 'select', options: STATUSES.map((s) => ({ value: s, label: s })) },
      filterType: 'set',
      conditionalFormat: { chips: { 完了: 'good', 進行中: 'info', 未着手: 'neutral', 保留: 'warning' } },
    },
    { key: 'planStart', title: '開始', width: 110, editor: { type: 'date' }, filterType: 'dateSet' },
    { key: 'planEnd', title: '終了', width: 110, editor: { type: 'date' }, filterType: 'dateSet' },
    {
      key: 'planHours',
      title: '工数',
      width: 80,
      align: 'right',
      editor: { type: 'number', min: 0 },
      valueFormatter: hours,
      aggFunc: 'sum',
      filterType: 'number',
    },
    { key: 'actStart', title: '開始', width: 110, editor: { type: 'date' }, filterType: 'dateSet' },
    { key: 'actEnd', title: '終了', width: 110, editor: { type: 'date' }, filterType: 'dateSet' },
    {
      key: 'actHours',
      title: '工数',
      width: 80,
      align: 'right',
      editor: { type: 'number', min: 0 },
      valueFormatter: hours,
      aggFunc: 'sum',
      filterType: 'number',
    },
    ...weekCols,
    {
      key: 'diffHours',
      title: '工数差',
      width: 80,
      align: 'right',
      pinned: 'right',
      editable: false,
      getValue: (row: Task) =>
        typeof row.actHours === 'number' && typeof row.planHours === 'number' ? row.actHours - row.planHours : null,
      valueFormatter: ({ value }) => (typeof value === 'number' ? (value > 0 ? `+${value}` : String(value)) : ''),
      aggFunc: 'sum',
      conditionalFormat: { colorScale: { type: 'diverging', min: -30, mid: 0, max: 30 } },
    },
    {
      key: 'diffDays',
      title: '終了差(日)',
      width: 90,
      align: 'right',
      pinned: 'right',
      editable: false,
      getValue: (row: Task) => dayDiff(row.actEnd, row.planEnd),
    },
  ]
}

const COLUMN_GROUPS: GridColumnGroup[] = [
  { key: 'task', title: '作業', children: ['name', 'status'] },
  { key: 'plan', title: '計画', headerAlign: 'center', children: ['planStart', 'planEnd', 'planHours'] },
  { key: 'actual', title: '実績', headerAlign: 'center', children: ['actStart', 'actEnd', 'actHours'] },
  {
    key: 'weekly',
    title: '週別工数',
    collapsible: { keep: MONTHS.map((m) => `${m.key}Total`) },
    children: MONTHS.map((m) => ({
      key: m.key,
      title: m.title,
      collapsible: { keep: [`${m.key}Total`] },
      renderHeader: (ctx) => (
        <span className="month-head">
          {ctx.group.title}
          {!ctx.open && <span className="month-head__badge">合計のみ</span>}
        </span>
      ),
      children: [...m.weeks.map(weekKey), `${m.key}Total`],
    })),
  },
  { key: 'diff', title: '差', className: 'diff-group', children: ['diffHours', 'diffDays'] },
]

const STORAGE_KEY = 'g5-schedule-state'

function loadSaved() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as { closedColumnGroups?: string[] }) : undefined
  } catch {
    return undefined
  }
}

export function App() {
  const [rows, setRows] = useState(() => createTasks(240))
  const [columns, setColumns] = useState(buildColumns)
  const [motion, setMotion] = useState<'auto' | 'on' | 'off'>('auto')
  const [log, setLog] = useState<string[]>([])
  const [active, setActive] = useState('')
  const gridRef = useRef<SpreadsheetGridHandle<Task>>(null)
  const [saved] = useState(loadSaved)
  // 点検用: コンソールからハンドルを触れるように
  ;(window as unknown as { g5grid: typeof gridRef }).g5grid = gridRef
  const [stateCount, setStateCount] = useState(0)

  const grouped = columns.some((c) => c.rowGroup)

  const baseline = useMemo<Task>(() => {
    const t: Task = {
      id: 'baseline',
      name: '基準値(1 作業あたり)',
      assignee: '',
      status: '',
      planStart: '',
      planEnd: '',
      planHours: 40,
      actStart: '',
      actEnd: '',
      actHours: 40,
      note: '',
      subtasks: [],
    }
    for (const w of ALL_WEEKS) t[weekKey(w) as `w${string}`] = 10
    return t
  }, [])

  const average = useMemo<Task>(() => {
    const avg = (pick: (r: Task) => number | null) => {
      const vs = rows.map(pick).filter((v): v is number => typeof v === 'number')
      return vs.length ? Math.round(vs.reduce((a, b) => a + b, 0) / vs.length) : null
    }
    const t: Task = {
      id: 'average',
      name: '平均',
      assignee: '',
      status: '',
      planStart: '',
      planEnd: '',
      planHours: avg((r) => r.planHours),
      actStart: '',
      actEnd: '',
      actHours: avg((r) => r.actHours),
      note: '',
      subtasks: [],
    }
    for (const w of ALL_WEEKS) {
      const k = weekKey(w) as `w${string}`
      t[k] = avg((r) => r[k])
    }
    return t
  }, [rows])

  const toggleGrouping = () => {
    setColumns((cols) => cols.map((c) => (c.key === 'assignee' ? { ...c, rowGroup: !c.rowGroup } : c)))
  }

  const onGroupOpen = (p: ColumnGroupOpenChangeParams) => {
    setLog((l) => [`${p.groupKey}: ${p.open ? '開' : '閉'}(閉: ${p.closedGroups.join(',') || 'なし'})`, ...l].slice(0, 6))
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ closedColumnGroups: p.closedGroups }))
    } catch {
      // 保存できない環境では何もしない
    }
  }

  return (
    <div className="app">
      <header className="toolbar">
        <h1>見積と工程</h1>
        <input aria-label="案件名" defaultValue="受注管理システム刷新" id="before-grid" />
        <div className="toolbar__group" role="group" aria-label="月の表示">
          {MONTHS.map((m) => (
            <button
              key={m.key}
              type="button"
              onClick={() => {
                const closed = gridRef.current?.getState().closedColumnGroups ?? []
                gridRef.current?.setColumnGroupOpen(m.key, closed.includes(m.key))
              }}
            >
              {m.title}を開閉
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              const closed = gridRef.current?.getState().closedColumnGroups ?? []
              gridRef.current?.setColumnGroupOpen('weekly', closed.includes('weekly'))
            }}
          >
            週別を開閉
          </button>
        </div>
        <button type="button" onClick={toggleGrouping} aria-pressed={grouped}>
          担当者でまとめる
        </button>
        <button type="button" onClick={() => gridRef.current?.expandAllGroups()}>
          すべて展開
        </button>
        <button type="button" onClick={() => gridRef.current?.collapseAllGroups()}>
          すべて折りたたむ
        </button>
        <label>
          動き
          <select value={motion} onChange={(e) => setMotion(e.target.value as typeof motion)}>
            <option value="auto">auto</option>
            <option value="on">on</option>
            <option value="off">off</option>
          </select>
        </label>
      </header>
      <SpreadsheetGrid<Task>
        ref={gridRef}
        ariaLabel="工程表"
        rows={rows}
        onRowsChange={setRows}
        columns={columns}
        onColumnsChange={setColumns}
        columnGroups={COLUMN_GROUPS}
        columnGroupHeaderHeight={30}
        onColumnGroupOpenChange={onGroupOpen}
        onStateChange={() => setStateCount((n) => n + 1)}
        initialState={saved?.closedColumnGroups ? { closedColumnGroups: saved.closedColumnGroups } : undefined}
        rowKeyGetter={(row) => row.id}
        height={560}
        motion={motion}
        animateRows
        pinnedTopRows={[baseline]}
        pinnedBottomRows={[average]}
        totalRow
        enableContextMenu
        getContextMenuItems={() => [{ label: 'この作業をコピー', onSelect: () => undefined }]}
        detailRow={{
          height: 150,
          render: ({ row, collapse }) => (
            <div className="detail-card">
              <div>
                <strong>{row.name}</strong>(担当: {row.assignee})
              </div>
              <ul>
                {row.subtasks.map((s) => (
                  <li key={s.title}>
                    <label>
                      <input type="checkbox" defaultChecked={s.done} /> {s.title}
                    </label>
                  </li>
                ))}
              </ul>
              <button type="button" onClick={collapse}>
                閉じる
              </button>
            </div>
          ),
        }}
        onActiveCellChange={(cell) => setActive(cell ? `${String(cell.column.key)} / ${String(cell.rowKey)}` : '')}
      />
      <footer className="footer">
        <input aria-label="備考" id="after-grid" placeholder="備考" />
        <span data-testid="active">アクティブ: {active || 'なし'}</span>
        <span data-testid="statecount">状態の通知: {stateCount}</span>
        <ul data-testid="log">
          {log.map((l, i) => (
            <li key={i}>{l}</li>
          ))}
        </ul>
      </footer>
    </div>
  )
}
