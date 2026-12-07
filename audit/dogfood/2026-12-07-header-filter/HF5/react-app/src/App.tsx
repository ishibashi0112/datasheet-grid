// React 版の同じ表(比べる用)
import { useEffect, useRef, useState } from 'react'
import {
  SpreadsheetGrid,
  type ColumnFilterValue,
  type GridFilterState,
  type GridState,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid'
import '@ishibashi0112/spreadsheet-grid/style.css'
import { columns as initialColumns } from './columns'
import type { Handover } from './data'
import { fetchHandovers, saveHandovers } from './server'

const VIEW_KEY = 'hf5-saved-view'
const params = new URLSearchParams(location.search)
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
  const [rows, setRowsState] = useState<Handover[]>([])
  const setRows = (next: Handover[]) => { window.__rowsChangeCount++; setRowsState(next) }
  const [columns, setColumns] = useState(initialColumns)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [message, setMessage] = useState('')
  const [visible, setVisible] = useState(true)
  const [filtersText, setFiltersText] = useState('(条件なし)')
  const [dragLive, setDragLive] = useState(params.get('drag') === 'live')
  const grid = useRef<SpreadsheetGridHandle<Handover>>(null)

  const load = async () => {
    setLoading(true); setLoadError('')
    try { setRows(await fetchHandovers()) } catch (e) { setLoadError((e as Error).message) } finally { setLoading(false) }
  }
  useEffect(() => { void load() }, [])
  useEffect(() => { window.__grid = grid.current ?? undefined })

  const save = async () => {
    const g = grid.current; if (!g) return
    const changes = g.getChanges()
    if (changes.rowCount === 0) return setMessage('保存する変更はありません')
    setMessage(`${changes.rows.length} 行を保存中…`)
    try { await saveHandovers(changes.rows.map((c) => c.row)); g.markChangesSaved(changes); setMessage(`${changes.rows.length} 行を保存しました`) } catch (e) { setMessage((e as Error).message) }
  }
  const saveView = () => { if (!grid.current) return; localStorage.setItem(VIEW_KEY, JSON.stringify(grid.current.getState())); setMessage('表示を保存しました') }
  const restoreView = () => { const raw = localStorage.getItem(VIEW_KEY); if (!raw || !grid.current) return setMessage('保存した表示がありません'); grid.current.applyState(JSON.parse(raw) as GridState); setMessage('表示を戻しました') }
  const applyTwoConditions = () => {
    const g = grid.current; if (!g) return
    const count: ColumnFilterValue = { kind: 'numberSet', condition: { mode: 'comparison', operator: '<', value: 3 }, set: null, second: { join: 'or', condition: { mode: 'comparison', operator: '>=', value: 20 } } }
    g.applyState({ filters: { columnFilters: { ...g.getState().filters.columnFilters, count } } })
  }
  return (
    <div className="app">
      <header className="toolbar">
        <h1>当番の申し送り</h1>
        <span className="status">React 版</span>
        <button type="button" onClick={save}>変更を保存</button>
        <button type="button" onClick={saveView}>表示を保存</button>
        <button type="button" onClick={restoreView}>表示を呼び出す</button>
        <button type="button" onClick={applyTwoConditions}>件数: 3 未満 または 20 以上</button>
        <button type="button" onClick={() => grid.current?.applyState({ filters: { columnFilters: {}, globalText: '' } })}>条件をすべて外す</button>
        <button type="button" onClick={() => setVisible((v) => !v)}>{visible ? '表を隠す' : '表を出す'}</button>
        <label className="status"><input type="checkbox" checked={dragLive} onChange={(e) => setDragLive(e.currentTarget.checked)} /> 列ドラッグ live</label>
        <input id="memo" placeholder="メモ(グリッドの外)" />
        <span className="status" id="message">{message}</span>
      </header>
      {loadError && <div className="error">{loadError} <button type="button" onClick={load}>再読み込み</button></div>}
      <pre className="log" id="filters-log">{filtersText}</pre>
      <div className="grid-area">
        {visible && (
          <SpreadsheetGrid
            ref={grid}
            rows={rows}
            columns={columns}
            onColumnsChange={setColumns}
            onRowsChange={setRows}
            rowKeyGetter={(row) => row.id}
            height="100%"
            loading={loading}
            headerFilters={params.get('hf') === '0' ? undefined : { operators: true }}
            theme="auto"
            imeDirectInput={params.get('ime') === '1'}
            filterConditions={params.get('hf') === '0' ? undefined : 2}
            columnDragMotion={dragLive ? 'live' : 'ghost'}
            trackChanges
            find
            showFilterChipBar
            onFiltersChange={(filters) => {
              window.__filtersLog.push(filters)
              const cols = filters.columnFilters
              setFiltersText(Object.keys(cols).length === 0 && !filters.globalText ? '(条件なし)' : JSON.stringify(cols))
            }}
          />
        )}
      </div>
    </div>
  )
}
