// G6 の Solid 版と同じ表を React 版で(切り分け用)
import { useRef, useState } from 'react'
import { SpreadsheetGrid, type GridColumn, type GridColumnGroup, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid'
import '@ishibashi0112/spreadsheet-grid/style.css'
import { MONTHS, SHIFTS, WEEKDAYS, createStaffRows, weekdayOf, weeksOf, type MonthInfo, type StaffRow } from './data'

const w = window as any
w.__g6 = { renderHeaderCalls: 0, groupOpenLog: [], stateLog: [], rowsChangeLog: [] }
const PARAMS = new URLSearchParams(location.search)
const PLAIN = PARAMS.has('plain')
const NO_GROUPS = PARAMS.has('nogroups')
const SHIFT_OPTIONS = SHIFTS.map((value) => ({ value, label: value }))
const TODAY = new Date(2026, 10, 29)
const countOf = (row: StaffRow, info: MonthInfo, pred: (v: string) => boolean) => { let n = 0; for (let d = 1; d <= info.days; d++) { const v = row[`d${d}`]; if (v && pred(v)) n++ } return n }

function makeColumns(info: MonthInfo): GridColumn<StaffRow>[] {
  const days: GridColumn<StaffRow>[] = Array.from({ length: info.days }, (_, i) => {
    const d = i + 1
    return {
      key: `d${d}`, title: `${d}(${WEEKDAYS[weekdayOf(info, d)]})`, width: 58, align: 'center',
      editor: { type: 'select', options: SHIFT_OPTIONS }, filterType: 'set',
      conditionalFormat: { chips: { 早: 'info', 遅: 'warning', 夜: 'critical', 休: 'neutral' } },
      aggFunc: ({ values }) => values.filter((v) => v && v !== '休').length,
    }
  })
  return [
    { key: 'name', title: '氏名', width: 110, pinned: 'left', editable: false, filterType: 'text' },
    { key: 'dept', title: '部署', width: 90, pinned: 'left', editable: false, filterType: 'set' },
    ...days,
    { key: 'workDays', title: '出勤日数', width: 80, pinned: 'right', align: 'right', editable: false, getValue: (row) => countOf(row, info, (v) => v !== '休'), aggFunc: 'sum' },
    { key: 'nightCount', title: '夜勤回数', width: 80, pinned: 'right', align: 'right', editable: false, getValue: (row) => countOf(row, info, (v) => v === '夜'), aggFunc: 'sum' },
  ]
}

function WeekHeader(props: { title: string; range: string; isThisWeek: boolean; open: boolean }) {
  const [need, setNeed] = useState(3)
  const [mountId] = useState(() => Math.random().toString(36).slice(2, 7))
  return (
    <span className="week-head" data-mount={mountId}>
      <b>{props.title}</b>
      <small className="week-range">{props.range}</small>
      {props.isThisWeek && <span className="this-week">今週</span>}
      {props.open && (
        <>
          <button type="button" className="need-btn" title="夜勤の必要人数" onClick={() => setNeed((n) => n + 1)}>夜{need}</button>
          {props.isThisWeek && <input className="week-memo" placeholder="メモ" />}
        </>
      )}
    </span>
  )
}

function makeGroups(info: MonthInfo): GridColumnGroup[] {
  const weeks = weeksOf(info)
  return [
    {
      key: 'month', title: `${info.year}年${info.month}月`,
      children: weeks.map((days, i): GridColumnGroup => {
        const first = new Date(info.year, info.month - 1, days[0])
        const last = new Date(info.year, info.month - 1, days[days.length - 1])
        const isThisWeek = TODAY >= first && TODAY <= last
        const range = `${info.month}/${days[0]}〜${info.month}/${days[days.length - 1]}`
        return {
          key: `w${i + 1}`, title: `第${i + 1}週`, collapsible: true, className: isThisWeek ? 'group-this-week' : undefined,
          renderHeader: PLAIN ? undefined : (ctx) => { w.__g6.renderHeaderCalls++; return <WeekHeader title={ctx.group.title} range={range} isThisWeek={isThisWeek} open={ctx.open} /> },
          children: days.map((d) => `d${d}`),
        }
      }),
    },
    { key: 'summary', title: '集計', headerAlign: 'center', children: ['workDays', 'nightCount'] },
  ]
}

export function App() {
  const [ym, setYm] = useState(PARAMS.get('ym') ?? '2026-11')
  const info = MONTHS.find((m) => m.ym === ym) ?? MONTHS[1]
  const [byMonth, setByMonth] = useState<Record<string, StaffRow[]>>(() => Object.fromEntries(MONTHS.map((m) => [m.ym, createStaffRows(m)])))
  const [cols, setCols] = useState(() => makeColumns(info))
  const [groups, setGroups] = useState(() => makeGroups(info))
  const [showGrid, setShowGrid] = useState(true)
  const grid = useRef<SpreadsheetGridHandle<StaffRow>>(null)
  w.__g6.grid = () => grid.current
  w.__g6.rows = () => byMonth[ym]
  w.__g6.cols = () => cols
  w.__g6.setCols = setCols
  w.__g6.ym = () => ym
  const switchMonth = (next: string) => { const m = MONTHS.find((x) => x.ym === next)!; setYm(next); setCols(makeColumns(m)); setGroups(makeGroups(m)) }
  w.__g6.setMonth = switchMonth
  return (
    <div className="app">
      <header className="toolbar">
        <h1>シフト表(React)</h1>
        <select value={ym} onChange={(e) => switchMonth(e.currentTarget.value)} data-testid="month">
          {MONTHS.map((m) => <option key={m.ym} value={m.ym}>{m.year}年{m.month}月({m.days}日)</option>)}
        </select>
        <label><input type="checkbox" checked={showGrid} onChange={(e) => setShowGrid(e.currentTarget.checked)} data-testid="show" />表を表示</label>
      </header>
      <div className="grid-area">
        {showGrid && (
          <SpreadsheetGrid
            ref={(h) => { grid.current = h; if (h) w.__g6.kept = h }}
            rows={byMonth[ym]}
            columns={cols}
            onColumnsChange={setCols}
            columnGroups={NO_GROUPS ? undefined : groups}
            columnGroupHeaderHeight={30}
            onRowsChange={(next) => { const t = next[0]?.ym ?? ym; setByMonth((s) => ({ ...s, [t]: next })) }}
            rowKeyGetter={(row) => row.id}
            height="100%"
            hoverHighlight="cross"
            fillHandle
            totalRow={{ label: '出勤人数' }}
            find
            onColumnGroupOpenChange={(p) => w.__g6.groupOpenLog.push(p)}
          />
        )}
      </div>
    </div>
  )
}
