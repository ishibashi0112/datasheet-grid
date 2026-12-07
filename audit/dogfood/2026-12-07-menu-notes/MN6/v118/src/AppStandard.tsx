// 経費精算の明細(1.18.0 の書き方)。右クリックは標準の項目 + 自分の項目、メモは画面で書く。
import { useCallback, useMemo, useRef, useState } from 'react'
import {
  SpreadsheetGrid,
  numberFormatter,
  type GridChangesSummary,
  type GridColumn,
  type GridCellNote,
  type GridCellNoteChange,
  type GridContextMenuItem,
  type GridContextMenuItemName,
  type GridContextMenuParams,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid'
import '@ishibashi0112/spreadsheet-grid/style.css'
import { CATEGORIES, DEPTS, STATUSES, createClaims, createLines, saveToServer, type Claim, type ClaimLine } from './data'
import { log } from './log'

const toOptions = (values: readonly string[]) => values.map((value) => ({ value, label: value }))
const params = new URLSearchParams(location.search)
const MOTION = (params.get('motion') ?? 'auto') as 'auto' | 'off'
const ROWS = Number(params.get('rows') ?? 2000)
const MENU_OFF = params.get('menu') === 'off'
const READ_ONLY = params.get('ro') === '1'
const THEME = (params.get('theme') ?? 'light') as 'light' | 'dark'

const columns: GridColumn<Claim>[] = [
  { key: 'claimNo', title: '申請番号', width: 120, pinned: 'left', filterType: 'text' },
  { key: 'applicant', title: '申請者', width: 130, editable: true, filterType: 'text' },
  { key: 'dept', title: '部門', width: 110, editable: true, editor: { type: 'select', options: toOptions(DEPTS) }, filterType: 'set' },
  { key: 'category', title: '科目', width: 120, editable: true, editor: { type: 'select', options: toOptions(CATEGORIES) }, filterType: 'set' },
  {
    key: 'amount',
    title: '金額',
    width: 120,
    align: 'right',
    editable: true,
    editor: { type: 'number', min: 0 },
    valueFormatter: numberFormatter(),
    filterType: 'number',
    validate: ({ value }) => value === null || Number(value) >= 0 || '0 以上で入力してください',
    cellNote: ({ value }) => (typeof value === 'number' && value >= 100000 ? '10 万円以上: 部長の承認が要ります' : undefined),
  },
  { key: 'date', title: '申請日', width: 130, editable: true, editor: { type: 'date' }, filterType: 'dateSet' },
  { key: 'memo', title: '備考', width: 200, flex: 1, editable: true, filterType: 'text' },
  {
    key: 'status',
    title: '状態',
    width: 100,
    pinned: 'right',
    editable: true,
    editor: { type: 'select', options: toOptions(STATUSES) },
    filterType: 'set',
  },
]

const lineColumns: GridColumn<ClaimLine>[] = [
  { key: 'item', title: '内訳', width: 160, editable: true },
  { key: 'qty', title: '数量', width: 80, align: 'right', editable: true, editor: { type: 'number', min: 0 } },
  { key: 'unitPrice', title: '単価', width: 100, align: 'right', editable: true, editor: { type: 'number', min: 0 }, valueFormatter: numberFormatter() },
]

const rowKeyGetter = (row: Claim) => row.id
let nextNewId = 100000
const createRow = (): Claim => {
  nextNewId += 1
  return { id: nextNewId, claimNo: `NEW-${nextNewId}`, applicant: '', dept: '営業部', category: '交通費', amount: null, date: '2026-12-07', status: '申請中', memo: '' }
}
const initialNotes: GridCellNote[] = [
  { rowKey: 2, columnKey: 'applicant', text: '領収書の原本は郵送済み' },
  { rowKey: 5, columnKey: 'amount', text: '前年の同じ時期より多い\n内訳を確認' },
  { rowKey: 7, columnKey: 'status', text: '監査で確認済み(システム)', readOnly: true },
]
const lineKeyGetter = (row: ClaimLine) => row.id

export function AppStandard() {
  const [rows, setRows] = useState(() => createClaims(ROWS))
  const [lines, setLines] = useState(createLines)
  const [summary, setSummary] = useState<GridChangesSummary>({ rowCount: 0, cellCount: 0 })
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const gridRef = useRef<SpreadsheetGridHandle<Claim>>(null)
  const lineGridRef = useRef<SpreadsheetGridHandle<ClaimLine>>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const rowsRef = useRef(rows)
  rowsRef.current = rows

  // デバッグ用(Playwright から読む)
  ;(window as unknown as Record<string, unknown>).__app = {
    grid: () => gridRef.current,
    lineGrid: () => lineGridRef.current,
    rows: () => rowsRef.current,
    lines: () => lines,
    notes: () => notesRef.current,
  }

  const handleRowsChange = useCallback((next: Claim[]) => {
    log('onRowsChange', { length: next.length, changed: diffRows(rowsRef.current, next) })
    setRows(next)
  }, [])

  const getContextMenuItems = useCallback((p: GridContextMenuParams<Claim>): (GridContextMenuItem | GridContextMenuItemName)[] => {
    const grid = gridRef.current
    const defaults = p.defaultItems ?? []
    if (p.target.type === 'rowHeader') {
      const rowKey = p.target.rowKey
      const row = p.target.row
      return [
        ...defaults,
        'separator',
        {
          id: 'dup',
          label: '行を複製',
          shortcut: 'Ctrl+D',
          onSelect: () => {
            const current = rowsRef.current
            const index = current.findIndex((r) => r.id === rowKey)
            const nextId = Math.max(...current.map((r) => r.id)) + 1
            const copy = { ...row, id: nextId, claimNo: `EX-${String(24000 + nextId).padStart(6, '0')}`, status: '申請中' }
            grid?.applyRows([...current.slice(0, index + 1), copy, ...current.slice(index + 1)])
          },
        },
      ]
    }
    const { column, rowKey, row } = p.target
    if (column.key === 'memo') return [] // 備考の列はブラウザのメニュー
    return [
      ...defaults,
      'separator',
      { kind: 'label', label: '申請' },
      {
        id: 'approve',
        label: '承認する',
        shortcut: 'Ctrl+Shift+A',
        disabled: row.status !== '申請中',
        onSelect: () => grid?.applyRows(rowsRef.current.map((r) => (r.id === rowKey ? { ...r, status: '承認済' } : r))),
      },
      {
        id: 'csv-selection',
        label: '選択範囲を CSV 出力',
        disabled: !p.isTargetSelected,
        onSelect: () => log('menu:csv-selection', { csv: grid?.exportCsv({ scope: 'selection' }) }),
      },
    ]
  }, [])

  const [notes, setNotes] = useState<GridCellNote[]>(initialNotes)
  const notesRef = useRef(notes)
  notesRef.current = notes
  const handleNotesChange = useCallback((next: GridCellNote[], change: GridCellNoteChange) => {
    log('onCellNotesChange', { next, change })
    const before = notesRef.current
    setNotes(next)
    saveToServer(change).then(
      () => log('note:saved', { type: change.type, rowKey: change.rowKey, columnKey: change.columnKey }),
      (error: Error) => {
        log('note:error', { message: error.message })
        setMessage(`メモを保存できませんでした: ${error.message}`)
        // 失敗したら、この変更だけを戻す(ほかのメモはそのまま)
        setNotes((current) => {
          const others = current.filter((n) => !(n.rowKey === change.rowKey && n.columnKey === change.columnKey))
          return change.previous ? [...others, change.previous] : others
        })
        void before
      },
    )
  }, [])

  const save = async () => {
    const grid = gridRef.current
    const changes = grid?.getChanges()
    if (!grid || !changes || changes.rowCount === 0) return
    setSaving(true)
    setMessage('保存中…')
    log('save:start', { rowCount: changes.rowCount, cellCount: changes.cellCount })
    try {
      await saveToServer(changes.rows.map((c) => c.row))
      grid.markChangesSaved(changes)
      setMessage(`${changes.rowCount} 行を保存しました`)
      log('save:ok', {})
    } catch (error) {
      setMessage(String((error as Error).message))
      log('save:error', { message: (error as Error).message })
    } finally {
      setSaving(false)
    }
  }

  const exportData = () => {
    const data = gridRef.current?.getExportData({ scope: 'view', includeNotes: true })
    log('export', { columns: data?.columns.map((c) => c.title), first: data?.rows[0]?.map((c) => c.value), rowCount: data?.rows.length, notes: data?.notes })
    const csv = gridRef.current?.exportCsv({ scope: 'view' }) ?? ''
    log('exportCsv', { head: csv.split('\n').slice(0, 3).join('\n'), length: csv.length })
  }

  const total = useMemo(() => rows.reduce((sum, r) => sum + (r.amount ?? 0), 0), [rows])

  return (
    <div className="app">
      <header className="toolbar">
        <h1>経費精算の明細</h1>
        <button type="button" onClick={save} disabled={saving || summary.cellCount === 0} data-testid="save">
          保存({summary.rowCount} 行 / {summary.cellCount} セル)
        </button>
        <button type="button" onClick={exportData} data-testid="export">
          書き出し
        </button>
        <button type="button" onClick={() => dialogRef.current?.showModal()} data-testid="open-dialog">
          内訳を開く
        </button>
        <span className="message" data-testid="message">
          {message}
        </span>
        <span className="total">合計 {total.toLocaleString('ja-JP')} 円</span>
      </header>
      <div className="grid-area">
        <SpreadsheetGrid<Claim>
          ref={gridRef}
          ariaLabel="経費精算の明細"
          rows={rows}
          columns={columns}
          onRowsChange={handleRowsChange}
          rowKeyGetter={rowKeyGetter}
          height="100%"
          motion={MOTION}
          theme={THEME}
          enableRowSelection
          trackChanges
          onChangesChange={(s) => {
            log('onChangesChange', s)
            setSummary(s)
          }}
          enableContextMenu={MENU_OFF ? false : 'standard'}
          readOnly={READ_ONLY}
          createRow={createRow}
          getContextMenuItems={getContextMenuItems}
          cellNotes={notes}
          onCellNotesChange={handleNotesChange}
          onContextMenuOpen={(p) =>
            log('onContextMenuOpen', {
              type: p.target.type,
              rowIndex: p.target.rowIndex,
              col: p.target.type === 'cell' ? p.target.column.key : null,
              isTargetSelected: p.isTargetSelected,
              revert: (p.revertItems ?? []).map((i) => i.id),
              defaultItems: p.defaultItems,
              selection: p.selection,
            })
          }
          onCellClick={(p) => log('onCellClick', { rowKey: p.rowKey, col: p.columnKey, value: p.value })}
          onCellDoubleClick={(p) => log('onCellDoubleClick', { rowKey: p.rowKey, col: p.columnKey })}
          onActiveCellChange={(c) => log('onActiveCellChange', c ? { rowKey: c.rowKey, col: c.columnKey, rowIndex: c.rowIndex, colIndex: c.colIndex } : null)}
          onRowSelectionChange={(m) => log('onRowSelectionChange', m)}
          onFiltersChange={(f) => log('onFiltersChange', f)}
          onSortChange={(s) => log('onSortChange', s)}
          onUndoRedoStateChange={(s) => log('onUndoRedoStateChange', s)}
          onPasteSkipped={(p) => log("onPasteSkipped", { count: p.cells.length })}
        />
      </div>
      <dialog ref={dialogRef} className="line-dialog" aria-label="内訳">
        <h2>EX-024001 の内訳</h2>
        <div style={{ width: 380 }}>
          <SpreadsheetGrid<ClaimLine>
            ref={lineGridRef}
            ariaLabel="内訳"
            rows={lines}
            columns={lineColumns}
            onRowsChange={(next) => {
              log('lines:onRowsChange', { length: next.length })
              setLines(next)
            }}
            rowKeyGetter={lineKeyGetter}
            motion={MOTION}
            showTopBar={false}
            enableContextMenu="standard"
            createRow={() => ({ id: Date.now(), item: '', qty: null, unitPrice: null })}
            getContextMenuItems={(p) => [
              ...(p.defaultItems ?? []),
              'separator',
              {
                id: 'line-delete',
                label: '内訳を削除',
                danger: true,
                onSelect: () => lineGridRef.current?.applyRows(lines.filter((l) => l.id !== p.target.rowKey)),
              },
            ]}
            onContextMenuOpen={(p) => log('lines:onContextMenuOpen', { rowIndex: p.target.rowIndex })}
          />
        </div>
        <form method="dialog">
          <button type="submit" data-testid="close-dialog">
            閉じる
          </button>
        </form>
      </dialog>
    </div>
  )
}

function diffRows(prev: readonly Claim[], next: readonly Claim[]) {
  const prevById = new Map(prev.map((r) => [r.id, r]))
  const out: unknown[] = []
  for (const r of next) {
    const p = prevById.get(r.id)
    if (!p) out.push({ added: r.id })
    else if (p !== r) {
      const cols = (Object.keys(r) as (keyof Claim)[]).filter((k) => p[k] !== r[k])
      out.push({ id: r.id, ...Object.fromEntries(cols.map((k) => [k, [p[k], r[k]]])) })
    }
    prevById.delete(r.id)
  }
  for (const id of prevById.keys()) out.push({ removed: id })
  return out.slice(0, 20)
}
