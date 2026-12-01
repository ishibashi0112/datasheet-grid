// シフト表(職員 300 人 × 12 月の 31 日)。直したセルを変更の追跡で控え、「保存」で擬似サーバーへ送る。
//   行の持ち方は URL の ?rows=signal(既定)/ store / store-reconcile で切り替える。
import { Show, createSignal, createStore, onSettled, reconcile } from 'solid-js'
import {
  SpreadsheetGrid,
  type GridColumn,
  type GridColumnGroup,
  type GridContextMenuItem,
  type GridContextMenuParams,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid-solid'
import '@ishibashi0112/spreadsheet-grid-solid/style.css'
import {
  DAYS,
  DEPTS,
  EMPLOYMENTS,
  SHIFT_CODES,
  SHIFT_LABELS,
  createStaffList,
  weekdayOf,
  type ShiftCode,
  type Staff,
} from './data'
import { fakeServer, serverLog, type FailMode, type SavePayload } from './server'

const toOptions = (values: readonly string[]) => values.map((value) => ({ value, label: value }))
const shiftOptions = SHIFT_CODES.map((code) => ({ value: code, label: SHIFT_LABELS[code] }))

const countShift = (row: Staff, codes: readonly ShiftCode[]) =>
  DAYS.reduce((n, day) => (codes.includes(row[`d${day}`] as ShiftCode) ? n + 1 : n), 0)

const dayColumns: GridColumn<Staff>[] = DAYS.map((day) => {
  const weekday = weekdayOf(day)
  return {
    key: `d${day}`,
    title: `${day}(${weekday})`,
    width: 58,
    align: 'center',
    editable: true,
    editor: { type: 'select', options: shiftOptions, clipboard: 'label' },
    valueFormatter: ({ value }) => (value ? (SHIFT_LABELS[value as ShiftCode] ?? String(value)) : ''),
    conditionalFormat: { chips: { N: 'critical', A: 'warning', P: 'good' } },
    filterType: 'set',
    // 合計行: その日の夜勤の人数
    aggFunc: ({ values }) => `夜${values.filter((v) => v === 'N').length}`,
  } satisfies GridColumn<Staff>
})

const columns: GridColumn<Staff>[] = [
  { key: 'code', title: '職員番号', width: 92, pinned: 'left', editable: false, filterType: 'text' },
  {
    key: 'name',
    title: '氏名',
    width: 120,
    pinned: 'left',
    editable: true,
    filterType: 'text',
    validate: ({ value }) => (String(value ?? '').trim() === '' ? '氏名を入力してください' : true),
  },
  { key: 'dept', title: '部署', width: 110, editable: true, editor: { type: 'select', options: toOptions(DEPTS) }, filterType: 'set' },
  {
    key: 'employment',
    title: '雇用',
    width: 76,
    editable: true,
    editor: { type: 'select', options: toOptions(EMPLOYMENTS) },
    filterType: 'set',
  },
  { key: 'nightOk', title: '夜勤可', width: 64, align: 'center', editable: true, editor: { type: 'checkbox' } },
  ...dayColumns,
  {
    key: 'workDays',
    title: '出勤',
    width: 60,
    align: 'right',
    getValue: (row) => countShift(row, ['D', 'E', 'L', 'N']),
    editable: false,
    pinned: 'right',
  },
  {
    key: 'nights',
    title: '夜勤',
    width: 60,
    align: 'right',
    getValue: (row) => countShift(row, ['N']),
    editable: false,
    pinned: 'right',
  },
  { key: 'note', title: '備考', width: 140, editable: true, filterType: 'text' },
]

const columnGroups: GridColumnGroup[] = [
  { key: 'basic', title: '職員', children: ['dept', 'employment', 'nightOk'] },
  ...[0, 1, 2, 3, 4].map((week) => ({
    key: `w${week + 1}`,
    title: `第${week + 1}週`,
    children: DAYS.slice(week * 7, week * 7 + 7).map((day) => `d${day}`),
  })),
]

type RowsMode = 'signal' | 'store' | 'store-reconcile'

export function App() {
  const params = new URLSearchParams(location.search)
  const mode: RowsMode = (['store', 'store-reconcile'] as const).find((m) => m === params.get('rows')) ?? 'signal'
  const count = Number(params.get('count') ?? 300)
  const initial = createStaffList(count)
  fakeServer.seed(initial)

  // 行の持ち方(signal / store)
  let rows: () => Staff[]
  let receiveRows: (next: Staff[]) => void
  let externalUpdate: (apply: (row: Staff, index: number) => Partial<Staff> | null) => void
  let addRowExternal: (row: Staff) => void
  if (mode === 'signal') {
    const [rowsSignal, setRowsSignal] = createSignal(initial)
    rows = rowsSignal
    receiveRows = (next) => setRowsSignal(next)
    addRowExternal = (row) => setRowsSignal((prev) => [row, ...prev])
    externalUpdate = (apply) =>
      setRowsSignal((prev) =>
        prev.map((row, index) => {
          const patch = apply(row, index)
          return patch ? ({ ...row, ...patch } as Staff) : row
        }),
      )
  } else {
    const [state, setState] = createStore({ rows: initial })
    rows = () => state.rows
    receiveRows =
      mode === 'store'
        ? (next) =>
            setState((s) => {
              s.rows = next
            })
        : (next) =>
            setState((s) => {
              reconcile(next, 'id')(s.rows)
            })
    addRowExternal = (row) =>
      setState((s) => {
        s.rows.unshift(row)
      })
    // store の中を直接書き換える(ほかの人の変更が届いた、という想定)
    externalUpdate = (apply) =>
      setState((s) => {
        s.rows.forEach((row, index) => {
          const patch = apply(row, index)
          if (patch) Object.assign(row, patch)
        })
      })
  }

  let grid: SpreadsheetGridHandle<Staff> | undefined
  const [track, setTrack] = createSignal(params.get('track') !== '0')
  const [visible, setVisible] = createSignal(true)
  const [unsaved, setUnsaved] = createSignal({ rowCount: 0, cellCount: 0 })
  const [saving, setSaving] = createSignal(false)
  const [message, setMessage] = createSignal('')
  const initialFailMode = (params.get('fail') as FailMode) ?? 'random'
  const [failMode, setFailMode] = createSignal<FailMode>(initialFailMode)
  const [undoState, setUndoState] = createSignal({ canUndo: false, canRedo: false })
  // 備考の列: 出す / 隠す(visible: false)/ columns から外す
  const [noteMode, setNoteMode] = createSignal<'show' | 'hide' | 'remove'>('show')
  const gridColumns = () => {
    const m = noteMode()
    if (m === 'show') return columns
    if (m === 'remove') return columns.filter((c) => c.key !== 'note')
    return columns.map((c) => (c.key === 'note' ? { ...c, visible: false } : c))
  }
  fakeServer.setFailMode(initialFailMode)

  const save = async () => {
    if (!grid) return
    const invalid = grid.getInvalidCells()
    if (invalid.length > 0) {
      const first = invalid[0]
      const viewRow = grid.getViewRowIndex(first.rowKey)
      const col = grid.getColIndex(first.columnKey)
      if (viewRow != null && col != null && viewRow >= 0 && col >= 0) {
        grid.selectCell(viewRow, col)
        grid.scrollToCell(viewRow, col)
      }
      setMessage(`入力に誤りがあります(${invalid.length} 件): ${invalid[0].message}`)
      return
    }
    const changes = grid.getChanges()
    if (changes.rowCount === 0) {
      setMessage('保存する変更はありません')
      return
    }
    const payload: SavePayload = changes.rows.map(({ rowKey, columnKeys, row }) => ({
      id: Number(rowKey),
      changes: Object.fromEntries(columnKeys.map((key) => [key, row[key as keyof Staff]])) as Partial<Staff>,
    }))
    setSaving(true)
    setMessage(`保存中…(${changes.rowCount} 人・${changes.cellCount} セル)`)
    try {
      await fakeServer.save(payload)
      grid?.markChangesSaved(changes)
      setMessage(`保存しました(${changes.rowCount} 人・${changes.cellCount} セル)`)
    } catch (error) {
      setMessage(`保存に失敗しました: ${(error as Error).message}`)
    } finally {
      setSaving(false)
    }
  }

  const pullOthers = () => {
    // ほかの人が部署を直した / 3 日の勤務を変えた、という想定
    externalUpdate((row, index) => (index % 10 === 0 ? { dept: DEPTS[(DEPTS.indexOf(row.dept) + 1) % DEPTS.length], d3: 'O' } : null))
    setMessage('ほかの人の変更を取り込みました(10 人に 1 人: 部署と 3 日)')
  }

  onSettled(() => {
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (unsaved().rowCount > 0) event.preventDefault()
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  })

  // 点検用(コンソールから触れるように)
  Object.assign(window, {
    __app: {
      get grid() {
        return grid
      },
      rows: () => rows(),
      setTrack,
      setVisible,
      setNoteMode,
      addRowExternal,
      pullOthers,
      externalUpdate,
      save,
      fakeServer,
      serverLog,
      mode,
    },
  })

  const contextMenuItems = (params: GridContextMenuParams<Staff>) => {
    const items: GridContextMenuItem[] = [...(params.revertItems ?? [])]
    if (items.length > 0) items.push({ kind: 'separator', id: 'sep-revert' })
    const target = params.target
    if (target.type === 'cell' && target.column.key.startsWith('d')) {
      const key = target.column.key as keyof Staff
      const rowKey = target.rowKey
      items.push({
        id: 'set-off',
        label: 'この日を休みにする',
        onSelect: () =>
          grid?.applyRows((prev) => prev.map((row) => (row.id === rowKey ? ({ ...row, [key]: 'O' } as Staff) : row))),
      })
    }
    items.push({
      id: 'copy-code',
      label: '職員番号をコピー',
      onSelect: () => void navigator.clipboard?.writeText(target.row ? (target.row as Staff).code : ''),
    })
    return items
  }

  return (
    <div class="app">
      <header class="toolbar">
        <h1>12 月 シフト表</h1>
        <span class="mode">行: {mode}</span>
        <label>
          <input type="checkbox" checked={track()} onChange={(e) => setTrack(e.currentTarget.checked)} /> 変更の追跡
        </label>
        <label>
          <input type="checkbox" checked={visible()} onChange={(e) => setVisible(e.currentTarget.checked)} /> 表を表示
        </label>
        <button type="button" class="primary" disabled={saving() || unsaved().rowCount === 0} onClick={() => void save()}>
          {saving() ? '保存中…' : `保存(${unsaved().rowCount} 人)`}
        </button>
        <button type="button" disabled={unsaved().rowCount === 0} onClick={() => grid?.revertChanges()}>
          すべて取り消す
        </button>
        <button type="button" disabled={!undoState().canUndo} onClick={() => grid?.undo()}>
          元に戻す
        </button>
        <button type="button" disabled={!undoState().canRedo} onClick={() => grid?.redo()}>
          やり直す
        </button>
        <button type="button" onClick={pullOthers}>
          ほかの人の変更を取り込む
        </button>
        <label>
          備考の列:
          <select class="note-mode" value={noteMode()} onChange={(e) => setNoteMode(e.currentTarget.value as 'show' | 'hide' | 'remove')}>
            <option value="show">出す</option>
            <option value="hide">隠す</option>
            <option value="remove">外す</option>
          </select>
        </label>
        <label>
          保存の失敗:
          <select
            class="fail-mode"
            value={failMode()}
            onChange={(e) => {
              const next = e.currentTarget.value as FailMode
              setFailMode(next)
              fakeServer.setFailMode(next)
            }}
          >
            <option value="none">しない</option>
            <option value="random">ときどき(20%)</option>
            <option value="always">いつも</option>
          </select>
        </label>
      </header>
      <p class="message" role="status">
        {message()}
      </p>
      <div class="grid-area">
        <Show when={visible()} fallback={<p class="hidden-note">表を隠しています</p>}>
          <SpreadsheetGrid
            ref={(handle) => (grid = handle)}
            rows={rows()}
            columns={gridColumns()}
            columnGroups={columnGroups}
            onRowsChange={(next) => {
              const w = window as unknown as { __onRows?: (n: Staff[]) => void; __reject?: boolean; __copy?: boolean }
              w.__onRows?.(next)
              if (w.__reject) return // 点検用: 親が受け取らない
              receiveRows(w.__copy ? next.map((r) => ({ ...r })) : next)
            }}
            rowKeyGetter={(row) => row.id}
            height="100%"
            theme={params.get('theme') === 'dark' ? 'dark' : 'auto'}
            density="compact"
            fillHandle
            find
            totalRow={{ label: '夜勤の人数' }}
            enableContextMenu
            getContextMenuItems={contextMenuItems}
            trackChanges={track()}
            onChangesChange={(summary) => setUnsaved(summary)}
            onUndoRedoStateChange={(state) => setUndoState(state)}
            renderBottomBar={
              params.get('bar') === 'custom'
                ? (ctx) => (
                    <div class="mybar">
                      <span class="mybar-rows">{ctx.derivedSummary.rowSummaryText}</span>
                      <span class="mybar-unsaved">
                        {ctx.unsavedChanges
                          ? `未保存 ${ctx.unsavedChanges.rowCount} 人・${ctx.unsavedChanges.cellCount} 枠`
                          : '変更の追跡なし'}
                      </span>
                    </div>
                  )
                : undefined
            }
          />
        </Show>
      </div>
    </div>
  )
}
