// 当番の申し送り(20,000 行)。行とメモは擬似サーバーから読み、メモは onCellNotesChange で楽観的に反映して保存する。
//   ?rows=store で行を createStore で持つ版、既定は signal の配列で持つ版。
//   ?menu=custom で標準の項目と自分の項目を混ぜたメニュー。
import { For, Show, createSignal, createStore, onSettled, reconcile } from 'solid-js'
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
} from '@ishibashi0112/spreadsheet-grid-solid'
import '@ishibashi0112/spreadsheet-grid-solid/style.css'
import { CATEGORIES, SHIFTS, STATUSES, STORES, createEmptyHandover, type Handover } from './data'
import { fetchNotes, fetchRows, saveNote, saveRows } from './fakeServer'

const params = new URLSearchParams(location.search)
const ROWS_MODE = params.get('rows') === 'store' ? 'store' : 'signal'
const READ_ONLY = params.get('readonly') === '1'
const PAGE_LAYOUT = params.get('layout') === 'page'
const MENU_MODE = params.get('menu') === 'custom' ? 'custom' : params.get('menu') === 'names' ? 'names' : 'standard'

const toOptions = (values: readonly string[]) => values.map((value) => ({ value, label: value }))

const initialColumns: GridColumn<Handover>[] = [
  { key: 'date', title: '日付', width: 120, pinned: 'left', editable: true, editor: { type: 'date' }, filterType: 'dateSet' },
  { key: 'store', title: '店舗', width: 100, editable: true, editor: { type: 'select', options: toOptions(STORES) }, filterType: 'set' },
  { key: 'staff', title: '担当', width: 120, editable: true, filterType: 'text' },
  { key: 'category', title: '区分', width: 100, editable: true, editor: { type: 'select', options: toOptions(CATEGORIES) }, filterType: 'set' },
  {
    key: 'count',
    title: '件数',
    width: 90,
    align: 'right',
    editable: true,
    editor: { type: 'number', min: 0, integer: true },
    filterType: 'number',
    // 列の定義から決めるメモ(書いたメモと並べて出る)
    cellNote: ({ value }) => (value === 0 ? '件数が 0 件です(記入漏れ?)' : undefined),
  },
  { key: 'content', title: '内容', width: 280, editable: true, filterType: 'text' },
  { key: 'shift', title: '時間帯', width: 90, editable: true, editor: { type: 'select', options: toOptions(SHIFTS) }, filterType: 'set' },
  { key: 'checker', title: '確認者', width: 120, editable: true, filterType: 'text' },
  { key: 'due', title: '期限', width: 120, editable: true, editor: { type: 'date' }, filterType: 'dateSet' },
  { key: 'customers', title: '来客数', width: 90, align: 'right', editable: true, editor: { type: 'number' }, filterType: 'number' },
  {
    key: 'sales',
    title: '売上',
    width: 120,
    align: 'right',
    editable: true,
    editor: { type: 'number' },
    valueFormatter: numberFormatter({ maximumFractionDigits: 0 }),
    filterType: 'number',
  },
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

const mn5: { log: LogEntry[]; mode: string; menu: string; grid?: unknown; getRows?: () => Handover[]; getNotes?: () => GridCellNote[]; toasts?: () => Toast[]; setNotesFromServer?: (l: GridCellNote[]) => void; removeRowFromServer?: (id: string) => void; reverseRowsFromServer?: () => void } = { log: [], mode: ROWS_MODE, menu: MENU_MODE }
;(window as unknown as { __mn5: typeof mn5 }).__mn5 = mn5
const log = (kind: string, detail: unknown) => {
  ;(mn5.log as LogEntry[]).push({ t: Math.round(performance.now()), kind, detail })
}

export function App() {
  // 行: signal の版と store の版
  const [rowsSignal, setRowsSignal] = createSignal<Handover[]>([])
  const [state, setState] = createStore<{ rows: Handover[] }>({ rows: [] })
  const rows = () => (ROWS_MODE === 'store' ? state.rows : rowsSignal())
  const applyRows = (next: Handover[]) => {
    if (ROWS_MODE === 'store') {
      setState((s) => {
        reconcile(next, 'id')(s.rows)
      })
    } else {
      setRowsSignal(next)
    }
  }

  const [columns, setColumns] = createSignal(initialColumns)
  const [notes, setNotes] = createSignal<GridCellNote[]>([])
  const [loaded, setLoaded] = createSignal(false)
  const [visible, setVisible] = createSignal(true)
  const [dark, setDark] = createSignal(false)
  const [toasts, setToasts] = createSignal<Toast[]>([])
  const [saving, setSaving] = createSignal(false)
  const [lastChange, setLastChange] = createSignal<string>('')
  let toastId = 0
  // 点検用: 今の行とメモを外から読めるようにする
  mn5.getRows = () => rows()
  mn5.getNotes = () => notes()
  mn5.toasts = () => toasts()
  mn5.setNotesFromServer = (list: GridCellNote[]) => setNotes(list)
  mn5.removeRowFromServer = (id: string) => applyRows(rows().filter((r) => r.id !== id))
  mn5.reverseRowsFromServer = () => applyRows([...rows()].reverse())
  let grid: SpreadsheetGridHandle<Handover> | undefined

  const toast = (text: string, tone: Toast['tone'] = 'info') => {
    const id = ++toastId
    setToasts((list) => [...list, { id, text, tone }])
    setTimeout(() => setToasts((list) => list.filter((x) => x.id !== id)), 4000)
  }

  onSettled(() => {
    void Promise.all([fetchRows(), fetchNotes()]).then(([fetched, fetchedNotes]) => {
      applyRows(fetched)
      setNotes(fetchedNotes)
      setLoaded(true)
      log('loaded', { rows: fetched.length, notes: fetchedNotes.length })
    })
  })

  const sameCell = (a: GridCellNote, change: GridCellNoteChange) => a.rowKey === change.rowKey && a.columnKey === change.columnKey

  const onCellNotesChange = (next: GridCellNote[], change: GridCellNoteChange) => {
    log('notesChange', { next: next.map((n) => ({ ...n })), change: JSON.parse(JSON.stringify(change)) })
    setLastChange(`${change.type} ${String(change.rowKey)} / ${change.columnKey}`)
    setNotes(next) // 楽観的に反映
    saveNote(change).catch((error: Error) => {
      // 失敗したら、そのセルのメモがまだこの変更のままのときだけ前へ戻す(後から書き直していたら残す)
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
    const current = rows()
    const index = current.findIndex((row) => row.id === rowKey)
    if (index < 0) return
    const copy = { ...current[index], id: createEmptyHandover().id }
    applyRows([...current.slice(0, index + 1), copy, ...current.slice(index + 1)])
    toast(`${String(rowKey)} を複製しました`)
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
            {
              label: '担当に連絡',
              onSelect: () => toast(`${p.target.row?.staff ?? ''} さんに連絡します`),
            },
          ]

  const save = async () => {
    if (!grid) return
    const changes = grid.getChanges()
    if (changes.rowCount === 0 && !changes.addedCount && !changes.removedCount) {
      toast('保存する変更はありません')
      return
    }
    setSaving(true)
    try {
      await saveRows(changes.rows.map((c) => c.row))
      grid.markChangesSaved(changes)
      toast(`${changes.rows.length} 行を保存しました(追加 ${changes.addedCount ?? 0} / 削除 ${changes.removedCount ?? 0})`)
    } catch (error) {
      toast((error as Error).message, 'error')
    } finally {
      setSaving(false)
    }
  }

  const reload = () => {
    setLoaded(false)
    void Promise.all([fetchRows(), fetchNotes()]).then(([fetched, fetchedNotes]) => {
      applyRows(fetched)
      setNotes(fetchedNotes)
      setLoaded(true)
      log('reloaded', { rows: fetched.length })
    })
  }

  const exportNotes = () => {
    if (!grid) return
    const data = grid.getExportData({ includeNotes: true })
    log('exportNotes', data.notes)
    toast(`メモ ${data.notes?.length ?? 0} 件を書き出しました`)
  }

  return (
    <div class={`${dark() ? 'app dark' : 'app'}${PAGE_LAYOUT ? ' app--page' : ''}`}>
      <header class="toolbar">
        <h1>当番の申し送り</h1>
        <span class="badge">{ROWS_MODE === 'store' ? '行: store' : '行: signal'}</span>
        <button type="button" onClick={() => setVisible((v) => !v)}>
          {visible() ? '表を隠す' : '表を出す'}
        </button>
        <button type="button" disabled={saving()} onClick={() => void save()}>
          {saving() ? '保存中…' : '保存'}
        </button>
        <button type="button" onClick={() => log('openCellNote', grid?.openCellNote() ?? null)}>
          選んだセルにメモ
        </button>
        <button
          type="button"
          data-testid="far-note"
          onClick={() => {
            const viewRow = grid?.getViewRowIndex('H-015000') ?? -1
            const col = grid?.getColIndex('content') ?? -1
            log('openCellNoteFar', { viewRow, col, opened: grid?.openCellNote(viewRow, col) ?? null })
          }}
        >
          15000 行目の内容にメモ
        </button>
        <button type="button" disabled={!loaded()} onClick={reload}>
          {loaded() ? '取り直す' : '読み込み中…'}
        </button>
        <button type="button" onClick={exportNotes}>
          メモを書き出す
        </button>
        <button type="button" onClick={() => setDark((d) => !d)}>
          {dark() ? 'ライト' : 'ダーク'}
        </button>
        <span class="status-text" data-testid="last-change">
          {lastChange()}
        </span>
      </header>
      <div class="grid-area">
        <Show when={visible()} fallback={<p class="hidden-note">表を隠しています</p>}>
          <SpreadsheetGrid
            ref={(handle) => {
              grid = handle
              mn5.grid = handle
            }}
            rows={rows()}
            columns={columns()}
            onColumnsChange={(next) => {
              log('columnsChange', next.map((c) => c.key))
              setColumns(next)
            }}
            onRowsChange={(next) => {
              log('rowsChange', { length: next.length })
              applyRows(next)
            }}
            rowKeyGetter={(row) => row.id}
            createRow={createEmptyHandover}
            enableContextMenu="standard"
            getContextMenuItems={getContextMenuItems}
            cellNotes={notes()}
            onCellNotesChange={onCellNotesChange}
            trackChanges={{ rows: true }}
            readOnly={READ_ONLY}
            loading={!loaded()}
            height="100%"
            theme={dark() ? 'dark' : 'light'}
          />
        </Show>
      </div>
      <Show when={PAGE_LAYOUT}>
        <section class="page-spacer">
          <h2>引き継ぎの手順</h2>
          <p>表の下にも説明が続くページ(ページ全体がスクロールする配置の確認用)。</p>
        </section>
      </Show>
      <div class="toasts">
        <For each={toasts()}>{(t) => <div class={`toast toast--${t.tone}`}>{t.text}</div>}</For>
      </div>
    </div>
  )
}