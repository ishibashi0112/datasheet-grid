// MN5 の Solid 版と同じ表を React 版で作る(見た目と動きを比べる)
import { useEffect, useRef, useState } from 'react'
import {
  SpreadsheetGrid,
  numberFormatter,
  type GridCellNote,
  type GridCellNoteChange,
  type GridColumn,
  type GridContextMenuItem,
  type GridContextMenuItemName,
  type GridContextMenuParams,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid'
import '@ishibashi0112/spreadsheet-grid/style.css'
import { CATEGORIES, SHIFTS, STATUSES, STORES, createEmptyHandover, type Handover } from './data'
import { fetchNotes, fetchRows, saveNote, saveRows } from './fakeServer'

const params = new URLSearchParams(location.search)
const MENU_MODE = params.get('menu') === 'custom' ? 'custom' : params.get('menu') === 'names' ? 'names' : 'standard'
const toOptions = (values: readonly string[]) => values.map((value) => ({ value, label: value }))

const initialColumns: GridColumn<Handover>[] = [
  { key: 'date', title: '日付', width: 120, pinned: 'left', editable: true, editor: { type: 'date' }, filterType: 'dateSet' },
  { key: 'store', title: '店舗', width: 100, editable: true, editor: { type: 'select', options: toOptions(STORES) }, filterType: 'set' },
  { key: 'staff', title: '担当', width: 120, editable: true, filterType: 'text' },
  { key: 'category', title: '区分', width: 100, editable: true, editor: { type: 'select', options: toOptions(CATEGORIES) }, filterType: 'set' },
  {
    key: 'count', title: '件数', width: 90, align: 'right', editable: true, editor: { type: 'number', min: 0, integer: true }, filterType: 'number',
    cellNote: ({ value }) => (value === 0 ? '件数が 0 件です(記入漏れ?)' : undefined),
  },
  { key: 'content', title: '内容', width: 280, editable: true, filterType: 'text' },
  { key: 'shift', title: '時間帯', width: 90, editable: true, editor: { type: 'select', options: toOptions(SHIFTS) }, filterType: 'set' },
  { key: 'checker', title: '確認者', width: 120, editable: true, filterType: 'text' },
  { key: 'due', title: '期限', width: 120, editable: true, editor: { type: 'date' }, filterType: 'dateSet' },
  { key: 'customers', title: '来客数', width: 90, align: 'right', editable: true, editor: { type: 'number' }, filterType: 'number' },
  { key: 'sales', title: '売上', width: 120, align: 'right', editable: true, editor: { type: 'number' }, valueFormatter: numberFormatter({ maximumFractionDigits: 0 }), filterType: 'number' },
  { key: 'register', title: 'レジ差異', width: 100, align: 'right', editable: true, editor: { type: 'number' }, filterType: 'number' },
  { key: 'waste', title: '廃棄', width: 80, align: 'right', editable: true, editor: { type: 'number' }, filterType: 'number' },
  { key: 'orders', title: '発注', width: 80, align: 'right', editable: true, editor: { type: 'number' }, filterType: 'number' },
  { key: 'cleaning', title: '清掃', width: 80, editable: true, editor: { type: 'select', options: toOptions(['済', '一部', '未']) }, filterType: 'set' },
  { key: 'equipment', title: '設備', width: 120, editable: true, filterType: 'set' },
  { key: 'contact', title: '連絡先', width: 140, editable: true, filterType: 'text' },
  { key: 'next', title: '次の担当', width: 120, editable: true, filterType: 'text' },
  { key: 'remarks', title: '備考', width: 160, editable: true, filterType: 'text' },
  { key: 'status', title: '対応状況', width: 110, pinned: 'right', editable: true, editor: { type: 'select', options: toOptions(STATUSES) }, filterType: 'set' },
]

type LogEntry = { t: number; kind: string; detail: unknown }
type Toast = { id: number; text: string; tone: 'error' | 'info' }
const mn5: { log: LogEntry[]; mode: string; menu: string; grid?: unknown; getRows?: () => Handover[]; getNotes?: () => GridCellNote[]; toasts?: () => Toast[] } = { log: [], mode: 'react', menu: MENU_MODE }
;(window as unknown as { __mn5: typeof mn5 }).__mn5 = mn5
const log = (kind: string, detail: unknown) => mn5.log.push({ t: Math.round(performance.now()), kind, detail })

export function App() {
  const [rows, setRows] = useState<Handover[]>([])
  const [columns, setColumns] = useState(initialColumns)
  const [notes, setNotes] = useState<GridCellNote[]>([])
  const [loaded, setLoaded] = useState(false)
  const [visible, setVisible] = useState(true)
  const [dark, setDark] = useState(false)
  const [toasts, setToasts] = useState<Toast[]>([])
  const [lastChange, setLastChange] = useState('')
  const gridRef = useRef<SpreadsheetGridHandle<Handover>>(null)
  const toastId = useRef(0)
  const rowsRef = useRef(rows)
  const notesRef = useRef(notes)
  const toastsRef = useRef(toasts)
  useEffect(() => {
    rowsRef.current = rows
    notesRef.current = notes
    toastsRef.current = toasts
    mn5.getRows = () => rowsRef.current
    mn5.getNotes = () => notesRef.current
    mn5.toasts = () => toastsRef.current
    mn5.grid = gridRef.current
  })

  const toast = (text: string, tone: Toast['tone'] = 'info') => {
    const id = ++toastId.current
    setToasts((list) => [...list, { id, text, tone }])
    setTimeout(() => setToasts((list) => list.filter((x) => x.id !== id)), 4000)
  }

  useEffect(() => {
    let alive = true
    void Promise.all([fetchRows(), fetchNotes()]).then(([fetched, fetchedNotes]) => {
      if (!alive) return
      setRows(fetched)
      setNotes(fetchedNotes)
      setLoaded(true)
      log('loaded', { rows: fetched.length, notes: fetchedNotes.length })
    })
    return () => {
      alive = false
    }
  }, [])

  const sameCell = (a: GridCellNote, change: GridCellNoteChange) => a.rowKey === change.rowKey && a.columnKey === change.columnKey
  const onCellNotesChange = (next: GridCellNote[], change: GridCellNoteChange) => {
    log('notesChange', { next: next.map((n) => ({ ...n })), change: JSON.parse(JSON.stringify(change)) })
    setLastChange(`${change.type} ${String(change.rowKey)} / ${change.columnKey}`)
    setNotes(next)
    saveNote(change).catch((error: Error) => {
      setNotes((current) => {
        const now = current.find((n) => sameCell(n, change)) ?? null
        if (now !== change.note) return current
        const rest = current.filter((n) => !sameCell(n, change))
        return change.previous ? [...rest, change.previous] : rest
      })
      log('noteSaveFailed', { change: JSON.parse(JSON.stringify(change)) })
      toast(`${error.message}: ${String(change.rowKey)} の「${change.columnKey}」`, 'error')
    })
  }

  const duplicateRow = (rowKey: unknown) => {
    setRows((current) => {
      const index = current.findIndex((row) => row.id === rowKey)
      if (index < 0) return current
      const copy = { ...current[index], id: createEmptyHandover().id }
      return [...current.slice(0, index + 1), copy, ...current.slice(index + 1)]
    })
  }

  const getContextMenuItems =
    MENU_MODE === 'standard'
      ? undefined
      : MENU_MODE === 'names'
        ? (): GridContextMenuItemName[] => ['copy', 'paste', 'separator', 'note', 'separator', 'filterByValue', 'sortAscending', 'sortDescending']
        : (p: GridContextMenuParams<Handover>): (GridContextMenuItem | GridContextMenuItemName)[] => [
            ...(p.defaultItems ?? []),
            'separator',
            { label: 'この行を複製', shortcut: 'Ctrl+Shift+D', onSelect: () => duplicateRow(p.target.rowKey) },
            { label: '担当に連絡', onSelect: () => toast(`${p.target.row?.staff ?? ''} さんに連絡します`) },
          ]

  const save = async () => {
    const grid = gridRef.current
    if (!grid) return
    const changes = grid.getChanges()
    if (changes.rowCount === 0 && !changes.addedCount && !changes.removedCount) return toast('保存する変更はありません')
    try {
      await saveRows(changes.rows.map((c) => c.row))
      grid.markChangesSaved(changes)
      toast(`${changes.rows.length} 行を保存しました(追加 ${changes.addedCount ?? 0} / 削除 ${changes.removedCount ?? 0})`)
    } catch (error) {
      toast((error as Error).message, 'error')
    }
  }

  return (
    <div className={dark ? 'app dark' : 'app'}>
      <header className="toolbar">
        <h1>当番の申し送り</h1>
        <span className="badge">React 版</span>
        <button type="button" onClick={() => setVisible((v) => !v)}>{visible ? '表を隠す' : '表を出す'}</button>
        <button type="button" onClick={() => void save()}>保存</button>
        <button type="button" onClick={() => log('openCellNote', gridRef.current?.openCellNote() ?? null)}>選んだセルにメモ</button>
        <button
          type="button"
          onClick={() => {
            const viewRow = gridRef.current?.getViewRowIndex('H-015000') ?? -1
            const col = gridRef.current?.getColIndex('content') ?? -1
            log('openCellNoteFar', { viewRow, col, opened: gridRef.current?.openCellNote(viewRow, col) ?? null })
          }}
        >
          15000 行目の内容にメモ
        </button>
        <button type="button" disabled={!loaded} onClick={() => { setLoaded(false); void Promise.all([fetchRows(), fetchNotes()]).then(([r, n]) => { setRows(r); setNotes(n); setLoaded(true) }) }}>{loaded ? '取り直す' : '読み込み中…'}</button>
        <button type="button" onClick={() => { const d = gridRef.current?.getExportData({ includeNotes: true }); log('exportNotes', d?.notes); toast(`メモ ${d?.notes?.length ?? 0} 件を書き出しました`) }}>メモを書き出す</button>
        <button type="button" onClick={() => setDark((d) => !d)}>{dark ? 'ライト' : 'ダーク'}</button>
        <span className="status-text">{lastChange}</span>
      </header>
      <div className="grid-area">
        {visible ? (
          <SpreadsheetGrid
            ref={gridRef}
            rows={rows}
            columns={columns}
            onColumnsChange={(next) => { log('columnsChange', next.map((c) => c.key)); setColumns(next) }}
            onRowsChange={(next) => { log('rowsChange', { length: next.length }); setRows(next) }}
            rowKeyGetter={(row) => row.id}
            createRow={createEmptyHandover}
            enableContextMenu="standard"
            getContextMenuItems={getContextMenuItems}
            cellNotes={notes}
            onCellNotesChange={onCellNotesChange}
            trackChanges={{ rows: true }}
            loading={!loaded}
            height="100%"
            theme={dark ? 'dark' : 'light'}
          />
        ) : (
          <p className="hidden-note">表を隠しています</p>
        )}
      </div>
      <div className="toasts">
        {toasts.map((t) => <div key={t.id} className={`toast toast--${t.tone}`}>{t.text}</div>)}
      </div>
    </div>
  )
}
