// シフト表(職員 150 人 × 1 か月)。行は store で持ち、列と列のグループは signal で持ちます。
import { createMemo, createSignal, createStore, Show, untrack } from 'solid-js'
import {
  SpreadsheetGrid,
  type GridColumn,
  type GridColumnGroup,
  type GridState,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid-solid'
import '@ishibashi0112/spreadsheet-grid-solid/style.css'
import {
  MONTHS,
  SHIFTS,
  WEEKDAYS,
  createStaffRows,
  weekdayOf,
  weeksOf,
  type MonthInfo,
  type StaffRow,
} from './data'

declare global {
  interface Window {
    __g6: {
      grid: () => SpreadsheetGridHandle<StaffRow> | undefined
      renderHeaderCalls: number
      groupOpenLog: unknown[]
      stateLog: GridState[]
      rowsChangeLog: { ym: string | undefined; month: string; len: number }[]
      setMonth: (ym: string) => void
    }
  }
}
window.__g6 = {
  grid: () => undefined,
  renderHeaderCalls: 0,
  groupOpenLog: [],
  stateLog: [],
  rowsChangeLog: [],
  setMonth: () => {},
}

const SHIFT_OPTIONS = SHIFTS.map((value) => ({ value, label: value }))
const TODAY = new Date(2026, 10, 29) // 点検の日(2026-11-29)を「今日」にする
const PARAMS = new URLSearchParams(location.search)
const PLAIN = PARAMS.has('plain') // renderHeader を使わない(切り分け用)
const NO_GROUPS = PARAMS.has('nogroups') // columnGroups を渡さない(切り分け用)

const countOf = (row: StaffRow, info: MonthInfo, pred: (v: string) => boolean) => {
  let n = 0
  for (let d = 1; d <= info.days; d++) {
    const v = row[`d${d}`]
    if (v && pred(v)) n++
  }
  return n
}

function makeColumns(info: MonthInfo): GridColumn<StaffRow>[] {
  const days: GridColumn<StaffRow>[] = Array.from({ length: info.days }, (_, i) => {
    const d = i + 1
    const wd = weekdayOf(info, d)
    return {
      key: `d${d}`,
      title: `${d}(${WEEKDAYS[wd]})`,
      width: 58,
      align: 'center',
      editor: { type: 'select', options: SHIFT_OPTIONS },
      filterType: 'set',
      conditionalFormat: { chips: { 早: 'info', 遅: 'warning', 夜: 'critical', 休: 'neutral' } },
      // 合計行: その日の出勤人数(休み以外)
      aggFunc: ({ values }) => values.filter((v) => v && v !== '休').length,
    }
  })
  return [
    { key: 'name', title: '氏名', width: 110, pinned: 'left', editable: false, filterType: 'text' },
    { key: 'dept', title: '部署', width: 90, pinned: 'left', editable: false, filterType: 'set' },
    ...days,
    {
      key: 'workDays',
      title: '出勤日数',
      width: 80,
      pinned: 'right',
      align: 'right',
      editable: false,
      getValue: (row) => countOf(row, info, (v) => v !== '休'),
      aggFunc: 'sum',
    },
    {
      key: 'nightCount',
      title: '夜勤回数',
      width: 80,
      pinned: 'right',
      align: 'right',
      editable: false,
      getValue: (row) => countOf(row, info, (v) => v === '夜'),
      aggFunc: 'sum',
    },
  ]
}

// 週の夜勤の延べ数を見出しに出す(?count のとき)。store の行を読む
let readRows: () => StaffRow[] = () => []
function WeekHeader(props: { title: string; range: string; isThisWeek: boolean; open: () => boolean; width?: () => number; days?: number[] }) {
  const nights = createMemo(() => {
    if (!props.days) return 0
    let n = 0
    for (const r of readRows()) for (const d of props.days) if (r[`d${d}`] === '夜') n++
    return n
  })
  // 見出しの中の小さな部品(作り直されたら値が消える)
  const [need, setNeed] = createSignal(3)
  const mountId = Math.random().toString(36).slice(2, 7)
  return (
    <span class="week-head" data-mount={mountId}>
      <b>{props.title}</b>
      <Show when={props.width}>
        <small class="week-width">{props.width?.()}px</small>
      </Show>
      <small class="week-range">{props.range}</small>
      <Show when={props.days}>
        <small class="week-night">夜勤{nights()}</small>
      </Show>
      <Show when={props.isThisWeek}>
        <span class="this-week">今週</span>
      </Show>
      <Show when={props.open()}>
        <button type="button" class="need-btn" title="夜勤の必要人数" onClick={() => setNeed((n) => n + 1)}>
          夜{need()}
        </button>
        <Show when={props.isThisWeek}>
          <input class="week-memo" placeholder="メモ" />
        </Show>
      </Show>
    </span>
  )
}

function makeGroups(info: MonthInfo): GridColumnGroup[] {
  const weeks = weeksOf(info)
  return [
    {
      key: 'month',
      title: `${info.year}年${info.month}月`,
      children: weeks.map((days, i): GridColumnGroup => {
        const first = new Date(info.year, info.month - 1, days[0])
        const last = new Date(info.year, info.month - 1, days[days.length - 1])
        const isThisWeek = TODAY >= first && TODAY <= last
        const range = `${info.month}/${days[0]}〜${info.month}/${days[days.length - 1]}`
        return {
          key: `w${i + 1}`,
          title: `第${i + 1}週`,
          collapsible: true,
          className: isThisWeek ? 'group-this-week' : undefined,
          renderHeader: PLAIN ? undefined : (ctx) => {
            window.__g6.renderHeaderCalls++
            return <WeekHeader title={ctx.group.title} range={range} isThisWeek={isThisWeek} open={() => ctx.open} width={PARAMS.has('showw') ? () => ctx.width : undefined} days={PARAMS.has('count') ? days : undefined} />
          },
          children: days.map((d) => `d${d}`),
        }
      }),
    },
    { key: 'summary', title: '集計', headerAlign: 'center', children: ['workDays', 'nightCount'] },
  ]
}

const STORAGE_KEY = 'g6-shift-grid-state'
function loadSaved(): Partial<GridState> | undefined {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as GridState) : undefined
  } catch {
    return undefined
  }
}

export function App() {
  const initialYm = PARAMS.get('ym') ?? '2026-11'
  const [ym, setYm] = createSignal(initialYm)
  const info = () => MONTHS.find((m) => m.ym === ym()) ?? MONTHS[1]
  const [state, setState] = createStore<{ byMonth: Record<string, StaffRow[]> }>({
    byMonth: Object.fromEntries(MONTHS.map((m) => [m.ym, createStaffRows(m)])),
  })
  const [cols, setCols] = createSignal(untrack(() => makeColumns(info())))
  const [groups, setGroups] = createSignal(untrack(() => makeGroups(info())))
  const [showGrid, setShowGrid] = createSignal(true)
  const [lastEvent, setLastEvent] = createSignal('')
  let grid: SpreadsheetGridHandle<StaffRow> | undefined
  window.__g6.grid = () => grid

  const switchMonth = (next: string) => {
    const m = MONTHS.find((x) => x.ym === next)
    if (!m) return
    setYm(next)
    setCols(makeColumns(m))
    setGroups(makeGroups(m))
  }
  window.__g6.setMonth = switchMonth
  readRows = () => state.byMonth[ym()]
  // 同じ内容のグループを作り直す(点検用)
  ;(window.__g6 as any).rebuildGroups = () => setGroups(makeGroups(info()))
  // 点検用: 行と列を外から読む / 変える
  ;(window.__g6 as any).rows = () => state.byMonth[ym()]
  ;(window.__g6 as any).setCols = setCols
  ;(window.__g6 as any).cols = cols
  ;(window.__g6 as any).setState = setState
  ;(window.__g6 as any).ym = ym

  const setAllWeeks = (open: boolean) => {
    for (let i = 1; i <= weeksOf(info()).length; i++) grid?.setColumnGroupOpen(`w${i}`, open)
  }

  return (
    <div class="app">
      <header class="toolbar">
        <h1>シフト表</h1>
        <label>
          月:
          <select value={ym()} onChange={(e) => switchMonth(e.currentTarget.value)} data-testid="month">
            {MONTHS.map((m) => (
              <option value={m.ym}>
                {m.year}年{m.month}月({m.days}日)
              </option>
            ))}
          </select>
        </label>
        <label>
          <input type="checkbox" checked={showGrid()} onChange={(e) => setShowGrid(e.currentTarget.checked)} data-testid="show" />
          表を表示
        </label>
        <button type="button" onClick={() => setAllWeeks(false)}>
          全週を閉じる
        </button>
        <button type="button" onClick={() => setAllWeeks(true)}>
          全週を開く
        </button>
        <button
          type="button"
          onClick={() => {
            const s = grid?.getState()
            if (s) localStorage.setItem(STORAGE_KEY, JSON.stringify(s))
          }}
        >
          状態を保存
        </button>
        <button
          type="button"
          onClick={() => {
            const s = loadSaved()
            if (s) grid?.applyState(s)
          }}
        >
          状態を戻す
        </button>
        <button type="button" onClick={() => grid?.downloadCsv(`shift-${ym()}.csv`, { includeColumnGroups: true })}>
          CSV
        </button>
        <span class="last-event" data-testid="last-event">
          {lastEvent()}
        </span>
      </header>
      <div class="grid-area">
        <Show when={showGrid()} fallback={<p>表を隠しています</p>}>
          <SpreadsheetGrid
            ref={(handle) => (grid = handle)}
            rows={state.byMonth[ym()]}
            columns={cols()}
            onColumnsChange={setCols}
            columnGroups={NO_GROUPS ? undefined : groups()}
            columnGroupHeaderHeight={30}
            onRowsChange={(next) => {
              // 保存先の月は受け取った行から決める(ドキュメントの勧め)
              const target = next[0]?.ym ?? ym()
              window.__g6.rowsChangeLog.push({ ym: next[0]?.ym, month: ym(), len: next.length })
              setState((s) => {
                s.byMonth[target] = next
              })
            }}
            rowKeyGetter={(row) => row.id}
            height="100%"
            hoverHighlight="cross"
            columnDragMotion={PARAMS.get('drag') === 'live' ? 'live' : 'ghost'}
            fillHandle
            totalRow={{ label: '出勤人数' }}
            find
            initialState={loadSaved()}
            onStateChange={(s) => window.__g6.stateLog.push(s)}
            onColumnGroupOpenChange={(p) => {
              window.__g6.groupOpenLog.push(p)
              setLastEvent(`${p.groupKey} を${p.open ? '開いた' : '閉じた'}(閉: ${p.closedGroups.join(',') || 'なし'})`)
            }}
          />
        </Show>
      </div>
    </div>
  )
}
