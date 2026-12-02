// 会議室の予約(5,000 行)。行は signal か store で持つ(URL の ?rows=store で store)。
import { createSignal, createStore, reconcile, snapshot, Show, onCleanup } from 'solid-js'
import {
  SpreadsheetGrid,
  type GridChanges,
  type GridState,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid-solid'
import '@ishibashi0112/spreadsheet-grid-solid/style.css'
import { columns } from './columns'
import { createBookings, createEmptyBooking, EQUIPMENT_OPTIONS, GUEST_OPTIONS, PEOPLE_OPTIONS, type Booking } from './data'
import { saveBookings } from './fakeServer'

const params = new URLSearchParams(location.search)
const MODE = params.get('rows') === 'store' ? 'store' : 'signal'
const COUNT = Number(params.get('count') ?? 5000)

declare global {
  interface Window {
    __grid?: SpreadsheetGridHandle<Booking>
    __rows: () => Booking[]
    __rowsChangeLog: { count: number; at: number }[]
    __changesLog: unknown[]
    __setVisible: (v: boolean) => void
    __savedState?: GridState
  }
}
window.__rowsChangeLog = []
// テストから候補の名前を引くため
;(window as unknown as { __options: unknown }).__options = { people: PEOPLE_OPTIONS, equipment: EQUIPMENT_OPTIONS, guest: GUEST_OPTIONS }
window.__changesLog = []

type GridAreaProps = {
  rows: Booking[]
  onRowsChange: (next: Booking[]) => void
  setHandle: (h: SpreadsheetGridHandle<Booking> | undefined) => void
  onCounts: (c: { rowCount: number; cellCount: number; addedCount?: number; removedCount?: number }) => void
  initialState: GridState | undefined
  onSaveState: (s: GridState) => void
}

// グリッドを包む部品(<Show> で外したときに状態を残す)
function GridArea(props: GridAreaProps) {
  let grid: SpreadsheetGridHandle<Booking> | undefined
  onCleanup(() => {
    if (grid) props.onSaveState(grid.getState())
    props.setHandle(undefined)
  })
  return (
    <SpreadsheetGrid
      ref={(handle) => {
        grid = handle
        props.setHandle(handle)
      }}
      rows={props.rows}
      columns={columns}
      onRowsChange={(next) => props.onRowsChange(next)}
      rowKeyGetter={(row) => row.id}
      createRow={() => createEmptyBooking()}
      newRow={{ placeholder: '件名を入力して予約を追加' }}
      trackChanges={{ rows: true }}
      onChangesChange={(summary) => props.onCounts(summary)}
      initialState={props.initialState}
      height="100%"
      theme="auto"
      fillHandle
      find
      excelShortcuts
    />
  )
}

export function App() {
  const initial = createBookings(COUNT)
  // signal で持つ版
  const [rowsSignal, setRowsSignal] = createSignal<Booking[]>(initial)
  // store で持つ版
  const [state, setState] = createStore<{ rows: Booking[] }>({ rows: MODE === 'store' ? initial : [] })

  const rows = () => (MODE === 'store' ? state.rows : rowsSignal())
  const setRows = (next: Booking[]) => {
    window.__rowsChangeLog.push({ count: next.length, at: Date.now() })
    if (MODE === 'store') {
      setState((s) => {
        reconcile(next, 'id')(s.rows)
      })
    } else {
      setRowsSignal(next)
    }
  }
  ;(window as unknown as { __setState: unknown }).__setState = setState
  ;(window as unknown as { __setRowsSignal: unknown }).__setRowsSignal = setRowsSignal
  window.__rows = () => (MODE === 'store' ? snapshot(state.rows) : rowsSignal())

  const [handle, setHandle] = createSignal<SpreadsheetGridHandle<Booking> | undefined>(undefined)
  const [visible, setVisible] = createSignal(true)
  window.__setVisible = setVisible
  const [counts, setCounts] = createSignal({ rowCount: 0, cellCount: 0, addedCount: 0, removedCount: 0 })
  const [saving, setSaving] = createSignal(false)
  const [message, setMessage] = createSignal<{ text: string; error?: boolean } | null>(null)
  let savedState: GridState | undefined

  const save = async () => {
    const grid = handle()
    if (!grid) return
    if (grid.getInvalidCells().length > 0) {
      setMessage({ text: '入力エラーのあるセルがあります', error: true })
      return
    }
    const changes: GridChanges<Booking> = grid.getChanges()
    window.__changesLog.push(JSON.parse(JSON.stringify(changes)))
    if (changes.rowCount === 0 && !changes.addedCount && !changes.removedCount) {
      setMessage({ text: '保存する変更はありません' })
      return
    }
    setSaving(true)
    setMessage({ text: '保存しています…' })
    try {
      const result = await saveBookings({
        insert: changes.added?.map(({ row }) => row) ?? [],
        update: changes.rows.map(({ rowKey, columnKeys, row }) => ({ id: String(rowKey), columnKeys, row })),
        delete: changes.removed?.map(({ rowKey }) => String(rowKey)) ?? [],
      })
      grid.markChangesSaved(changes)
      setMessage({ text: `${result.saved} 件を保存しました` })
    } catch (error) {
      setMessage({ text: `保存に失敗しました: ${(error as Error).message}`, error: true })
    } finally {
      setSaving(false)
    }
  }

  const removeSelected = () => {
    const grid = handle()
    if (!grid) return
    const selected = new Set(grid.getSelectedRows().map((r) => r.id))
    if (selected.size === 0) return
    grid.applyRows((current) => current.filter((r) => !selected.has(r.id)))
  }

  const unsavedTotal = () => counts().rowCount + (counts().addedCount ?? 0) + (counts().removedCount ?? 0)

  return (
    <div class="app">
      <header class="toolbar">
        <h1>会議室の予約({MODE === 'store' ? 'store' : 'signal'})</h1>
        <button type="button" disabled={saving() || unsavedTotal() === 0} onClick={() => void save()}>
          保存
        </button>
        <button type="button" onClick={removeSelected}>
          選んだ行を消す
        </button>
        <button type="button" onClick={() => handle()?.revertChanges()}>
          変更を取り消す
        </button>
        <button type="button" onClick={() => handle()?.downloadCsv('bookings.csv')}>
          CSV
        </button>
        <button type="button" data-testid="toggle" onClick={() => setVisible((v) => !v)}>
          {visible() ? '表を隠す' : '表を出す'}
        </button>
        <input data-testid="memo" placeholder="メモ" />
        <span class="status">
          未保存 {counts().rowCount} 行・{counts().cellCount} セル・追加 {counts().addedCount ?? 0}・削除{' '}
          {counts().removedCount ?? 0}
        </span>
        <Show when={message()}>
          {(m) => <span class={m().error ? 'status error' : 'status'}>{m().text}</span>}
        </Show>
      </header>
      <div class="grid-area">
        <Show when={visible()}>
          <GridArea
            rows={rows()}
            onRowsChange={setRows}
            setHandle={(h) => {
              setHandle(() => h)
              window.__grid = h
            }}
            onCounts={(c) =>
              setCounts({
                rowCount: c.rowCount,
                cellCount: c.cellCount,
                addedCount: c.addedCount ?? 0,
                removedCount: c.removedCount ?? 0,
              })
            }
            initialState={savedState}
            onSaveState={(s) => {
              savedState = s
              window.__savedState = s
            }}
          />
        </Show>
      </div>
    </div>
  )
}
