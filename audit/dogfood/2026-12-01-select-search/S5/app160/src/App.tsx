// 業務の割り当て(職員 150 人 × 14 日)。行は createStore で持つ。
//   - 職員: 検索できる選択(読みがな)+ fillRow で所属・区分・時給
//   - 日ごとの業務: 検索できる選択。候補は画面上の部署の切り替えで変わる(signal)
//   - 応援先: loadOptions(擬似サーバー)
import { For, Show, createMemo, createSignal, onCleanup } from 'solid-js'
import { createStore, reconcile } from 'solid-js'
import {
  SpreadsheetGrid,
  numberFormatter,
  type GridColumn,
  type GridColumnGroup,
  type GridSelectEditorOption,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid-solid'
import '@ishibashi0112/spreadsheet-grid-solid/style.css'
import {
  DAY_KEYS,
  DEPTS,
  TASKS_BY_DEPT,
  createAssignments,
  createEmptyAssignment,
  dayTitle,
  deptName,
  staffById,
  staffOptions,
  taskLabel,
  toTaskOption,
  type Assignment,
  type DeptId,
  type Staff,
} from './data'
import { failRate, searchSupportSites, setFailRate, stats, statsVersion } from './fakeApi'

const params = new URLSearchParams(location.search)
// 候補の渡し方: memo = 列を createMemo で作り直す(ドキュメントの「行の外の値」)/ fn = options に関数を渡して signal を読む
const optsMode = params.get('opts') === 'fn' ? 'fn' : 'memo'
// 行の戻し方: assign = s.rows = next / reconcile = reconcile(next, 'id')
const rowsMode = params.get('rows') === 'reconcile' ? 'reconcile' : 'assign'
// search=0 で日の列と職員の列を検索の無い select にする(比べるため)
const useSearch = params.get('search') !== '0'

declare global {
  interface Window {
    __app: Record<string, unknown>
  }
}

const staffName = (id: unknown) => (typeof id === 'string' ? staffById.get(id)?.name ?? id : '')

export function App() {
  const [state, setState] = createStore({ rows: createAssignments() })
  const [dept, setDept] = createSignal<DeptId>('nurse')
  // 業務マスタの「版」。マスタを取り直すと新しい配列になる
  const [masterVersion, setMasterVersion] = createSignal(0)
  const [visible, setVisible] = createSignal(true)
  const [autoRefresh, setAutoRefresh] = createSignal(false)
  const [log, setLog] = createSignal<string[]>([])
  let grid: SpreadsheetGridHandle<Assignment> | undefined
  let changeCount = 0

  const taskOptions = createMemo<GridSelectEditorOption[]>(() => {
    const v = masterVersion()
    const list = TASKS_BY_DEPT[dept()].map(toTaskOption)
    // マスタを取り直すたびに臨時の業務が 1 つ増える(取り直したことが分かるように)
    for (let i = 1; i <= v; i++) list.push({ value: `TMP-${i}`, label: `臨時業務 ${i}`, description: '取り直しで追加', searchText: `りんじ ${i}` })
    return list
  })

  const timer = setInterval(() => {
    if (autoRefresh()) setMasterVersion((v) => v + 1)
  }, 3000)
  onCleanup(() => clearInterval(timer))

  const pushLog = (line: string) => setLog((prev) => [line, ...prev].slice(0, 8))

  const buildColumns = (options: () => readonly GridSelectEditorOption[] | GridSelectEditorOption[]): GridColumn<Assignment>[] => [
    {
      key: 'staffId',
      title: '職員',
      width: 170,
      pinned: 'left',
      editable: true,
      editor: {
        type: 'select',
        options: staffOptions,
        search: useSearch,
        fillRow: (option) => {
          const staff = option.data as Staff
          return { dept: deptName(staff.dept), kubun: staff.kubun, wage: staff.wage }
        },
      },
      valueFormatter: ({ value }) => staffName(value),
      filterType: 'set',
      filterOptions: staffOptions,
      // 名前の横に区分のバッジ
      renderCell: (ctx) => (
        <span class="staff-cell">
          <span class="staff-name">{staffName(ctx.value)}</span>
          <Show when={ctx.row.kubun}>
            <span class={`badge badge-${ctx.row.kubun === '常勤' ? 'full' : ctx.row.kubun === '派遣' ? 'dispatch' : 'part'}`}>{ctx.row.kubun}</span>
          </Show>
        </span>
      ),
    },
    { key: 'dept', title: '所属', width: 90, editable: false, filterType: 'set' },
    { key: 'kubun', title: '区分', width: 70, editable: false, filterType: 'set' },
    {
      key: 'wage',
      title: '時給',
      width: 80,
      align: 'right',
      editable: false,
      valueFormatter: numberFormatter({ maximumFractionDigits: 0 }),
    },
    ...DAY_KEYS.map(
      (key, index): GridColumn<Assignment> => ({
        key,
        title: dayTitle(index),
        width: 110,
        editable: true,
        editor:
          optsMode === 'fn'
            ? { type: 'select', options: () => options(), search: useSearch }
            : { type: 'select', options: options(), search: useSearch },
        valueFormatter: ({ value }) => taskLabel(value),
      }),
    ),
    {
      key: 'support',
      title: '応援先',
      width: 200,
      editable: true,
      editor: {
        type: 'select',
        options: [],
        loadOptions: async ({ query, signal }) => {
          const sites = await searchSupportSites(query, signal)
          return sites.map((s) => ({ value: s.id, label: s.name, description: s.area, searchText: s.kana }))
        },
        fillRow: (option) => ({ supportName: option.label }),
      },
      valueFormatter: ({ row }) => row?.supportName ?? '',
    },
    { key: 'note', title: '備考', width: 160, editable: true },
  ]

  const columns =
    optsMode === 'fn' ? (() => { const c = buildColumns(taskOptions); return () => c })() : createMemo(() => buildColumns(taskOptions))

  const columnGroups: GridColumnGroup[] = [
    { key: 'w1', title: '第 1 週', children: DAY_KEYS.slice(0, 7) as unknown as string[] },
    { key: 'w2', title: '第 2 週', children: DAY_KEYS.slice(7) as unknown as string[] },
  ]

  const onRowsChange = (next: Assignment[]) => {
    changeCount++
    pushLog(`onRowsChange #${changeCount}`)
    if (rowsMode === 'reconcile') setState((s) => { reconcile(next, 'id')(s.rows) })
    else setState((s) => { s.rows = next })
  }

  const addRow = () => {
    const id = Math.max(0, ...state.rows.map((r) => r.id)) + 1
    setState((s) => { s.rows = [...s.rows, createEmptyAssignment(id)] })
  }

  window.__app = {
    setDept,
    bumpMaster: () => setMasterVersion((v) => v + 1),
    setVisible,
    setFailRate,
    stats,
    getRows: () => state.rows,
    getChangeCount: () => changeCount,
    grid: () => grid,
    mutateFirstNote: (text: string) => setState((s) => { s.rows[0].note = text }),
  }

  return (
    <div class="app">
      <header class="toolbar">
        <h1>業務の割り当て(12/1〜12/14)</h1>
        <label>
          部署
          <select value={dept()} onChange={(e) => setDept(e.currentTarget.value as DeptId)} data-testid="dept">
            <For each={DEPTS}>{(d) => <option value={d.id}>{d.name}</option>}</For>
          </select>
        </label>
        <button type="button" onClick={() => setMasterVersion((v) => v + 1)}>業務マスタを取り直す</button>
        <label>
          <input type="checkbox" checked={autoRefresh()} onChange={(e) => setAutoRefresh(e.currentTarget.checked)} />
          3 秒ごとに取り直す
        </label>
        <label>
          <input type="checkbox" checked={failRate() > 0} onChange={(e) => setFailRate(e.currentTarget.checked ? 1 : 0)} data-testid="fail" />
          応援先の検索を失敗させる
        </label>
        <button type="button" onClick={addRow}>行を追加</button>
        <button type="button" onClick={() => setVisible((v) => !v)} data-testid="toggle">
          {visible() ? '表を隠す' : '表を出す'}
        </button>
      </header>
      <p class="hint">
        セルを選んで打つと候補を絞り込めます(読みがなでも可)/ 業務の候補は「部署」で切り替わります / 応援先はサーバーから検索 /
        mode: opts={optsMode} rows={rowsMode}
      </p>
      <div class="grid-area">
        <Show when={visible()} fallback={<div class="hidden-note">表は隠れています</div>}>
          <SpreadsheetGrid
            ref={(handle) => (grid = handle)}
            rows={state.rows}
            columns={columns()}
            columnGroups={columnGroups}
            onRowsChange={onRowsChange}
            rowKeyGetter={(row) => row.id}
            height="100%"
            imeDirectInput
            fillHandle
          />
        </Show>
      </div>
      <footer class="status">
        <span data-testid="api">
          {(statsVersion(), `応援先 API: 呼び出し ${stats.calls} / 中断 ${stats.aborts} / 失敗 ${stats.failures} / 応答 ${stats.resolved}`)}
        </span>
        <span data-testid="log">{log().join(' | ')}</span>
      </footer>
    </div>
  )
}
