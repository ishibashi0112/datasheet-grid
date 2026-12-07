// 顧客台帳(serverSide)。右クリックの標準の項目・画面で書けるメモ・AI の道具を試す。
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  SpreadsheetGrid,
  type GridCellNote,
  type GridCellNoteChange,
  type GridContextMenuItem,
  type GridContextMenuItemName,
  type GridContextMenuParams,
  type GridExportData,
  type ServerSideDataSource,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid'
import { useGridAgentTools } from '@ishibashi0112/spreadsheet-grid/ai'
import '@ishibashi0112/spreadsheet-grid/style.css'
import { columns } from './columns'
import {
  TOTAL_CUSTOMERS,
  fetchCustomers,
  fetchNotes,
  getServerCustomer,
  getServerNotes,
  saveCustomers,
  saveNote,
  serverControls,
  serverLog,
  unknownFilters,
  type Customer,
} from './fakeServer'
import { AgentPanel } from './AgentPanel'

// dataSource はコンポーネントの外で 1 回だけ作る
const dataSource: ServerSideDataSource<Customer> = {
  getRows: ({ startIndex, endIndex, query, signal }) => fetchCustomers({ startIndex, endIndex, query, signal }),
  updateRows: async ({ updates }) => {
    await saveCustomers(updates)
  },
  initialRowCount: TOTAL_CUSTOMERS,
}

type MenuMode = 'mixed' | 'names' | 'standardOnly' | 'customOnly'
type Toast = { id: number; text: string; tone: 'error' | 'info' }

const sameCell = (a: { rowKey: unknown; columnKey: string }, b: { rowKey: unknown; columnKey: string }) =>
  a.rowKey === b.rowKey && a.columnKey === b.columnKey

// 保存に失敗したメモを戻す。戻すまでの間に同じセルへ書き直していたら、新しい方を残す。
function revertNote(current: GridCellNote[], change: GridCellNoteChange): GridCellNote[] {
  const now = current.find((note) => sameCell(note, change))
  if ((now?.text ?? null) !== (change.note?.text ?? null)) return current
  const rest = current.filter((note) => !sameCell(note, change))
  return change.previous ? [...rest, change.previous] : rest
}

const noteChangeLog: { nextLength: number; change: GridCellNoteChange; nextHasCell: boolean }[] = []
const actionLog: string[] = []

const legacy = new URLSearchParams(location.search).has('legacy')

export function App() {
  const gridRef = useRef<SpreadsheetGridHandle<Customer>>(null)
  const [notes, setNotes] = useState<GridCellNote[]>([])
  const [notesLoaded, setNotesLoaded] = useState(false)
  const [refetchMode, setRefetchMode] = useState<'skeleton' | 'keep'>('keep')
  const [menuMode, setMenuMode] = useState<MenuMode>(legacy ? 'customOnly' : 'mixed')
  const [withCreateRow, setWithCreateRow] = useState(false)
  const [failures, setFailures] = useState(true)
  const [detail, setDetail] = useState<Customer | null>(null)
  const [toasts, setToasts] = useState<Toast[]>([])
  const [exportSummary, setExportSummary] = useState<string>('')
  const [noteTarget, setNoteTarget] = useState('C-090000')
  const [showAgent, setShowAgent] = useState(true)
  const toastId = useRef(0)
  const lastParams = useRef<unknown>(null)

  const pushToast = useCallback((text: string, tone: Toast['tone'] = 'error') => {
    toastId.current += 1
    const id = toastId.current
    setToasts((list) => [...list, { id, text, tone }])
    setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), 5000)
  }, [])

  // メモはサーバーから全部読む(見えていない行のメモも配列に入る)
  useEffect(() => {
    let ignore = false
    fetchNotes().then((list) => {
      if (ignore) return
      setNotes(list)
      setNotesLoaded(true)
    })
    return () => {
      ignore = true
    }
  }, [])

  useEffect(() => {
    serverControls.failRate = failures ? 0.1 : 0
  }, [failures])

  const handleNotesChange = useCallback(
    (next: GridCellNote[], change: GridCellNoteChange) => {
      noteChangeLog.push({
        nextLength: next.length,
        change,
        nextHasCell: next.some((n) => sameCell(n, change)),
      })
      setNotes(next) // 先に画面へ
      saveNote(change).catch((error: Error) => {
        setNotes((current) => revertNote(current, change))
        pushToast(`${error.message}。メモを元に戻しました`)
      })
    },
    [pushToast],
  )

  const openDetail = useCallback((row: Customer) => {
    actionLog.push(`detail:${row.id}`)
    setDetail(row)
  }, [])

  const getContextMenuItems = useCallback(
    (params: GridContextMenuParams<Customer>): (GridContextMenuItem | GridContextMenuItemName)[] => {
      const row = params.target.row
      lastParams.current = { target: params.target.type, rowKey: params.target.rowKey, defaultItems: params.defaultItems, revertItems: params.revertItems?.length ?? null, isTargetSelected: params.isTargetSelected }
      if (menuMode === 'names') {
        return [
          'copy',
          'paste',
          'separator',
          'insertRowAbove',
          'insertRowBelow',
          'deleteRows',
          'separator',
          'filterByValue',
          'sortAscending',
          'sortDescending',
          'separator',
          'note',
        ]
      }
      const own: GridContextMenuItem[] = [
        { id: 'detail', label: '顧客の詳細を開く', ...(legacy ? {} : { shortcut: 'Enter' }), onSelect: () => openDetail(row) },
      ]
      if (params.target.type === 'cell' && params.target.column.key === 'email') {
        const email = String(params.target.value ?? '')
        own.push({
          id: 'mail',
          label: 'メールを送る',
          disabled: email === '',
          onSelect: () => {
            actionLog.push(`mail:${email}`)
            pushToast(`${email} へのメールを作成します`, 'info')
          },
        })
      }
      if (menuMode === 'customOnly') {
        return [
          { kind: 'label', label: '操作' },
          ...own,
          { kind: 'separator' },
          { id: 'copy-value', label: '値をコピー', onSelect: () => { actionLog.push('copy-value'); void navigator.clipboard.writeText(String(params.target.type === 'cell' ? params.target.value ?? '' : '')) } },
          { id: 'danger', label: '取引を停止', danger: true, onSelect: () => actionLog.push(`stop:${params.target.rowKey}`) },
          { id: 'dis', label: '選択範囲を CSV', disabled: !params.isTargetSelected, onSelect: () => actionLog.push('csv') },
        ]
      }
      return [...(params.defaultItems ?? []), 'separator', ...own]
    },
    [menuMode, openDetail, pushToast],
  )

  const agentTools = useGridAgentTools({
    grid: gridRef,
    columns,
    name: 'customers',
    description: '顧客台帳(10 万件。serverSide)',
    readRows: true,
    readSelection: true,
    editCells: true,
  })

  const runExport = useCallback(() => {
    const grid = gridRef.current
    if (!grid) return null
    const data: GridExportData = grid.getExportData({ includeNotes: true, includeRowKeys: true })
    const noteCount = data.notes?.length ?? 0
    setExportSummary(
      `行 ${data.rows.length} / メモ ${noteCount} / 読み込んでいない行 ${data.unloadedRows ?? 0} / 手元のメモ ${notes.length}`,
    )
    return data
  }, [notes.length])

  const openNoteByCode = useCallback(async () => {
    const grid = gridRef.current
    if (!grid) return
    const id = Number(noteTarget.replace(/\D/g, ''))
    if (!Number.isFinite(id) || id <= 0) return
    const colIndex = grid.getColIndex('name')
    let viewRowIndex = grid.getViewRowIndex(id)
    if (viewRowIndex < 0) {
      // 絞り込み・並べ替えが無いときは、id - 1 が今の位置
      viewRowIndex = id - 1
      grid.scrollToRow(viewRowIndex, { align: 'center' })
      for (let i = 0; i < 40 && grid.getViewRowIndex(id) < 0; i += 1) {
        await new Promise((r) => setTimeout(r, 100))
      }
      viewRowIndex = grid.getViewRowIndex(id)
    }
    const ok = grid.openCellNote(viewRowIndex, colIndex)
    actionLog.push(`openCellNote:${id}:${viewRowIndex}:${ok}`)
    if (!ok) pushToast(`${noteTarget} のメモを開けませんでした`)
  }, [noteTarget, pushToast])

  // テストのページから読めるようにする
  useEffect(() => {
    Object.assign(window, {
      __app: {
        gridRef,
        getNotes: () => notes,
        setNotes,
        noteChangeLog,
        actionLog,
        serverLog,
        serverControls,
        unknownFilters,
        getServerCustomer,
        getServerNotes,
        agentTools,
        runExport,
        lastParams,
      },
    })
  })
  const detailNotes = detail ? notes.filter((n) => n.rowKey === detail.id) : []

  return (
    <div className="app">
      <header className="toolbar">
        <h1>顧客台帳</h1>
        <label>
          取り直しの間
          <select value={refetchMode} onChange={(e) => setRefetchMode(e.target.value as 'skeleton' | 'keep')} data-testid="refetch">
            <option value="keep">前の行を薄く(keep)</option>
            <option value="skeleton">読み込み中の行(既定)</option>
          </select>
        </label>
        <label>
          メニュー
          <select value={menuMode} onChange={(e) => setMenuMode(e.target.value as MenuMode)} data-testid="menu-mode">
            <option value="mixed">標準 + 自分の項目</option>
            <option value="names">名前だけの配列</option>
            <option value="standardOnly">標準だけ(getContextMenuItems なし)</option>
            <option value="customOnly">自分の項目だけ(true)</option>
          </select>
        </label>
        <label>
          <input type="checkbox" checked={failures} onChange={(e) => setFailures(e.target.checked)} data-testid="failures" />
          10 回に 1 回失敗
        </label>
        <label>
          <input type="checkbox" checked={withCreateRow} onChange={(e) => setWithCreateRow(e.target.checked)} data-testid="create-row" />
          createRow を渡す
        </label>
        <button type="button" onClick={() => gridRef.current?.refreshServerSide()} data-testid="refresh">
          再読み込み
        </button>
        <button type="button" onClick={() => runExport()} data-testid="export">
          Excel 用データ
        </button>
        <span className="field">
          <input value={noteTarget} onChange={(e) => setNoteTarget(e.target.value)} size={9} data-testid="note-target" />
          <button type="button" onClick={() => void openNoteByCode()} data-testid="open-note">
            のメモを開く
          </button>
        </span>
        <label>
          <input type="checkbox" checked={showAgent} onChange={(e) => setShowAgent(e.target.checked)} />
          AI の道具
        </label>
        <span className="hint" data-testid="notes-count">
          {notesLoaded ? `メモ ${notes.length} 件` : 'メモを読み込み中…'}
        </span>
      </header>
      {exportSummary && (
        <p className="hint" data-testid="export-summary">
          {exportSummary}
        </p>
      )}
      <div className="main">
        <div className="grid-area">
          <SpreadsheetGrid<Customer>
            ref={gridRef}
            dataSource={dataSource}
            columns={columns}
            rowKeyGetter={(row) => row.id}
            height="100%"
            ariaLabel="顧客台帳"
            serverSideRefetch={refetchMode}
            enableContextMenu={menuMode === 'customOnly' ? true : 'standard'}
            getContextMenuItems={menuMode === 'standardOnly' ? undefined : getContextMenuItems}
            createRow={withCreateRow ? () => ({ id: Date.now(), code: '', name: '', kana: '', region: '', rank: '', owner: '', creditLimit: null, lastOrderAt: null, email: '', phone: '', memo: '' }) : undefined}
            {...(legacy ? {} : { cellNotes: notes, onCellNotesChange: handleNotesChange })}
            onServerSideWriteError={(error) => pushToast(`${(error as Error).message}。値を元に戻しました`)}
            onServerSideLoadError={(error, range) =>
              pushToast(`行 ${range.startIndex + 1}〜${range.endIndex} を読めませんでした: ${(error as Error).message}`)
            }
          />
        </div>
        {detail && (
          <aside className="detail" data-testid="detail">
            <h2>
              {detail.name}({detail.code})
            </h2>
            <dl>
              <dt>フリガナ</dt>
              <dd>{detail.kana}</dd>
              <dt>地域 / ランク</dt>
              <dd>
                {detail.region} / {detail.rank}
              </dd>
              <dt>担当者</dt>
              <dd>{detail.owner}</dd>
              <dt>メール</dt>
              <dd>{detail.email}</dd>
            </dl>
            <h3>メモ({detailNotes.length})</h3>
            <ul>
              {detailNotes.map((n) => (
                <li key={n.columnKey}>
                  <b>{columns.find((c) => c.key === n.columnKey)?.title}</b>: {n.text}
                  {n.readOnly ? '(見るだけ)' : ''}
                </li>
              ))}
            </ul>
            <button type="button" onClick={() => setDetail(null)}>
              閉じる
            </button>
          </aside>
        )}
      </div>
      {showAgent && <AgentPanel agentTools={agentTools} />}
      <div className="toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast--${t.tone}`}>
            {t.text}
          </div>
        ))}
      </div>
    </div>
  )
}
