// PG5 の Solid 版と同じ表を React 版で(比べる用)
import { StrictMode, useCallback, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  SpreadsheetGrid,
  type GridColumn,
  type GridPageInfo,
  type GridState,
  type SpreadsheetGridHandle,
  type SpreadsheetGridSlotContext,
} from '@ishibashi0112/spreadsheet-grid'
import '@ishibashi0112/spreadsheet-grid/style.css'
import './index.css'
import { SHOPS, type Reservation } from './data'
import { fetchReservations, saveReservations, serverLog, type SaveRequest } from './server'

const params = new URLSearchParams(location.search)
const BAR = (params.get('bar') ?? 'default') as 'default' | 'custom' | 'none'
const THEME = (params.get('theme') ?? 'light') as 'light' | 'dark' | 'auto'

const columns: GridColumn<Reservation>[] = [
  { key: 'code', title: '予約番号', width: 110, pinned: 'left', filterType: 'text' },
  { key: 'date', title: '日付', width: 130, editable: true, editor: { type: 'date' }, filterType: 'dateSet' },
  { key: 'slot', title: '時間帯', width: 90, editable: true, editor: { type: 'time', picker: 'list', step: 30 } },
  { key: 'customer', title: '顧客', width: 150, editable: true, filterType: 'text' },
  { key: 'shop', title: '店舗', width: 110, editable: true, editor: { type: 'select', options: SHOPS.map((s) => ({ value: s, label: s })) }, filterType: 'set' },
  { key: 'people', title: '人数', width: 80, align: 'right', editable: true, editor: { type: 'number', min: 1, max: 20, integer: true }, filterType: 'number', aggFunc: 'sum' },
  { key: 'memo', title: 'メモ', width: 220, flex: 1, editable: true, filterType: 'text' },
]

const debug = { pageEvents: [] as GridPageInfo[], rowsChanges: [] as { at: number; count: number; changedIds: number[] }[], stateEvents: [] as GridState[], saves: [] as unknown[] }
const STATE_KEY = 'pg5-reservations-grid'
const readSavedState = (): GridState | undefined => {
  const raw = sessionStorage.getItem(STATE_KEY)
  return raw ? (JSON.parse(raw) as GridState) : undefined
}
const rowKeyGetter = (row: Reservation) => row.id

function App() {
  const [rows, setRows] = useState<Reservation[]>([])
  const [loading, setLoading] = useState(true)
  const [shop, setShop] = useState<string | null>(null)
  const [autoPage, setAutoPage] = useState(params.get('paging') === 'auto')
  const [visible, setVisible] = useState(true)
  const [unsaved, setUnsaved] = useState(0)
  const [message, setMessage] = useState('')
  const [lastPage, setLastPage] = useState<GridPageInfo | null>(null)
  const gridRef = useRef<SpreadsheetGridHandle<Reservation>>(null)
  const requestId = useRef(0)
  const rowsRef = useRef(rows)
  rowsRef.current = rows

  const load = useCallback(async (target: string | null) => {
    const id = ++requestId.current
    setLoading(true)
    try {
      const data = await fetchReservations(target)
      if (id !== requestId.current) return
      setRows(data)
    } catch (e) {
      if (id === requestId.current) setMessage(String((e as Error).message))
    } finally {
      if (id === requestId.current) setLoading(false)
    }
  }, [])
  useEffect(() => {
    void load(null)
  }, [load])

  const save = async () => {
    const grid = gridRef.current
    if (!grid) return
    const changes = grid.getChanges()
    if (changes.rowCount === 0) return
    const request: SaveRequest = changes.rows.map(({ rowKey, columnKeys, row }) => ({
      id: Number(rowKey),
      changes: Object.fromEntries(columnKeys.map((k) => [k, row[k as keyof Reservation]])) as Partial<Reservation>,
    }))
    try {
      await saveReservations(request)
      grid.markChangesSaved(changes)
      setMessage(`${request.length} 件の予約を保存しました`)
    } catch (e) {
      setMessage(String((e as Error).message))
    }
  }

  ;(window as unknown as { __pg5: unknown }).__pg5 = {
    grid: () => gridRef.current,
    rows: () => rowsRef.current,
    debug,
    serverLog,
    reload: () => load(shop),
    loadingFlag: () => loading,
  }

  const renderCustomBar = (ctx: SpreadsheetGridSlotContext<Reservation>) => (
    <div className="my-statusbar" data-testid="custom-bar">
      <span>{ctx.loading ? '読み込み中…' : ctx.derivedSummary.rowSummaryText}</span>
      <span className="spacer" />
      <button type="button" disabled={!ctx.pagination || ctx.pagination.page === 0} onClick={() => ctx.pagination?.setPage(ctx.pagination.page - 1)}>前へ</button>
      <span data-testid="custom-page">{(ctx.pagination?.page ?? 0) + 1} / {ctx.pagination?.pageCount ?? 1}</span>
      <button type="button" disabled={!ctx.pagination || ctx.pagination.page >= ctx.pagination.pageCount - 1} onClick={() => ctx.pagination?.setPage(ctx.pagination.page + 1)}>次へ</button>
    </div>
  )

  return (
    <div className="app">
      <header className="toolbar">
        <h1>予約の一覧(React)</h1>
        <label>
          店舗
          <select data-testid="shop" value={shop ?? ''} onChange={(e) => { const v = e.currentTarget.value || null; setShop(v); void load(v) }}>
            <option value="">すべて</option>
            {SHOPS.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
        <button type="button" data-testid="reload" onClick={() => void load(shop)}>再読み込み</button>
        <label><input type="checkbox" data-testid="auto-page" checked={autoPage} onChange={(e) => setAutoPage(e.currentTarget.checked)} />高さに合わせる</label>
        <label><input type="checkbox" data-testid="visible" checked={visible} onChange={(e) => setVisible(e.currentTarget.checked)} />表を出す</label>
        <span className="spacer" />
        <button type="button" data-testid="save" disabled={unsaved === 0} onClick={() => void save()}>保存({unsaved} 件)</button>
      </header>
      <p className="status" data-testid="status">
        <span>ページ: {lastPage ? `${lastPage.page + 1} / ${lastPage.pageCount}(${lastPage.pageSize} 行)` : '—'}</span>
        <span role="status" data-testid="message">{message}</span>
      </p>
      <div className="grid-area">
        {visible && (
          <SpreadsheetGrid
            ref={gridRef}
            rows={rows}
            columns={columns}
            onRowsChange={(next) => {
              const before = new Map(rowsRef.current.map((r) => [r.id, r]))
              debug.rowsChanges.push({ at: Date.now(), count: next.length, changedIds: next.filter((r) => before.get(r.id) !== r).map((r) => r.id) })
              setRows(next)
            }}
            rowKeyGetter={rowKeyGetter}
            height="100%"
            theme={THEME}
            loading={loading}
            pagination={autoPage ? { autoPageSize: true } : { pageSize: 50 }}
            onPageChange={(info) => { debug.pageEvents.push(info); setLastPage(info) }}
            initialState={readSavedState()}
            onStateChange={(next) => { debug.stateEvents.push(next); sessionStorage.setItem(STATE_KEY, JSON.stringify(next)) }}
            trackChanges
            onChangesChange={(s) => setUnsaved(s.rowCount)}
            find={{ replace: true }}
            fillHandle
            totalRow
            showBottomBar={BAR !== 'none'}
            renderBottomBar={BAR === 'custom' ? renderCustomBar : undefined}
          />
        )}
      </div>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
