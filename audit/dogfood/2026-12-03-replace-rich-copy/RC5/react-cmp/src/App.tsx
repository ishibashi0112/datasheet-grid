// React 版で同じ表(比較用)。Solid 版の App.tsx と同じ props。
import { useMemo, useRef, useState } from 'react'
import {
  SpreadsheetGrid,
  type FindChangeParams,
  type GridChangesSummary,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid'
import '@ishibashi0112/spreadsheet-grid/style.css'
import { columnGroups, columns } from './columns'
import { createLendings, type Lending } from './data'
import { saveLendings, seedServer, serverDebug, setFailNext } from './fakeServer'

const ROW_COUNT = Number(new URLSearchParams(location.search).get('rows') ?? 5000)
const initial = createLendings(ROW_COUNT)
seedServer(initial)

export function App() {
  const [rows, setRows] = useState(initial)
  const gridRef = useRef<SpreadsheetGridHandle<Lending>>(null)
  const [visible, setVisible] = useState(true)
  const [dark, setDark] = useState(false)
  const [unsaved, setUnsaved] = useState<GridChangesSummary>({ rowCount: 0, cellCount: 0 })
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [findState, setFindState] = useState<FindChangeParams | null>(null)
  const rowsChangeCount = useRef(0)
  const rowsRef = useRef(rows)
  rowsRef.current = rows

  const save = async () => {
    const grid = gridRef.current
    if (!grid || saving) return
    const changes = grid.getChanges()
    if (changes.rowCount === 0) return
    setSaving(true)
    try {
      const result = await saveLendings(changes.rows.map(({ rowKey, columnKeys, row }) => ({ id: rowKey as number, columnKeys, row })))
      grid.markChangesSaved(changes)
      setMessage(`${result.savedIds.length} 行を保存しました`)
    } catch (error) {
      setMessage(`保存に失敗しました: ${(error as Error).message}`)
    } finally {
      setSaving(false)
    }
  }

  useMemo(() => {
    ;(window as unknown as { __app: unknown }).__app = {
      mode: 'react',
      rows: () => JSON.parse(JSON.stringify(rowsRef.current)),
      rowsRef: () => rowsRef.current,
      grid: () => gridRef.current,
      server: serverDebug,
      rowsChangeCount: () => rowsChangeCount.current,
      setFailNext,
    }
  }, [])
  ;(window as unknown as { __app: Record<string, unknown> }).__app.findState = () => findState
  ;(window as unknown as { __app: Record<string, unknown> }).__app.unsaved = () => unsaved

  return (
    <div className="app">
      <header className="toolbar">
        <h1>備品の貸し出し(React)</h1>
        <button type="button" data-testid="save" disabled={saving || unsaved.rowCount === 0} onClick={() => void save()}>
          {saving ? '保存中…' : '保存'}
        </button>
        <button type="button" data-testid="open-replace" onClick={() => gridRef.current?.openFind({ replace: true })}>置換</button>
        <button type="button" data-testid="undo" onClick={() => gridRef.current?.undo()}>元に戻す</button>
        <button type="button" data-testid="toggle-grid" onClick={() => setVisible((v) => !v)}>{visible ? '表を隠す' : '表を出す'}</button>
        <label><input type="checkbox" data-testid="dark" checked={dark} onChange={(e) => setDark(e.currentTarget.checked)} />ダーク</label>
      </header>
      <div className="status">
        <span data-testid="unsaved">未保存 {unsaved.rowCount} 行・{unsaved.cellCount} セル</span>
        <span data-testid="message">{message}</span>
      </div>
      <div className="grid-area">
        {visible && (
          <SpreadsheetGrid
            ref={gridRef}
            rows={rows}
            columns={columns}
            columnGroups={columnGroups}
            onRowsChange={(next) => { rowsChangeCount.current += 1; setRows(next) }}
            rowKeyGetter={(row) => row.id}
            height="100%"
            theme={dark ? 'dark' : 'light'}
            find={{ replace: true }}
            onFindChange={setFindState}
            copyFormat="rich"
            copyHeaders
            trackChanges
            onChangesChange={setUnsaved}
          />
        )}
      </div>
    </div>
  )
}
