import { useEffect, useRef, useState, useCallback } from 'react'
import { SpreadsheetGrid, type SpreadsheetGridHandle, type GridChanges } from '@ishibashi0112/spreadsheet-grid'
import { columns } from './columns'
import { fetchShifts, saveShifts, type SaveItem } from './server'
import type { Shift } from './data'

const params = new URLSearchParams(location.search)
const rowsChangeLog: { at: number; changedIds: string[]; count: number }[] = []
;(window as any).__rowsChangeLog = rowsChangeLog

function diffIds(prev: readonly Shift[], next: readonly Shift[]): string[] {
  const byId = new Map(prev.map((r) => [r.id, r]))
  const out: string[] = []
  for (const r of next) {
    const p = byId.get(r.id)
    if (!p || (p !== r && JSON.stringify(p) !== JSON.stringify(r))) out.push(r.id)
  }
  return out
}

export function App() {
  const gridRef = useRef<SpreadsheetGridHandle<Shift>>(null)
  const [rows, setRowsState] = useState<Shift[]>([])
  const rowsRef = useRef<Shift[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const [unsaved, setUnsaved] = useState(0)
  const [shown, setShown] = useState(true)
  const [dark, setDark] = useState(params.get('dark') === '1')
  const [saving, setSaving] = useState(false)

  const setRows = useCallback((next: Shift[]) => {
    rowsChangeLog.push({ at: Date.now(), changedIds: diffIds(rowsRef.current, next), count: next.length })
    rowsRef.current = next
    setRowsState(next)
  }, [])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await fetchShifts()
      rowsRef.current = data
      setRowsState(data)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const save = async () => {
    const grid = gridRef.current
    if (!grid) return
    const changes: GridChanges<Shift> = grid.getChanges()
    if (changes.rows.length === 0) return setMessage('保存する変更はありません')
    const items: SaveItem[] = changes.rows.map(({ rowKey, row, columnKeys }) => ({ id: String(rowKey), columnKeys: [...columnKeys], row: { ...row } }))
    ;(window as any).__lastSaveItems = items
    setSaving(true)
    try {
      const saved = await saveShifts(items)
      grid.markChangesSaved(changes)
      const byId = new Map(saved.map((r) => [r.id, r]))
      grid.applyRows((cur) => cur.map((r) => { const s = byId.get(r.id); return s ? { ...r, updatedBy: s.updatedBy } : r }), { asSaved: true })
      setMessage(`${items.length} 行を保存しました`)
    } catch (e) {
      setMessage((e as Error).message)
    } finally {
      setSaving(false)
    }
  }

  ;(window as any).__app = { grid: () => gridRef.current, rows: () => rowsRef.current, mode: 'react', setShown }

  return (
    <div className="page">
      <header className="toolbar">
        <h1>店舗の当番表(React)</h1>
        <button onClick={() => void load()} disabled={loading}>再読み込み</button>
        <button onClick={() => void save()} disabled={saving || unsaved === 0}>保存{unsaved ? `(${unsaved} 行)` : ''}</button>
        <button onClick={() => gridRef.current?.revertChanges()} disabled={unsaved === 0}>変更を取り消す</button>
        <button onClick={() => { const d = gridRef.current!.getExportData({ includeCellSpans: true }); (window as any).__lastExport = d; setMessage(`書き出し: ${d.rows.length} 行・結合 ${d.cellSpans?.length ?? 0} 個`) }}>書き出し(結合つき)</button>
        <button onClick={() => { (window as any).__lastCsv = gridRef.current!.exportCsv(); gridRef.current!.downloadCsv('当番表.csv') }}>CSV</button>
        <button onClick={() => setShown((v) => !v)}>{shown ? '表を隠す' : '表を出す'}</button>
        <label><input type="checkbox" checked={dark} onChange={(e) => setDark(e.currentTarget.checked)} /> ダーク</label>
        <span className="msg" data-testid="msg">{message}</span>
        {error && <span className="err">{error} <button onClick={() => void load()}>もう一度</button></span>}
      </header>
      <main className={dark ? 'grid-wrap dark' : 'grid-wrap'}>
        {shown ? (
          <SpreadsheetGrid
            ref={gridRef}
            rows={rows}
            columns={columns}
            onRowsChange={setRows}
            rowKeyGetter={(row) => row.id}
            loading={loading}
            trackChanges
            onChangesChange={({ rowCount }) => setUnsaved(rowCount)}
            find={{ replace: true }}
            copyFormat="rich"
            onPasteSkipped={(p) => {
              ;(window as any).__pasteSkipped = ((window as any).__pasteSkipped ?? []).concat([p.cells.map((c) => ({ rowKey: c.rowKey, columnKey: c.columnKey, reason: c.reason, text: c.text }))])
              setMessage(`貼り付けで ${p.cells.length} セルを書きませんでした`)
            }}
            canEditCell={(_r, _c, row, column) => !(row.closed && column.key !== 'note')}
            theme={dark ? 'dark' : 'light'}
            height="100%"
          />
        ) : <p className="hidden-note">表を隠しています</p>}
      </main>
    </div>
  )
}
