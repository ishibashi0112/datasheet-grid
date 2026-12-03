// React 版の同じ構成(比べるため)
import { useRef, useState } from 'react'
import { SpreadsheetGrid, type GridChanges, type GridState, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid'
import '@ishibashi0112/spreadsheet-grid/style.css'
import { columns } from './columns'
import { createBookings, createEmptyBooking, EQUIPMENT_OPTIONS, GUEST_OPTIONS, PEOPLE_OPTIONS, type Booking } from './data'
import { saveBookings } from './fakeServer'

const COUNT = Number(new URLSearchParams(location.search).get('count') ?? 5000)
const initial = createBookings(COUNT)
declare global { interface Window { __grid?: SpreadsheetGridHandle<Booking> | null; __rows: () => Booking[]; __rowsChangeLog: { count: number; at: number }[]; __setVisible: (v: boolean) => void } }
window.__rowsChangeLog = []
;(window as unknown as { __options: unknown }).__options = { people: PEOPLE_OPTIONS, equipment: EQUIPMENT_OPTIONS, guest: GUEST_OPTIONS }
let latestRows = initial
window.__rows = () => latestRows

export function App() {
  const [rows, setRowsState] = useState<Booking[]>(initial)
  latestRows = rows
  const grid = useRef<SpreadsheetGridHandle<Booking>>(null)
  const [visible, setVisible] = useState(true)
  window.__setVisible = setVisible
  const [counts, setCounts] = useState({ rowCount: 0, cellCount: 0, addedCount: 0, removedCount: 0 })
  const [message, setMessage] = useState<string | null>(null)
  const saved = useRef<GridState | undefined>(undefined)
  const setRows = (next: Booking[]) => { window.__rowsChangeLog.push({ count: next.length, at: Date.now() }); latestRows = next; setRowsState(next) }
  const save = async () => {
    const g = grid.current; if (!g) return
    if (g.getInvalidCells().length > 0) { setMessage('入力エラーのあるセルがあります'); return }
    const changes: GridChanges<Booking> = g.getChanges()
    try {
      const r = await saveBookings({ insert: changes.added?.map(({ row }) => row) ?? [], update: changes.rows.map(({ rowKey, columnKeys, row }) => ({ id: String(rowKey), columnKeys, row })), delete: changes.removed?.map(({ rowKey }) => String(rowKey)) ?? [] })
      g.markChangesSaved(changes); setMessage(`${r.saved} 件を保存しました`)
    } catch (e) { setMessage('保存に失敗しました: ' + (e as Error).message) }
  }
  return (
    <div className="app">
      <header className="toolbar">
        <h1>会議室の予約(React)</h1>
        <button type="button" onClick={() => void save()}>保存</button>
        <button type="button" onClick={() => setVisible((v) => !v)}>{visible ? '表を隠す' : '表を出す'}</button>
        <input data-testid="memo" placeholder="メモ" />
        <span className="status">未保存 {counts.rowCount} 行・{counts.cellCount} セル・追加 {counts.addedCount}・削除 {counts.removedCount}</span>
        {message && <span className="status">{message}</span>}
      </header>
      <div className="grid-area">
        {visible && (
          <SpreadsheetGrid
            ref={(h) => { grid.current = h; window.__grid = h; return () => { if (h) saved.current = h.getState() } }}
            rows={rows}
            columns={columns}
            onRowsChange={setRows}
            rowKeyGetter={(row) => row.id}
            createRow={() => createEmptyBooking()}
            newRow={{ placeholder: '件名を入力して予約を追加' }}
            trackChanges={{ rows: true }}
            onChangesChange={(c) => setCounts({ rowCount: c.rowCount, cellCount: c.cellCount, addedCount: c.addedCount ?? 0, removedCount: c.removedCount ?? 0 })}
            initialState={saved.current}
            height="100%"
            theme="auto"
            fillHandle
            find
            excelShortcuts
          />
        )}
      </div>
    </div>
  )
}
