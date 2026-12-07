import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import {
  SpreadsheetGrid,
  numberFormatter,
  type GridColumn,
  type GridFilterState,
  type GridState,
  type ServerSideDataSource,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid'
import { GridAskBar } from '@ishibashi0112/spreadsheet-grid/ai'
import '@ishibashi0112/spreadsheet-grid/style.css'
import { OWNERS, PREFECTURES, RANKS, TOTAL_CUSTOMERS, type Customer } from './data'
import { buildSql, distinctCities, fetchCustomers, rawCustomers, requestLog, saveCustomers, settings, subscribeLog } from './fakeServer'
import { ANSWERS, ask, askLog } from './fakeAi'

const toOptions = (values: readonly string[]) => values.map((value) => ({ value, label: value }))

const dataSource: ServerSideDataSource<Customer> = {
  getRows: ({ startIndex, endIndex, query, signal }) => fetchCustomers({ startIndex, endIndex, query, signal }),
  updateRows: async ({ updates }) => {
    await saveCustomers(updates.map((u) => u.row))
  },
  initialRowCount: TOTAL_CUSTOMERS,
}

const yen = numberFormatter()

const columns: GridColumn<Customer>[] = [
  { key: 'code', title: '顧客コード', width: 120, pinned: 'left', filterType: 'text' },
  { key: 'name', title: '顧客名', width: 180, filterType: 'text', editable: true },
  { key: 'kana', title: 'フリガナ', width: 170, filterType: 'text', headerFilter: { operators: false } },
  { key: 'prefecture', title: '都道府県', width: 110, filterType: 'set', filterOptions: toOptions(PREFECTURES) },
  { key: 'city', title: '市区町村', width: 120, filterType: 'textSet' },
  {
    key: 'rank',
    title: 'ランク',
    width: 80,
    filterType: 'select',
    filterOptions: toOptions(RANKS),
    editable: true,
    editor: { type: 'select', options: toOptions(RANKS) },
  },
  { key: 'sales', title: '年間売上', width: 130, align: 'right', filterType: 'numberSet', valueFormatter: yen, editable: true, editor: { type: 'number', min: 0 } },
  { key: 'orderCount', title: '注文回数', width: 100, align: 'right', filterType: 'number' },
  { key: 'lastOrder', title: '最終注文日', width: 130, filterType: 'dateSet' },
  { key: 'registeredAt', title: '登録日', width: 120, filterType: 'date' },
  { key: 'email', title: 'メール', width: 220, filterType: 'text' },
  {
    key: 'owner',
    title: '担当者',
    width: 110,
    filterType: 'custom',
    // サーバーで絞るので画面側の filterFn は使われない(clientSide の写しのために書いておく)
    filterFn: (row, filter) => {
      const v = String((filter as { value?: unknown }).value ?? '').replace(/\s+/g, '')
      return row.owner.replace(/\s+/g, '').includes(v)
    },
  },
  { key: 'memo', title: 'メモ', width: 160, editable: true },
]

const STORAGE_KEY = 'hf4-saved-view'

declare global {
  interface Window {
    __hf4?: Record<string, unknown>
  }
}

export function App() {
  const gridRef = useRef<SpreadsheetGridHandle<Customer>>(null)
  const [refetch, setRefetch] = useState<'skeleton' | 'keep'>(() => (new URLSearchParams(location.search).get('keep') ? 'keep' : 'skeleton'))
  const [fail, setFail] = useState(() => new URLSearchParams(location.search).get('nofail') === null)
  const [filters, setFilters] = useState<GridFilterState | null>(null)
  const [message, setMessage] = useState('')
  const filterLog = useRef<{ at: number; filters: GridFilterState }[]>([])
  const log = useSyncExternalStore(subscribeLog, () => requestLog.length + ':' + requestLog.filter((r) => r.status !== 'pending').length)

  useEffect(() => {
    settings.failRate = fail ? 0.1 : 0
    settings.saveFailRate = fail ? 0.1 : 0
  }, [fail])

  useEffect(() => {
    window.__hf4 = { gridRef, rawCustomers, requestLog, filterLog: filterLog.current, askLog, settings, buildSql, ANSWERS }
  }, [])

  const last = requestLog[requestLog.length - 1]
  const lastOk = [...requestLog].reverse().find((r) => r.status === 'ok')
  const getFilterOptions = useCallback(
    async ({ columnKey, columnFilters, signal }: { columnKey: string; columnFilters: GridFilterState['columnFilters']; signal: AbortSignal }) => {
      if (columnKey === 'city') return distinctCities(columnFilters, signal)
      return { options: [] }
    },
    [],
  )

  const saveView = () => {
    const state = gridRef.current?.getState()
    if (!state) return
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    setMessage(`表示を保存しました(列の条件 ${Object.keys(state.filters.columnFilters).length} 件)`)
  }
  const loadView = () => {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      setMessage('保存した表示がありません')
      return
    }
    gridRef.current?.applyState(JSON.parse(raw) as GridState)
    setMessage('保存した表示を呼び出しました')
  }
  const clearAll = () => {
    gridRef.current?.applyState({ filters: { globalText: '', columnFilters: {} } })
  }

  const exampleTexts = useMemo(() => Object.keys(ANSWERS), [])

  return (
    <div className="app">
      <header className="toolbar">
        <h1>顧客検索</h1>
        <label>
          取り直しの見せ方
          <select value={refetch} onChange={(e) => setRefetch(e.target.value as 'skeleton' | 'keep')} data-testid="refetch">
            <option value="skeleton">読み込み中の行(既定)</option>
            <option value="keep">前の行を薄く(keep)</option>
          </select>
        </label>
        <label>
          <input type="checkbox" checked={fail} onChange={(e) => setFail(e.target.checked)} data-testid="fail" />
          10 回に 1 回失敗させる
        </label>
        <button onClick={saveView} data-testid="save-view">表示を保存</button>
        <button onClick={loadView} data-testid="load-view">表示を呼び出す</button>
        <button onClick={clearAll} data-testid="clear-all">条件を全部外す</button>
        <input placeholder="メモ(グリッドの外の入力欄)" data-testid="outside-input" />
        <span className="message" data-testid="message">{message}</span>
      </header>
      <GridAskBar grid={gridRef} columns={columns} ask={ask} examples={exampleTexts} columnHints={{ sales: '円', orderCount: '回' }} />
      <div className="main">
        <div className="grid-area">
          <SpreadsheetGrid
            ref={gridRef}
            dataSource={dataSource}
            columns={columns}
            rowKeyGetter={(row) => row.id}
            height="100%"
            headerFilters={new URLSearchParams(location.search).get('ops') === '0' ? true : { operators: true }}
            filterConditions={2}
            serverSideRefetch={refetch}
            showFilterChipBar
            getFilterOptions={getFilterOptions}
            onFiltersChange={(next) => {
              filterLog.current.push({ at: performance.now(), filters: next })
              setFilters(next)
            }}
          />
        </div>
        <aside className="side">
          <h2>サーバーへ届いた条件</h2>
          <div className="stat" data-testid="req-stat">
            問い合わせ {requestLog.length} 回(失敗 {requestLog.filter((r) => r.status === 'error').length} / 取り消し{' '}
            {requestLog.filter((r) => r.status === 'aborted').length})<span hidden>{log}</span>
          </div>
          <div className="stat" data-testid="total">該当 {lastOk?.total ?? '—'} 件</div>
          <pre className="sql" data-testid="sql">{last?.sql ?? '(まだ問い合わせていません)'}</pre>
          <h2>onFiltersChange</h2>
          <pre className="json" data-testid="filters-json">{filters ? JSON.stringify(filters.columnFilters, null, 1) : '—'}</pre>
          <div className="stat">担当者: {OWNERS.join('、')}</div>
        </aside>
      </div>
    </div>
  )
}
