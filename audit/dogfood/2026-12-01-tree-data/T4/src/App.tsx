import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import type { SpreadsheetGridHandle, TreeRowOpenChangeParams } from '@ishibashi0112/spreadsheet-grid'
import { AccountGrid, type Combo } from './AccountGrid'
import { createAccounts, type Account } from './data'

const params = new URLSearchParams(location.search)
const combo = (params.get('combo') ?? 'none') as Combo
const depthParam = params.get('depth')
const defaultOpenDepth = depthParam === null ? 2 : depthParam === 'all' ? 'all' : Number(depthParam)
const indent = params.get('indent')

declare global {
  interface Window {
    __treeLog: TreeRowOpenChangeParams[]
    __grid: SpreadsheetGridHandle<Account> | null
    __dialogGrid: SpreadsheetGridHandle<Account> | null
    __rows: Account[]
    __saveLog: string[]
    __flushSync: typeof flushSync
  }
}
window.__treeLog = []
window.__saveLog = []
window.__flushSync = flushSync

export function App() {
  const [rows, setRows] = useState<Account[]>(createAccounts)
  const gridRef = useRef<SpreadsheetGridHandle<Account>>(null)
  const dialogGridRef = useRef<SpreadsheetGridHandle<Account>>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [code, setCode] = useState('')
  const [message, setMessage] = useState('')
  const [csv, setCsv] = useState('')

  useEffect(() => {
    window.__grid = gridRef.current
    window.__rows = rows
  })
  useEffect(() => {
    window.__dialogGrid = dialogGridRef.current
  })

  const reveal = () => {
    const target = rows.find((row) => row.code === code.trim())
    if (!target) {
      setMessage(`コード「${code}」の科目はありません`)
      return
    }
    gridRef.current?.revealRow(target.id)
    setMessage(`${target.code} ${target.name} を表示しました`)
  }

  const onTreeRowOpenChange = (p: TreeRowOpenChangeParams) => {
    window.__treeLog.push(p)
  }

  return (
    <div className="app">
      {indent && <style>{`.my-grid { --ssg-tree-indent: ${indent}px; }`}</style>}
      <header className="toolbar">
        <h1>勘定科目表</h1>
        <button type="button" onClick={() => gridRef.current?.expandAllTreeRows()}>
          全部開く
        </button>
        <button type="button" onClick={() => gridRef.current?.collapseAllTreeRows()}>
          全部閉じる
        </button>
        <label>
          コードで探す{' '}
          <input
            value={code}
            onChange={(event) => setCode(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') reveal()
            }}
            size={10}
          />
        </label>
        <button type="button" onClick={reveal}>
          表示
        </button>
        <button type="button" onClick={() => setCsv(gridRef.current?.exportCsv({ treeIndent: true }) ?? '')}>
          CSV(字下げつき)
        </button>
        <button
          type="button"
          onClick={() => {
            setDialogOpen(true)
            dialogRef.current?.showModal()
          }}
        >
          ダイアログで開く
        </button>
        <span role="status" className="message">
          {message}
        </span>
      </header>
      <div className="grid-area">
        <AccountGrid
          ref={gridRef}
          rows={rows}
          onRowsChange={setRows}
          storageKey="t4-accounts-main"
          ariaLabel="勘定科目表"
          combo={combo}
          defaultOpenDepth={defaultOpenDepth}
          onTreeRowOpenChange={onTreeRowOpenChange}
          className="my-grid"
        />
      </div>
      {csv && (
        <textarea className="csv" readOnly value={csv} aria-label="CSV の中身" rows={6} />
      )}
      <dialog
        ref={dialogRef}
        className="dialog"
        aria-labelledby="dialog-title"
        onClose={() => setDialogOpen(false)}
      >
        <h2 id="dialog-title">科目を選んで直す</h2>
        <div className="dialog-grid">
          {dialogOpen && (
            <AccountGrid
              ref={dialogGridRef}
              rows={rows}
              onRowsChange={setRows}
              storageKey="t4-accounts-dialog"
              ariaLabel="勘定科目表(ダイアログ)"
              defaultOpenDepth={1}
              onTreeRowOpenChange={onTreeRowOpenChange}
            />
          )}
        </div>
        <form method="dialog">
          <button type="submit">閉じる</button>
        </form>
      </dialog>
    </div>
  )
}
