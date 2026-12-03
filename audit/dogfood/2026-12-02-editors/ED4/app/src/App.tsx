// 設定の一覧。値の列は種類によってエディタが変わる(editorForRow)。
import { useCallback, useRef, useState } from 'react'
import type { SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid'
import '@ishibashi0112/spreadsheet-grid/style.css'
import { createSettings, type Setting } from './data'
import { saveSettings } from './fakeServer'
import { SettingsGrid } from './SettingsGrid'

declare global {
  interface Window {
    __grid: React.RefObject<SpreadsheetGridHandle<Setting>>
    __dialogGrid: React.RefObject<SpreadsheetGridHandle<Setting>>
    __rowsLog: { source: string; changed: { id: string; value: unknown; kind: string }[] }[]
    __rows: () => Setting[]
  }
}
window.__rowsLog = []

const initialRows = createSettings()

export function App() {
  const [rows, setRows] = useState<Setting[]>(initialRows)
  const [unsaved, setUnsaved] = useState({ rowCount: 0, cellCount: 0 })
  const [status, setStatus] = useState<{ kind: 'idle' | 'saving' | 'ok' | 'error'; text: string }>({ kind: 'idle', text: '' })
  const gridRef = useRef<SpreadsheetGridHandle<Setting>>(null)
  const dialogGridRef = useRef<SpreadsheetGridHandle<Setting>>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  window.__grid = gridRef
  window.__dialogGrid = dialogGridRef
  window.__rows = () => rowsRef.current
  const rowsRef = useRef(rows)
  rowsRef.current = rows

  const handleRowsChange = useCallback((source: string) => (next: Setting[]) => {
    setRows((prev) => {
      const prevById = new Map(prev.map((r) => [r.id, r]))
      const changed = next
        .filter((r) => prevById.get(r.id) !== r)
        .map((r) => ({ id: r.id, value: r.value, kind: r.kind }))
      window.__rowsLog.push({ source, changed: JSON.parse(JSON.stringify(changed)) })
      return next
    })
  }, [])

  const save = async () => {
    const grid = gridRef.current
    if (!grid) return
    const invalid = grid.getInvalidCells()
    if (invalid.length > 0) {
      setStatus({ kind: 'error', text: `入力エラーが ${invalid.length} 件あります` })
      return
    }
    const changes = grid.getChanges()
    if (changes.rowCount === 0) {
      setStatus({ kind: 'idle', text: '変更はありません' })
      return
    }
    setStatus({ kind: 'saving', text: '保存しています…' })
    try {
      const res = await saveSettings(
        changes.rows.map(({ rowKey, row, columnKeys }) => ({ id: String(rowKey), kind: row.kind, value: row.value, columnKeys })),
      )
      grid.markChangesSaved(changes)
      const ids = new Set(changes.rows.map((r) => r.rowKey))
      setRows((prev) => prev.map((r) => (ids.has(r.id) ? { ...r, updatedAt: res.savedAt } : r)))
      setStatus({ kind: 'ok', text: `${changes.rowCount} 件を保存しました` })
    } catch (e) {
      setStatus({ kind: 'error', text: `保存できませんでした: ${(e as Error).message}` })
    }
  }

  const openDialog = () => {
    setDialogOpen(true)
    // 描いてから開く
    requestAnimationFrame(() => dialogRef.current?.showModal())
  }

  return (
    <div className="app">
      <header className="toolbar">
        <h1>設定の一覧</h1>
        <button type="button" onClick={save} disabled={status.kind === 'saving'} data-testid="save">
          保存
        </button>
        <button type="button" onClick={() => gridRef.current?.revertChanges()} data-testid="revert">
          変更をすべて取り消す
        </button>
        <button type="button" onClick={openDialog} data-testid="open-dialog">
          ダイアログで編集
        </button>
        <button type="button" onClick={() => gridRef.current?.focus()} data-testid="focus-grid">
          表へ移る
        </button>
        <span className="unsaved" data-testid="unsaved">
          未保存 {unsaved.rowCount} 行・{unsaved.cellCount} セル
        </span>
        <span role="status" className={`status status--${status.kind}`} data-testid="status">
          {status.text}
        </span>
      </header>
      <div className="grid-area">
      <SettingsGrid
        ref={gridRef}
        ariaLabel="設定の一覧"
        rows={rows}
        onRowsChange={handleRowsChange('main')}
        onChangesChange={setUnsaved}
        height="100%"
      />
      </div>
      <dialog ref={dialogRef} className="dialog" onClose={() => setDialogOpen(false)} aria-labelledby="dialog-title">
        <h2 id="dialog-title">設定をまとめて編集</h2>
        {dialogOpen && (
          <SettingsGrid
            ref={dialogGridRef}
            ariaLabel="設定(ダイアログ)"
            rows={rows}
            onRowsChange={handleRowsChange('dialog')}
            height={360}
          />
        )}
        <form method="dialog">
          <button type="submit" data-testid="close-dialog">閉じる</button>
        </form>
      </dialog>
    </div>
  )
}