// 当番の申し送り(20,000 行)。行は signal か store で持つ(?rows=store)。
import { createSignal, createStore, reconcile, Show, onSettled } from 'solid-js'
import {
  SpreadsheetGrid,
  type ColumnFilterValue,
  type GridFilterState,
  type GridState,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid-solid'
import '@ishibashi0112/spreadsheet-grid-solid/style.css'
import { columns as initialColumns } from './columns'
import type { Handover } from './data'
import { fetchHandovers, saveHandovers } from './server'

const params = new URLSearchParams(location.search)
const useStore = params.get('rows') === 'store'
const VIEW_KEY = 'hf5-saved-view'

declare global {
  interface Window {
    __grid?: SpreadsheetGridHandle<Handover>
    __filtersLog: GridFilterState[]
    __rowsChangeCount: number
  }
}
window.__filtersLog = []
window.__rowsChangeCount = 0

export function App() {
  // 行の持ち方: signal か store
  const [rowsSignal, setRowsSignal] = createSignal<Handover[]>([])
  const [state, setState] = createStore<{ rows: Handover[] }>({ rows: [] })
  const rows = () => (useStore ? state.rows : rowsSignal())
  const setRows = (next: Handover[]) => {
    window.__rowsChangeCount++
    if (useStore) setState((s) => { reconcile(next, 'id')(s.rows) })
    else setRowsSignal(next)
  }

  const [loading, setLoading] = createSignal(true)
  const [loadError, setLoadError] = createSignal('')
  const [message, setMessage] = createSignal('')
  const [visible, setVisible] = createSignal(true)
  const [filtersText, setFiltersText] = createSignal('(条件なし)')
  const [dragLive, setDragLive] = createSignal(params.get('drag') === 'live')
  const [columns, setColumns] = createSignal(initialColumns)
  let grid: SpreadsheetGridHandle<Handover> | undefined

  const load = async () => {
    setLoading(true)
    setLoadError('')
    try {
      const data = await fetchHandovers()
      setRows(data)
    } catch (e) {
      setLoadError((e as Error).message)
    } finally {
      setLoading(false)
    }
  }
  onSettled(() => {
    void load()
  })

  const save = async () => {
    if (!grid) return
    const changes = grid.getChanges()
    if (changes.rowCount === 0) {
      setMessage('保存する変更はありません')
      return
    }
    setMessage(`${changes.rows.length} 行を保存中…`)
    try {
      await saveHandovers(changes.rows.map((c) => c.row))
      grid.markChangesSaved(changes)
      setMessage(`${changes.rows.length} 行を保存しました`)
    } catch (e) {
      setMessage((e as Error).message)
    }
  }

  const saveView = () => {
    if (!grid) return
    localStorage.setItem(VIEW_KEY, JSON.stringify(grid.getState()))
    setMessage('表示を保存しました')
  }
  const restoreView = () => {
    const raw = localStorage.getItem(VIEW_KEY)
    if (!raw || !grid) return setMessage('保存した表示がありません')
    grid.applyState(JSON.parse(raw) as GridState)
    setMessage('表示を戻しました')
  }
  // 件数 = 3 未満 または 20 以上(2 つ目の条件)を ref の applyState で入れる
  const applyTwoConditions = () => {
    const count: ColumnFilterValue = {
      kind: 'numberSet',
      condition: { mode: 'comparison', operator: '<', value: 3 },
      set: null,
      second: { join: 'or', condition: { mode: 'comparison', operator: '>=', value: 20 } },
    }
    grid?.applyState({ filters: { columnFilters: { ...grid.getState().filters.columnFilters, count } } })
  }

  return (
    <div class="app">
      <header class="toolbar">
        <h1>当番の申し送り</h1>
        <span class="status">行の持ち方: {useStore ? 'store' : 'signal'}</span>
        <button type="button" onClick={save}>変更を保存</button>
        <button type="button" onClick={saveView}>表示を保存</button>
        <button type="button" onClick={restoreView}>表示を呼び出す</button>
        <button type="button" onClick={applyTwoConditions}>件数: 3 未満 または 20 以上</button>
        <button type="button" onClick={() => grid?.applyState({ filters: { columnFilters: {}, globalText: '' } })}>条件をすべて外す</button>
        <button type="button" onClick={() => setVisible((v) => !v)}>{visible() ? '表を隠す' : '表を出す'}</button>
        <label class="status">
          <input type="checkbox" checked={dragLive()} onChange={(e) => setDragLive(e.currentTarget.checked)} /> 列ドラッグ live
        </label>
        <input id="memo" placeholder="メモ(グリッドの外)" />
        <span class="status" id="message">{message()}</span>
      </header>
      <Show when={loadError()}>
        <div class="error">
          {loadError()} <button type="button" onClick={load}>再読み込み</button>
        </div>
      </Show>
      <pre class="log" id="filters-log">{filtersText()}</pre>
      <div class="grid-area">
        <Show when={visible()}>
          <SpreadsheetGrid
            ref={(handle) => {
              grid = handle
              window.__grid = handle
            }}
            rows={rows()}
            columns={columns()}
            onColumnsChange={(next) => setColumns(next)}
            onRowsChange={setRows}
            rowKeyGetter={(row) => row.id}
            height="100%"
            loading={loading()}
            headerFilters={params.get('hf') === '0' ? undefined : { operators: true }}
            theme="auto"
            imeDirectInput={params.get('ime') === '1'}
            filterConditions={params.get('hf') === '0' ? undefined : 2}
            columnDragMotion={dragLive() ? 'live' : 'ghost'}
            trackChanges
            find
            showFilterChipBar
            onFiltersChange={(filters) => {
              window.__filtersLog.push(filters)
              const cols = filters.columnFilters
              setFiltersText(Object.keys(cols).length === 0 && !filters.globalText ? '(条件なし)' : JSON.stringify(cols))
            }}
          />
        </Show>
      </div>
    </div>
  )
}
