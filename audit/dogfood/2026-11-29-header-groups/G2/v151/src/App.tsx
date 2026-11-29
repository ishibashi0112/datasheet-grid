import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  SpreadsheetGrid,
  restoreColumnsFromState,
  type ColumnGroupOpenChangeParams,
  type GridColumn,
  type GridColumnGroup,
  type GridState,
  type LabelRowOptions,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid'
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en'
import { QUARTERS, fyActual, fyBudget, isAccount, makeRows, type DeptRow, type Quarter, type Row } from './data'

const STORAGE_KEY = 'g2-budget-grid-state'

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })
const usdSigned = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
  signDisplay: 'exceptZero',
})

const money = ({ value }: { value: unknown }) => (typeof value === 'number' ? usd.format(value) : '')
const variance = ({ value }: { value: unknown }) => (typeof value === 'number' ? usdSigned.format(value) : '')

// Cost accounts: under budget (negative variance) is good = green, over budget = red.
const varianceScale = {
  colorScale: { type: 'diverging' as const, colors: ['#bbf7d0', '#f8fafc', '#fecaca'] },
}

const QUARTER_TITLES: Record<Quarter, string> = { q1: 'Q1', q2: 'Q2', q3: 'Q3', q4: 'Q4' }

function quarterColumns(q: Quarter): GridColumn<Row>[] {
  return [
    {
      key: `${q}Budget`,
      title: 'Budget',
      width: 110,
      align: 'right',
      editor: { type: 'number', min: 0 },
      valueFormatter: money,
      aggFunc: 'sum',
      filterType: 'number',
    },
    {
      key: `${q}Actual`,
      title: 'Actual',
      width: 110,
      align: 'right',
      editor: { type: 'number', min: 0 },
      valueFormatter: money,
      aggFunc: 'sum',
      filterType: 'number',
    },
    {
      key: `${q}Var`,
      title: 'Variance',
      width: 110,
      align: 'right',
      editable: false,
      getValue: (row) => {
        if (!isAccount(row)) return null
        const a = row[`${q}Actual`]
        const b = row[`${q}Budget`]
        return a == null || b == null ? null : a - b
      },
      valueFormatter: variance,
      aggFunc: 'sum',
      conditionalFormat: varianceScale,
      filterType: 'number',
    },
  ]
}

export const defaultColumns: GridColumn<Row>[] = [
  { key: 'glCode', title: 'GL', width: 70, pinned: 'left', editable: false },
  { key: 'account', title: 'Account', width: 190, pinned: 'left', editable: false, filterType: 'textSet' },
  { key: 'owner', title: 'Owner', width: 110, filterType: 'set' },
  ...QUARTERS.flatMap(quarterColumns),
  {
    key: 'fyBudget',
    title: 'Budget',
    width: 120,
    align: 'right',
    editable: false,
    getValue: (row) => (isAccount(row) ? fyBudget(row) : null),
    valueFormatter: money,
    aggFunc: 'sum',
  },
  {
    key: 'fyActual',
    title: 'Actual',
    width: 120,
    align: 'right',
    editable: false,
    getValue: (row) => (isAccount(row) ? fyActual(row) : null),
    valueFormatter: money,
    aggFunc: 'sum',
  },
  {
    key: 'fyVar',
    title: 'Variance',
    width: 120,
    align: 'right',
    editable: false,
    getValue: (row) => (isAccount(row) ? fyActual(row) - fyBudget(row) : null),
    valueFormatter: variance,
    aggFunc: 'sum',
    conditionalFormat: varianceScale,
  },
  { key: 'notes', title: 'Notes', width: 200 },
]

function loadSavedState(): GridState | undefined {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as GridState) : undefined
  } catch {
    return undefined
  }
}

const labelRow: LabelRowOptions<Row, DeptRow> = {
  isLabelRow: (row): row is DeptRow => row.kind === 'dept',
  getLabel: (row) => row.label,
  sticky: true,
  render: ({ label, sectionRowCount }) => (
    <span className="flex items-center gap-2">
      <strong>{label}</strong>
      <span className="text-xs text-slate-500 dark:text-slate-400">{sectionRowCount ?? 0} accounts</span>
    </span>
  ),
}

type ExportFormat = 'csv' | 'tsv' | 'data'

export function App() {
  const gridRef = useRef<SpreadsheetGridHandle<Row>>(null)
  const [saved] = useState(loadSavedState)
  const [rows, setRows] = useState<Row[]>(makeRows)
  const [columns, setColumns] = useState<GridColumn<Row>[]>(() =>
    saved ? restoreColumnsFromState(defaultColumns, saved) : defaultColumns,
  )
  const [locked, setLocked] = useState<Record<Quarter, boolean>>({ q1: true, q2: true, q3: true, q4: false })
  const [dark, setDark] = useState(false)
  const [log, setLog] = useState<string[]>([])
  const [output, setOutput] = useState('')
  const [withGroups, setWithGroups] = useState(true)
  const [withLabels, setWithLabels] = useState(true)
  const [withTotal, setWithTotal] = useState(true)

  // Test hook: lets the e2e scripts call the handle directly.
  useEffect(() => {
    ;(window as unknown as { __grid?: unknown }).__grid = gridRef.current
  })

  const toggleLock = useCallback((q: Quarter) => {
    setLocked((prev) => ({ ...prev, [q]: !prev[q] }))
    setLog((prev) => [`${QUARTER_TITLES[q]} lock toggled`, ...prev].slice(0, 8))
  }, [])

  const columnGroups = useMemo<GridColumnGroup[]>(() => {
    const quarterGroup = (q: Quarter): GridColumnGroup => ({
      key: q,
      title: QUARTER_TITLES[q],
      collapsible: { keep: [`${q}Actual`] },
      renderHeader: (ctx) => (
        <span className="flex min-w-0 items-center gap-1.5 overflow-hidden" data-width={Math.round(ctx.width)}>
          <span className="shrink-0 font-semibold">{ctx.group.title}</span>
          <span
            className={
              locked[q]
                ? 'rounded bg-emerald-100 px-1.5 text-[10px] font-medium text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200'
                : 'rounded bg-amber-100 px-1.5 text-[10px] font-medium text-amber-800 dark:bg-amber-900 dark:text-amber-200'
            }
            data-ssg-tooltip={locked[q] ? 'Actuals are final' : 'Actuals still coming in'}
          >
            {locked[q] ? 'Final' : 'Open'}
          </span>
          {ctx.open && ctx.width >= 200 && (
            <button
              type="button"
              data-testid={`lock-${q}`}
              className="rounded border border-slate-300 px-1 text-[10px] leading-4 hover:bg-slate-100 dark:border-slate-600 dark:hover:bg-slate-800"
              onClick={() => toggleLock(q)}
            >
              {locked[q] ? 'Unlock' : 'Lock'}
            </button>
          )}
        </span>
      ),
      children: [`${q}Budget`, `${q}Actual`, `${q}Var`],
    })
    return [
      {
        key: 'h1',
        title: 'First Half (H1)',
        collapsible: { keep: ['q1Var', 'q2Var'] },
        children: [quarterGroup('q1'), quarterGroup('q2')],
      },
      {
        key: 'h2',
        title: 'Second Half (H2)',
        collapsible: true,
        children: [quarterGroup('q3'), quarterGroup('q4')],
      },
      {
        key: 'fy',
        title: 'Full Year',
        headerAlign: 'center',
        children: ['fyBudget', 'fyActual', 'fyVar'],
      },
    ]
  }, [locked, toggleLock])

  const canEditCell = useCallback(
    (_r: number, _c: number, row: Row, column: GridColumn<Row>) => {
      if (!isAccount(row)) return false
      const q = column.key.slice(0, 2) as Quarter
      if (QUARTERS.includes(q) && column.key.endsWith('Actual')) return !locked[q]
      return true
    },
    [locked],
  )

  const onGroupOpen = useCallback((p: ColumnGroupOpenChangeParams) => {
    setLog((prev) => [`${p.groupKey} → ${p.open ? 'open' : 'closed'} [${p.closedGroups.join(', ')}]`, ...prev].slice(0, 8))
  }, [])

  const runExport = (format: ExportFormat) => {
    const grid = gridRef.current
    if (!grid) return
    const opts = { includeColumnGroups: withGroups, includeLabelRows: withLabels, includeTotalRow: withTotal }
    if (format === 'data') {
      const data = grid.getExportData(opts)
      setOutput(
        JSON.stringify(
          { columns: data.columns, columnGroups: data.columnGroups, rowKinds: data.rowKinds?.slice(0, 5), firstRows: data.rows.slice(0, 3) },
          null,
          1,
        ),
      )
      return
    }
    setOutput(grid.exportCsv({ ...opts, delimiter: format === 'tsv' ? '\t' : ',' }) ?? '')
  }

  const toggleDark = () => {
    const next = !dark
    setDark(next)
    document.documentElement.classList.toggle('dark', next)
  }

  return (
    <div className="flex h-screen flex-col gap-2 p-3">
      <header className="no-print flex flex-wrap items-center gap-2">
        <h1 className="mr-4 text-lg font-semibold">Budget vs Actual — FY2026</h1>
        <button type="button" className="btn" data-testid="dark" onClick={toggleDark}>
          {dark ? 'Light mode' : 'Dark mode'}
        </button>
        <button type="button" className="btn" data-testid="collapse-quarters" onClick={() => QUARTERS.forEach((q) => gridRef.current?.setColumnGroupOpen(q, false))}>
          Collapse quarters
        </button>
        <button type="button" className="btn" data-testid="expand-all" onClick={() => ['h1', 'h2', ...QUARTERS].forEach((g) => gridRef.current?.setColumnGroupOpen(g, true))}>
          Expand all
        </button>
        <button
          type="button"
          className="btn"
          data-testid="reset"
          onClick={() => {
            localStorage.removeItem(STORAGE_KEY)
            location.reload()
          }}
        >
          Reset layout
        </button>
        <span className="mx-2 h-5 w-px bg-slate-300" />
        <label className="flex items-center gap-1 text-sm">
          <input type="checkbox" data-testid="opt-groups" checked={withGroups} onChange={(e) => setWithGroups(e.target.checked)} /> column groups
        </label>
        <label className="flex items-center gap-1 text-sm">
          <input type="checkbox" data-testid="opt-labels" checked={withLabels} onChange={(e) => setWithLabels(e.target.checked)} /> department rows
        </label>
        <label className="flex items-center gap-1 text-sm">
          <input type="checkbox" data-testid="opt-total" checked={withTotal} onChange={(e) => setWithTotal(e.target.checked)} /> total row
        </label>
        <button type="button" className="btn" data-testid="export-csv" onClick={() => runExport('csv')}>
          Preview CSV
        </button>
        <button type="button" className="btn" data-testid="export-tsv" onClick={() => runExport('tsv')}>
          Preview TSV
        </button>
        <button type="button" className="btn" data-testid="export-data" onClick={() => runExport('data')}>
          getExportData
        </button>
        <button
          type="button"
          className="btn"
          data-testid="download-csv"
          onClick={() =>
            gridRef.current?.downloadCsv('budget-vs-actual.csv', {
              includeColumnGroups: withGroups,
              includeLabelRows: withLabels,
              includeTotalRow: withTotal,
            })
          }
        >
          Download CSV
        </button>
      </header>
      <div className="min-h-0 flex-1">
        <SpreadsheetGrid<Row, DeptRow>
          ref={gridRef}
          rows={rows}
          onRowsChange={setRows}
          columns={columns}
          onColumnsChange={setColumns}
          columnGroups={columnGroups}
          columnGroupHeaderHeight={30}
          onColumnGroupOpenChange={onGroupOpen}
          rowKeyGetter={(row) => row.id}
          labelRow={labelRow}
          totalRow={{ label: 'Total' }}
          canEditCell={canEditCell}
          localeText={localeTextEn}
          theme="class"
          find
          initialState={saved}
          onStateChange={(state) => localStorage.setItem(STORAGE_KEY, JSON.stringify(state))}
          height="100%"
        />
      </div>
      <section className="no-print flex h-40 gap-2 text-xs">
        <pre data-testid="output" className="flex-1 overflow-auto rounded border border-slate-300 p-2 dark:border-slate-700">
          {output}
        </pre>
        <ul data-testid="log" className="w-72 overflow-auto rounded border border-slate-300 p-2 dark:border-slate-700">
          {log.map((l, i) => (
            <li key={i}>{l}</li>
          ))}
        </ul>
      </section>
    </div>
  )
}
