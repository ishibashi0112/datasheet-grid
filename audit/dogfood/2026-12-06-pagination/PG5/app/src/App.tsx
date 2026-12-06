// 予約の一覧(Solid 版)。擬似サーバーから予約を取り、店舗で絞って取り直し、ページ送りで見る。
//   ?mode=signal(既定)| store | async  行の持ち方
//   ?paging=fixed(既定)| auto          1 ページ 50 行 / 高さに合わせる
//   ?bar=default(既定)| custom | none  下部バー
//   ?theme=light | dark | auto
import { createSignal, createStore, reconcile, onSettled, onCleanup, Show, isPending, Loading, Errored, flush, untrack, type Element } from 'solid-js'
import {
  SpreadsheetGrid,
  type GridColumn,
  type GridPageInfo,
  type GridState,
  type SpreadsheetGridHandle,
  type SpreadsheetGridSlotContext,
} from '@ishibashi0112/spreadsheet-grid-solid'
import '@ishibashi0112/spreadsheet-grid-solid/style.css'
import { SHOPS, type Reservation } from './data'
import { fetchReservations, saveReservations, serverLog, type SaveRequest } from './server'

const params = new URLSearchParams(location.search)
const MODE = (params.get('mode') ?? 'signal') as 'signal' | 'store' | 'async'
const BAR = (params.get('bar') ?? 'default') as 'default' | 'custom' | 'none'
const THEME = (params.get('theme') ?? 'light') as 'light' | 'dark' | 'auto'

const columns: GridColumn<Reservation>[] = [
  { key: 'code', title: '予約番号', width: 110, pinned: 'left', filterType: 'text' },
  { key: 'date', title: '日付', width: 130, editable: true, editor: { type: 'date' }, filterType: 'dateSet' },
  { key: 'slot', title: '時間帯', width: 90, editable: true, editor: { type: 'time', picker: 'list', step: 30 } },
  { key: 'customer', title: '顧客', width: 150, editable: true, filterType: 'text' },
  {
    key: 'shop',
    title: '店舗',
    width: 110,
    editable: true,
    editor: { type: 'select', options: SHOPS.map((s) => ({ value: s, label: s })) },
    filterType: 'set',
  },
  {
    key: 'people',
    title: '人数',
    width: 80,
    align: 'right',
    editable: true,
    editor: { type: 'number', min: 1, max: 20, integer: true },
    filterType: 'number',
    aggFunc: 'sum',
  },
  { key: 'memo', title: 'メモ', width: 220, flex: 1, editable: true, filterType: 'text' },
]

// テスト用に外から見えるようにする控え
type DebugLog = {
  pageEvents: GridPageInfo[]
  rowsChanges: { at: number; count: number; changedIds: number[] }[]
  stateEvents: GridState[]
  saves: { request: SaveRequest; ok: boolean; error?: string }[]
}
const debug: DebugLog = { pageEvents: [], rowsChanges: [], stateEvents: [], saves: [] }

const STATE_KEY = 'pg5-reservations-grid'
function readSavedState(): GridState | undefined {
  const raw = sessionStorage.getItem(STATE_KEY)
  if (!raw) return undefined
  try {
    return JSON.parse(raw) as GridState
  } catch {
    return undefined
  }
}

function diffIds(prev: readonly Reservation[], next: readonly Reservation[]) {
  // store の行は proxy なので中身で比べる
  const before = new Map(prev.map((r) => [r.id, JSON.stringify(r)]))
  return next.filter((r) => before.get(r.id) !== JSON.stringify(r)).map((r) => r.id)
}

export function App() {
  const [shop, setShop] = createSignal<string | null>(null)
  const [autoPage, setAutoPage] = createSignal(params.get('paging') === 'auto')
  const [visible, setVisible] = createSignal(true)
  const [unsaved, setUnsaved] = createSignal({ rowCount: 0, cellCount: 0 })
  const [message, setMessage] = createSignal('')
  const [lastPage, setLastPage] = createSignal<GridPageInfo | null>(null)
  const [savedState, setSavedState] = createSignal<GridState | undefined>(readSavedState())
  const [searchCode, setSearchCode] = createSignal('')
  let grid: SpreadsheetGridHandle<Reservation> | undefined

  // ---- 行の持ち方 3 通り ----
  // 1) signal(ガイドの onSettled の書き方)
  const [rowsSignal, setRowsSignal] = createSignal<Reservation[]>([])
  // 2) store(Solid で気をつけることの reconcile)
  const [state, setState] = createStore<{ rows: Reservation[] }>({ rows: [] })
  const [loadingFlag, setLoadingFlag] = createSignal(true)
  let requestId = 0

  const rows = (): Reservation[] => (MODE === 'store' ? state.rows : rowsSignal())
  const setRows = (next: Reservation[]) => {
    if (MODE === 'store') {
      setState((s) => {
        reconcile(next, 'id')(s.rows)
      })
    } else {
      setRowsSignal(next)
    }
  }

  const load = async (target: string | null) => {
    const id = ++requestId
    setLoadingFlag(true)
    setMessage('')
    try {
      const data = await fetchReservations(target)
      if (id !== requestId) return // 古い応答は捨てる
      setRows(data)
    } catch (error) {
      if (id !== requestId) return
      setMessage(String((error as Error).message))
    } finally {
      if (id === requestId) setLoadingFlag(false)
    }
  }
  if (MODE !== 'async') {
    onSettled(() => {
      void load(untrack(shop))
    })
  }

  const changeShop = (value: string) => {
    const next = value === '' ? null : value
    setShop(next)
    if (MODE !== 'async') void load(next)
  }

  // ---- 保存 ----
  const [saving, setSaving] = createSignal(false)
  const save = async () => {
    if (!grid) return
    const changes = grid.getChanges()
    if (changes.rowCount === 0) return
    const request: SaveRequest = changes.rows.map(({ rowKey, columnKeys, row }) => ({
      id: Number(rowKey),
      changes: Object.fromEntries(columnKeys.map((key) => [key, row[key as keyof Reservation]])) as Partial<Reservation>,
    }))
    setSaving(true)
    try {
      await saveReservations(request)
      debug.saves.push({ request, ok: true })
      grid.markChangesSaved(changes)
      setMessage(`${request.length} 件の予約を保存しました`)
    } catch (error) {
      debug.saves.push({ request, ok: false, error: String((error as Error).message) })
      setMessage(String((error as Error).message))
    } finally {
      setSaving(false)
    }
  }

  const findReservation = () => {
    if (!grid) return
    const code = searchCode().trim()
    const target = rows().find((r) => r.code === code || String(r.id) === code)
    if (!target) {
      setMessage(`${code} は見つかりません`)
      return
    }
    const index = grid.getViewRowIndex(target.id)
    if (index < 0) {
      setMessage(`${code} は絞り込みで隠れています`)
      return
    }
    grid.selectCell(index, grid.getColIndex('customer'), { scrollIntoView: true })
    grid.focus()
  }

  const renderCustomBar = (ctx: SpreadsheetGridSlotContext<Reservation>) => (
    <div class="my-statusbar" data-testid="custom-bar">
      <span>{ctx.loading ? '読み込み中…' : ctx.derivedSummary.rowSummaryText}</span>
      <span class="spacer" />
      <button
        type="button"
        disabled={!ctx.pagination || ctx.pagination.page === 0}
        onClick={() => ctx.pagination?.setPage(ctx.pagination.page - 1)}
      >
        前へ
      </button>
      <span data-testid="custom-page">
        {(ctx.pagination?.page ?? 0) + 1} / {ctx.pagination?.pageCount ?? 1}
      </span>
      <button
        type="button"
        disabled={!ctx.pagination || ctx.pagination.page >= ctx.pagination.pageCount - 1}
        onClick={() => ctx.pagination?.setPage(ctx.pagination.page + 1)}
      >
        次へ
      </button>
    </div>
  )

  const gridProps = (rowsAccessor: () => Reservation[], loading: () => boolean, onRows: (next: Reservation[]) => void) => (
    <SpreadsheetGrid
      ref={(handle) => (grid = handle)}
      rows={rowsAccessor()}
      columns={columns}
      onRowsChange={(next) => {
        debug.rowsChanges.push({ at: Date.now(), count: next.length, changedIds: diffIds(rowsAccessor(), next) })
        onRows(next)
      }}
      rowKeyGetter={(row) => row.id}
      height="100%"
      theme={THEME}
      loading={loading()}
      pagination={autoPage() ? { autoPageSize: true } : { pageSize: 50 }}
      onPageChange={(info) => {
        debug.pageEvents.push(info)
        setLastPage(info)
      }}
      initialState={untrack(savedState)}
      onStateChange={(next) => {
        debug.stateEvents.push(next)
        sessionStorage.setItem(STATE_KEY, JSON.stringify(next))
        setSavedState(next)
      }}
      trackChanges
      onChangesChange={(summary) => setUnsaved({ rowCount: summary.rowCount, cellCount: summary.cellCount })}
      find={{ replace: true }}
      fillHandle
      totalRow
      showBottomBar={BAR !== 'none'}
      renderBottomBar={BAR === 'custom' ? renderCustomBar : undefined}
    />
  )

  // 表を外すときに状態を控える(Solid で気をつけることの onCleanup + getState())
  const WithCleanup = (props: { children: Element }) => {
    onCleanup(() => {
      const st = grid?.getState()
      ;(debug as unknown as { cleanupState: unknown }).cleanupState = st ? { page: st.page, pageSize: st.pageSize, sort: st.sort } : null
    })
    return props.children
  }

  // 3) async(createSignal(async) の行を <Loading> の中で)
  const AsyncGrid = () => {
    const [asyncRows, setAsyncRows] = createSignal<Reservation[]>(async () => fetchReservations(shop()))
    return gridProps(
      asyncRows,
      () => isPending(() => asyncRows()),
      (next) => setAsyncRows(next),
    )
  }

  ;(window as unknown as { __pg5: unknown }).__pg5 = {
    grid: () => grid,
    rows: () => rows(),
    debug,
    serverLog,
    flush,
    setShop: changeShop,
    reload: () => load(shop()),
    loadingFlag: () => loadingFlag(),
    // store の中を直接変える / 先頭に行を足す(外からの変更)
    mutate: (index: number, memo: string) =>
      MODE === 'store'
        ? setState((s) => {
            s.rows[index].memo = memo
          })
        : setRowsSignal((prev) => prev.map((r, i) => (i === index ? { ...r, memo } : r))),
    prepend: (row: Reservation) =>
      MODE === 'store'
        ? setState((s) => {
            s.rows.unshift(row)
          })
        : setRowsSignal((prev) => [row, ...prev]),
  }

  return (
    <div class="app">
      <header class="toolbar">
        <h1>予約の一覧</h1>
        <label>
          店舗
          <select
            data-testid="shop"
            value={shop() ?? ''}
            onChange={(event) => changeShop(event.currentTarget.value)}
          >
            <option value="">すべて</option>
            {SHOPS.map((s) => (
              <option value={s}>{s}</option>
            ))}
          </select>
        </label>
        <button type="button" data-testid="reload" onClick={() => void load(shop())} disabled={MODE === 'async'}>
          再読み込み
        </button>
        <label>
          <input
            type="checkbox"
            data-testid="auto-page"
            checked={autoPage()}
            onChange={(event) => setAutoPage(event.currentTarget.checked)}
          />
          高さに合わせる
        </label>
        <label>
          <input
            type="checkbox"
            data-testid="visible"
            checked={visible()}
            onChange={(event) => setVisible(event.currentTarget.checked)}
          />
          表を出す
        </label>
        <span class="spacer" />
        <input
          data-testid="search-code"
          placeholder="予約番号(R-260123)"
          value={searchCode()}
          onInput={(event) => setSearchCode(event.currentTarget.value)}
          onKeyDown={(event) => event.key === 'Enter' && findReservation()}
        />
        <button type="button" data-testid="find-btn" onClick={findReservation}>
          この予約を探す
        </button>
        <button type="button" data-testid="page2" onClick={() => grid?.setPage(1)}>
          2 ページ目
        </button>
        <button type="button" data-testid="csv-page" onClick={() => grid?.downloadCsv('reservations-page.csv', { scope: 'page' })}>
          CSV(このページ)
        </button>
        <button type="button" data-testid="revert" disabled={unsaved().rowCount === 0} onClick={() => grid?.revertChanges()}>
          取り消し
        </button>
        <button type="button" data-testid="save" disabled={unsaved().rowCount === 0 || saving()} onClick={() => void save()}>
          {saving() ? '保存中…' : `保存(${unsaved().rowCount} 件)`}
        </button>
      </header>
      <p class="status" data-testid="status">
        <span>行の持ち方: {MODE}</span>
        <span>
          ページ:{' '}
          {lastPage() ? `${lastPage()!.page + 1} / ${lastPage()!.pageCount}(${lastPage()!.pageSize} 行)` : '—'}
        </span>
        <span>未保存: {unsaved().cellCount} セル</span>
        <span role="status" data-testid="message">
          {message()}
        </span>
      </p>
      <div class="grid-area">
        <Show when={visible()}>
          {MODE === 'async' ? (
            <Errored fallback={(err) => <p class="error">読み込めませんでした: {String(err())}</p>}>
              <Loading fallback={<p class="fallback">予約を読み込んでいます…</p>}>
                <AsyncGrid />
              </Loading>
            </Errored>
          ) : (
            <WithCleanup>{gridProps(rows, loadingFlag, setRows)}</WithCleanup>
          )}
        </Show>
      </div>
    </div>
  )
}
