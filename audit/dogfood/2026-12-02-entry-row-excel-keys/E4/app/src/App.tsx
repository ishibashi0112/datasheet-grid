import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { GridChangesSummary, SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid'
import { AttendanceGrid, createAttendanceRow } from './AttendanceGrid'
import { createAttendanceRows, type Attendance } from './data'
import { createFakeServer } from './fakeServer'

const initialRows = createAttendanceRows(2000)
const server = createFakeServer(initialRows)

type Status = { kind: 'idle' } | { kind: 'saving' } | { kind: 'ok'; message: string } | { kind: 'error'; message: string }

export function App() {
  const gridRef = useRef<SpreadsheetGridHandle<Attendance>>(null)
  const [rows, setRows] = useState<Attendance[]>(initialRows)
  const [summary, setSummary] = useState<GridChangesSummary>({ rowCount: 0, cellCount: 0 })
  const [status, setStatus] = useState<Status>({ kind: 'idle' })
  const [failSave, setFailSave] = useState(false)

  // ダイアログ(打刻の修正申請をまとめて入力 → 表へ反映)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const dialogGridRef = useRef<SpreadsheetGridHandle<Attendance>>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [dialogRows, setDialogRows] = useState<Attendance[]>([])
  ;(window as unknown as { __dlgRows: number }).__dlgRows = dialogRows.length

  useEffect(() => {
    server.settings.forceFail = failSave
  }, [failSave])

  // テストから見るための口(開発用)
  const rowsHolder = useRef(rows)
  useEffect(() => {
    rowsHolder.current = rows
  }, [rows])
  useEffect(() => {
    ;(window as unknown as { __e4: unknown }).__e4 = {
      grid: () => gridRef.current,
      dialogGrid: () => dialogGridRef.current,
      rows: () => rowsHolder.current,
      server,
    }
  }, [])

  const hasChanges = summary.rowCount + (summary.addedCount ?? 0) + (summary.removedCount ?? 0) > 0

  const save = useCallback(async () => {
    const grid = gridRef.current
    if (!grid) return
    const changes = grid.getChanges()
    if (changes.rowCount + (changes.addedCount ?? 0) + (changes.removedCount ?? 0) === 0) return
    setStatus({ kind: 'saving' })
    try {
      const res = await server.save({
        insert: changes.added?.map(({ row }) => row) ?? [],
        update: changes.rows.map(({ rowKey, row, columnKeys }) => ({ id: String(rowKey), columnKeys, row })),
        delete: changes.removed?.map(({ rowKey }) => String(rowKey)) ?? [],
      })
      grid.markChangesSaved(changes)
      grid.applyRows(res.rows, { asSaved: true })
      setStatus({
        kind: 'ok',
        message: `保存しました(追加 ${changes.addedCount ?? 0} 行・更新 ${changes.rowCount} 行・削除 ${changes.removedCount ?? 0} 行)`,
      })
    } catch (e) {
      setStatus({ kind: 'error', message: e instanceof Error ? e.message : String(e) })
    }
  }, [])

  const removeSelected = () => {
    const grid = gridRef.current
    if (!grid) return
    const keys = new Set(grid.getSelectedRows().map((r) => r.id))
    if (keys.size === 0) return
    grid.applyRows((prev) => prev.filter((r) => !keys.has(r.id)))
  }

  const openDialog = () => {
    setDialogRows([])
    setDialogOpen(true)
  }
  useEffect(() => {
    if (dialogOpen) dialogRef.current?.showModal()
  }, [dialogOpen])

  const applyDialog = () => {
    const add = dialogRows.filter((r) => r.date || r.employee)
    if (add.length > 0) gridRef.current?.applyRows((prev) => [...prev, ...add])
    dialogRef.current?.close()
  }

  const statusText = useMemo(() => {
    switch (status.kind) {
      case 'saving':
        return '保存中…'
      case 'ok':
      case 'error':
        return status.message
      default:
        return ''
    }
  }, [status])

  return (
    <div className="app">
      <header className="app-header">
        <h1>勤怠の打刻表</h1>
        <p className="sub">社員 × 日の打刻。最後の行に打つと行が増えます(Ctrl+End で最後の行へ)。</p>
      </header>
      <div className="toolbar" role="toolbar" aria-label="勤怠の操作">
        <button type="button" onClick={save} disabled={!hasChanges || status.kind === 'saving'}>
          保存
        </button>
        <button type="button" onClick={() => gridRef.current?.focusNewRow()}>
          行を追加
        </button>
        <button type="button" onClick={removeSelected}>
          選んだ行を消す
        </button>
        <button type="button" onClick={() => gridRef.current?.revertChanges()} disabled={!hasChanges}>
          すべて取り消す
        </button>
        <button type="button" onClick={openDialog}>
          申請をまとめて入力…
        </button>
        <label className="fail">
          <input type="checkbox" checked={failSave} onChange={(e) => setFailSave(e.target.checked)} /> 保存を失敗させる
        </label>
        <span className="summary" data-testid="summary">
          未保存: 更新 {summary.rowCount} 行 / 追加 {summary.addedCount ?? 0} 行 / 削除 {summary.removedCount ?? 0} 行
        </span>
        <span className={`status status-${status.kind}`} role="status" data-testid="status">
          {statusText}
        </span>
      </div>
      <AttendanceGrid
        ref={gridRef}
        ariaLabel="勤怠の打刻表"
        rows={rows}
        onRowsChange={setRows}
        trackChanges={{ rows: true }}
        onChangesChange={setSummary}
        height={520}
        theme={new URLSearchParams(location.search).has('dark') ? 'dark' : 'light'}
      />
      {dialogOpen && (
        <dialog ref={dialogRef} className="dlg" aria-labelledby="dlg-title" onClose={() => setDialogOpen(false)}>
          <h2 id="dlg-title">打刻の修正申請をまとめて入力</h2>
          <p className="sub">入力した行は「表へ反映」で打刻表の最後に足します。</p>
          <AttendanceGrid
            ref={dialogGridRef}
            ariaLabel="修正申請"
            rows={dialogRows}
            onRowsChange={setDialogRows}
            height={260}
          />
          <div className="dlg-actions">
            <button type="button" onClick={() => dialogRef.current?.close()}>
              キャンセル
            </button>
            <button type="button" onClick={applyDialog}>
              表へ反映
            </button>
          </div>
        </dialog>
      )}
    </div>
  )
}

export { createAttendanceRow }
