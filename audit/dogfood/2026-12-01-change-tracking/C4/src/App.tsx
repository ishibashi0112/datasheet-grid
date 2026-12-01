import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { GridChangesSummary, GridRowKey, SpreadsheetGridHandle, UndoRedoState } from '@ishibashi0112/spreadsheet-grid'
import { createRows, isInspection, type Inspection, type Row } from './data'
import { InspectionGrid } from './InspectionGrid'
import { DetailForm } from './DetailForm'
import { saveInspections, serverState, type SavePayload } from './server'

const params = new URLSearchParams(location.search)
const DETAIL_MODE = (params.get('detail') ?? 'setRows') as 'setRows' | 'applyRows'
if (params.has('fail')) serverState.failRate = Number(params.get('fail'))
if (params.has('delay')) {
  serverState.minDelay = Number(params.get('delay'))
  serverState.maxDelay = Number(params.get('delay'))
}

declare global {
  interface Window {
    __grid: SpreadsheetGridHandle<Row> | null
    __dialogGrid: SpreadsheetGridHandle<Row> | null
    __rows: () => Row[]
    __summaries: GridChangesSummary[]
  }
}
window.__summaries = []

function pick(row: Inspection, keys: string[]): Partial<Inspection> {
  const out: Record<string, unknown> = {}
  for (const k of keys) out[k] = (row as Record<string, unknown>)[k]
  return out as Partial<Inspection>
}

function useSaver(gridRef: React.RefObject<SpreadsheetGridHandle<Row>>, setMessage: (m: string) => void) {
  const [saving, setSaving] = useState(false)
  const save = useCallback(async () => {
    const grid = gridRef.current
    if (!grid) return
    const invalid = grid.getInvalidCells()
    if (invalid.length > 0) {
      const first = invalid[0]!
      const viewRow = grid.getViewRowIndex(first.rowKey)
      const col = grid.getColIndex(first.columnKey)
      if (viewRow >= 0 && col >= 0) grid.selectCell(viewRow, col, { scrollIntoView: true })
      grid.focus()
      setMessage(`入力エラーが ${invalid.length} 件あります: ${first.message}`)
      return
    }
    const changes = grid.getChanges()
    if (changes.rowCount === 0) {
      setMessage('保存する変更はありません')
      return
    }
    const payload: SavePayload = changes.rows.map(({ rowKey, columnKeys, row }) => ({
      id: String(rowKey),
      columnKeys,
      values: isInspection(row) ? pick(row, columnKeys) : {},
    }))
    setSaving(true)
    setMessage(`${changes.rowCount} 件を保存しています…`)
    try {
      await saveInspections(payload)
      grid.markChangesSaved(changes)
      setMessage(`${changes.rowCount} 件(${changes.cellCount} セル)を保存しました`)
    } catch (error) {
      setMessage(`保存できませんでした: ${(error as Error).message}。もう一度保存してください`)
    } finally {
      setSaving(false)
    }
  }, [gridRef, setMessage])
  return { save, saving }
}

export function App() {
  const [rows, setRows] = useState<Row[]>(() => createRows(1000))
  const [dark, setDark] = useState(params.get('dark') === '1')
  const [orange, setOrange] = useState(params.get('orange') === '1')
  const [trackChanges, setTrackChanges] = useState(params.get('track') !== '0')
  const [summary, setSummary] = useState<GridChangesSummary>({ rowCount: 0, cellCount: 0 })
  const [dialogSummary, setDialogSummary] = useState<GridChangesSummary>({ rowCount: 0, cellCount: 0 })
  const [undoState, setUndoState] = useState<UndoRedoState>({ canUndo: false, canRedo: false })
  const [message, setMessage] = useState('')
  const [dialogMessage, setDialogMessage] = useState('')
  const gridRef = useRef<SpreadsheetGridHandle<Row>>(null)
  const dialogGridRef = useRef<SpreadsheetGridHandle<Row>>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const { save, saving } = useSaver(gridRef, setMessage)
  const { save: saveDialog, saving: savingDialog } = useSaver(dialogGridRef, setDialogMessage)

  const rowsRef = useRef(rows)
  rowsRef.current = rows
  useEffect(() => {
    window.__grid = gridRef.current
    window.__dialogGrid = dialogGridRef.current
    window.__rows = () => rowsRef.current
  })

  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (summary.rowCount > 0) e.preventDefault()
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [summary.rowCount])

  const updateRow = useCallback(
    (rowKey: GridRowKey, patch: Partial<Inspection>) => {
      if (DETAIL_MODE === 'applyRows' && gridRef.current) {
        gridRef.current.applyRows(rowsRef.current.map((r) => (r.id === rowKey && isInspection(r) ? { ...r, ...patch } : r)))
      } else {
        setRows((prev) => prev.map((r) => (r.id === rowKey && isInspection(r) ? { ...r, ...patch } : r)))
      }
    },
    [],
  )

  const completeRow = useCallback((rowKey: GridRowKey) => {
    const grid = gridRef.current
    if (!grid) return
    grid.applyRows(rowsRef.current.map((r) => (r.id === rowKey && isInspection(r) ? { ...r, status: '完了' as const } : r)))
  }, [])

  const renderDetail = useCallback(
    ({ row, collapse }: { row: Row; rowKey: GridRowKey; collapse: () => void }) =>
      isInspection(row) ? <DetailForm row={row} onChange={(patch) => updateRow(row.id, patch)} onClose={collapse} /> : null,
    [updateRow],
  )

  const onChangesChange = useCallback((s: GridChangesSummary) => {
    window.__summaries.push(s)
    setSummary(s)
  }, [])

  const openDialog = () => {
    setDialogOpen(true)
    requestAnimationFrame(() => dialogRef.current?.showModal())
  }
  const closeDialog = () => {
    if (dialogSummary.rowCount > 0 && !window.confirm('ダイアログの未保存の変更があります。閉じますか?')) return
    dialogRef.current?.close()
    setDialogOpen(false)
  }

  // 外からの更新(別の担当者の更新が届いた想定)
  const receiveExternal = () => {
    setRows((prev) =>
      prev.map((r, i) => (isInspection(r) && i % 50 === 1 ? { ...r, pressure: (r.pressure ?? 0) + 1, inspector: '中村 結衣' } : r)),
    )
    setMessage('ほかの担当者の更新を受け取りました(50 行ごとに圧力と点検者)')
  }

  const themeClass = useMemo(() => [orange ? 'grid-orange' : '', 'app-grid'].join(' '), [orange])

  return (
    <div className={dark ? 'app app--dark' : 'app'}>
      <header className="app-header">
        <h1>設備点検記録</h1>
        <div className="toolbar" role="toolbar" aria-label="点検記録の操作">
          <button type="button" onClick={() => void save()} disabled={saving || summary.rowCount === 0}>
            保存{summary.rowCount > 0 ? `(${summary.rowCount} 件)` : ''}
          </button>
          <button type="button" onClick={() => gridRef.current?.revertChanges()} disabled={summary.rowCount === 0}>
            すべて取り消す
          </button>
          <button type="button" onClick={() => gridRef.current?.undo()} disabled={!undoState.canUndo}>
            元に戻す
          </button>
          <button type="button" onClick={() => gridRef.current?.redo()} disabled={!undoState.canRedo}>
            やり直す
          </button>
          <button type="button" onClick={receiveExternal}>
            ほかの担当者の更新を受け取る
          </button>
          <button type="button" onClick={openDialog}>
            ダイアログで一括入力
          </button>
          <label>
            <input type="checkbox" checked={dark} onChange={(e) => setDark(e.target.checked)} /> ダーク
          </label>
          <label>
            <input type="checkbox" checked={orange} onChange={(e) => setOrange(e.target.checked)} /> 印をオレンジ
          </label>
          <label>
            <input type="checkbox" checked={trackChanges} onChange={(e) => setTrackChanges(e.target.checked)} /> 変更の追跡
          </label>
        </div>
        <p className="message" role="status" aria-live="polite">
          {message}
        </p>
      </header>
      <main>
        <InspectionGrid
          ref={gridRef}
          ariaLabel="設備点検記録"
          className={themeClass}
          theme={dark ? 'dark' : 'light'}
          rows={rows}
          onRowsChange={setRows}
          onChangesChange={onChangesChange}
          renderDetail={renderDetail}
          onCompleteRow={completeRow}
          saving={saving}
          trackChanges={trackChanges}
          onUndoRedoStateChange={setUndoState}
        />
      </main>
      <dialog ref={dialogRef} className="bulk-dialog" aria-label="一括入力" onCancel={(e) => {
        if (dialogSummary.rowCount > 0) { e.preventDefault(); closeDialog() } else setDialogOpen(false)
      }}>
        {dialogOpen && (
          <div className="dialog-body">
            <div className="dialog-head">
              <h2>一括入力</h2>
              <button type="button" onClick={() => void saveDialog()} disabled={savingDialog || dialogSummary.rowCount === 0}>
                保存{dialogSummary.rowCount > 0 ? `(${dialogSummary.rowCount} 件)` : ''}
              </button>
              <button type="button" onClick={closeDialog}>
                閉じる
              </button>
              <span role="status">{dialogMessage}</span>
            </div>
            <InspectionGrid
              ref={dialogGridRef}
              ariaLabel="一括入力の点検記録"
              className={themeClass}
              theme={dark ? 'dark' : 'light'}
              rows={rows}
              onRowsChange={setRows}
              onChangesChange={setDialogSummary}
              height={420}
              saving={savingDialog}
            />
          </div>
        )}
      </dialog>
    </div>
  )
}
