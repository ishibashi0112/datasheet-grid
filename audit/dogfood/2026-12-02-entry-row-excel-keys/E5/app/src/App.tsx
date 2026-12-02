// 見積明細(5,000 行)。入力行で明細を足し、変更の追跡で足した行・直したセル・消した行をまとめて保存する。
//   行は signal で持つ版(?mode=signal、既定)と store で持つ版(?mode=store)の両方を同じ画面で試せる。
import { Show, createSignal } from 'solid-js'
import { createStore, reconcile } from 'solid-js'
import {
  SpreadsheetGrid,
  numberFormatter,
  type GridChangesSummary,
  type GridColumn,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid-solid'
import '@ishibashi0112/spreadsheet-grid-solid/style.css'
import { CATEGORIES, createEmptyLine, createLines, type Line } from './data'
import { createFakeServer, type FailMode } from './server'

const params = new URLSearchParams(location.search)
const modeParam = params.get('mode')
const mode: 'signal' | 'store' | 'store-reconcile' =
  modeParam === 'store' ? 'store' : modeParam === 'store-reconcile' ? 'store-reconcile' : 'signal'
const ROW_COUNT = Number(params.get('rows') ?? 5000)

const initialLines = createLines(ROW_COUNT)
const server = createFakeServer(initialLines)

const yen = numberFormatter({ maximumFractionDigits: 0 })

const columns: GridColumn<Line>[] = [
  {
    key: 'code',
    title: '品番',
    width: 120,
    pinned: 'left',
    editable: true,
    filterType: 'text',
    validate: ({ value }) => (typeof value === 'string' && value.trim() !== '') || '品番を入力してください',
  },
  { key: 'name', title: '品名', width: 200, minWidth: 160, flex: 1, editable: true, filterType: 'text' },
  {
    key: 'qty',
    title: '数量',
    width: 90,
    align: 'right',
    editable: true,
    editor: { type: 'number', min: 0, integer: true },
    valueFormatter: numberFormatter(),
    filterType: 'number',
    aggFunc: 'sum',
  },
  {
    key: 'unitPrice',
    title: '単価',
    width: 110,
    align: 'right',
    editable: true,
    editor: { type: 'number', min: 0 },
    valueFormatter: yen,
    filterType: 'number',
  },
  {
    key: 'amount',
    title: '金額',
    width: 160,
    align: 'right',
    editable: false,
    getValue: (row) => (row.qty != null && row.unitPrice != null ? row.qty * row.unitPrice : null),
    valueFormatter: yen,
    aggFunc: 'sum',
  },
  {
    key: 'category',
    title: '区分',
    width: 100,
    editable: true,
    editor: { type: 'select', options: CATEGORIES.map((value) => ({ value, label: value })) },
    filterType: 'set',
    // 区分を色付きの札で出す(ctx は JSX の中で読む)
    renderCell: (ctx) => (
      <span class="cat" data-cat={String(ctx.value ?? '')} data-render-key={String(ctx.rowKey)}>
        {String(ctx.value ?? '')}
      </span>
    ),
  },
  { key: 'dueDate', title: '納期', width: 130, editable: true, editor: { type: 'date' }, filterType: 'dateSet' },
]

const rowKey = (row: Line) => row.id

// 入力行が createRow を呼んだ回数(採番が飛ばないかを見る)
let createRowCalls = 0
const createRow = () => {
  createRowCalls++
  return createEmptyLine()
}

export function App() {
  // 行の持ち方: signal か store
  const [signalRows, setSignalRows] = createSignal<Line[]>(initialLines)
  const [state, setState] = createStore<{ rows: Line[] }>({ rows: initialLines })
  const rows = (): Line[] => (mode === 'signal' ? signalRows() : state.rows)
  const setRows = (next: Line[]) => {
    if (mode === 'store') {
      setState((s) => {
        s.rows = next
      })
    } else if (mode === 'store-reconcile') {
      setState((s) => {
        reconcile(next, 'id')(s.rows)
      })
    } else {
      setSignalRows(next)
    }
  }

  let grid: SpreadsheetGridHandle<Line> | undefined
  const [newRowOn, setNewRowOn] = createSignal(params.get('newRow') !== '0')
  const [showGrid, setShowGrid] = createSignal(true)
  const [summary, setSummary] = createSignal<GridChangesSummary>({ rowCount: 0, cellCount: 0, addedCount: 0, removedCount: 0 })
  const [selectedCount, setSelectedCount] = createSignal(0)
  const [saving, setSaving] = createSignal(false)
  const [message, setMessage] = createSignal('')
  const [failMode, setFailMode] = createSignal<FailMode>('random')
  const activeLog: unknown[] = []

  const dirty = () => {
    const s = summary()
    return s.rowCount + (s.addedCount ?? 0) + (s.removedCount ?? 0) > 0
  }

  const save = async () => {
    if (!grid || saving()) return
    const changes = grid.getChanges()
    if (changes.rowCount === 0 && !changes.addedCount && !changes.removedCount) {
      setMessage('保存する変更はありません')
      return
    }
    // 足した行と直したセルの入力の検査
    const added = new Set((changes.added ?? []).map((a) => a.rowKey))
    const changed = new Set(changes.rows.flatMap((c) => c.columnKeys.map((key) => `${String(c.rowKey)}:${key}`)))
    const invalid = grid
      .getInvalidCells()
      .filter((cell) => added.has(cell.rowKey) || changed.has(`${String(cell.rowKey)}:${cell.columnKey}`))
    if (invalid.length > 0) {
      setMessage(`入力に誤りがあります(${invalid.length} か所)`)
      return
    }
    setSaving(true)
    setMessage('保存しています…')
    try {
      const serverRows = await server.save({
        insert: changes.added?.map(({ row }) => row) ?? [],
        update: changes.rows.map(({ rowKey, row, columnKeys }) => ({ id: String(rowKey), columnKeys, row })),
        delete: changes.removed?.map(({ rowKey }) => String(rowKey)) ?? [],
      })
      // 送った内容だけを保存済みにしてから、サーバーが直した値を保存済みの値として取り込む
      grid.markChangesSaved(changes)
      grid.applyRows(serverRows, { asSaved: true })
      setMessage(
        `保存しました(追加 ${changes.addedCount ?? 0} 行・更新 ${changes.rowCount} 行・削除 ${changes.removedCount ?? 0} 行)`,
      )
    } catch (error) {
      setMessage(`保存できませんでした: ${(error as Error).message}`)
    } finally {
      setSaving(false)
    }
  }

  const removeSelected = () => {
    if (!grid) return
    const keys = new Set(grid.getSelectedRowKeys())
    if (keys.size === 0) return
    grid.applyRows(rows().filter((row) => !keys.has(row.id)))
  }

  ;(window as unknown as { __e5: unknown }).__e5 = {
    mode,
    grid: () => grid,
    rows: () => rows(),
    server,
    summary: () => summary(),
    setShowGrid,
    setNewRowOn,
    createRowCalls: () => createRowCalls,
    activeLog,
  }

  return (
    <div class="app">
      <header class="toolbar">
        <h1>見積明細 Q-2026-1234</h1>
        <span class="mode">
          行の持ち方:
          <label>
            <input type="radio" name="mode" checked={mode === 'signal'} onChange={() => (location.search = '?mode=signal')} />
            signal
          </label>
          <label>
            <input type="radio" name="mode" checked={mode === 'store'} onChange={() => (location.search = '?mode=store')} />
            store
          </label>
          <label>
            <input
              type="radio"
              name="mode"
              checked={mode === 'store-reconcile'}
              onChange={() => (location.search = '?mode=store-reconcile')}
            />
            store(reconcile)
          </label>
        </span>
        <label>
          件名 <input type="text" id="subject" value="〇〇工場 搬送設備 更新工事" size={28} />
        </label>
        <label>
          <input
            type="checkbox"
            id="toggle-new-row"
            checked={newRowOn()}
            onChange={(e) => setNewRowOn(e.currentTarget.checked)}
          />
          入力行
        </label>
        <label>
          <input type="checkbox" id="toggle-grid" checked={showGrid()} onChange={(e) => setShowGrid(e.currentTarget.checked)} />
          表を表示
        </label>
      </header>
      <div class="toolbar">
        <button type="button" id="btn-save" disabled={!dirty() || saving()} onClick={() => void save()}>
          {saving() ? '保存中…' : '保存'}
        </button>
        <button type="button" id="btn-add" onClick={() => grid?.focusNewRow()}>
          明細を追加
        </button>
        <button type="button" id="btn-remove" disabled={selectedCount() === 0} onClick={removeSelected}>
          選んだ行を消す({selectedCount()})
        </button>
        <button type="button" id="btn-revert" disabled={!dirty()} onClick={() => grid?.revertChanges()}>
          すべて取り消す
        </button>
        <label>
          保存の失敗:
          <select id="fail-mode" value={failMode()} onChange={(e) => {
            const value = e.currentTarget.value as FailMode
            setFailMode(value)
            server.setFailMode(value)
          }}>
            <option value="random">5 回に 1 回</option>
            <option value="never">失敗しない</option>
            <option value="always">いつも失敗</option>
          </select>
        </label>
        <span class="status" id="status">
          未保存: 変更 {summary().rowCount} 行 / {summary().cellCount} セル・追加 {summary().addedCount ?? 0} 行・削除{' '}
          {summary().removedCount ?? 0} 行
        </span>
        <span class="message" id="message">
          {message()}
        </span>
      </div>
      <div class="grid-area">
        <Show when={showGrid()} fallback={<p class="hidden-note">表を隠しています</p>}>
          <SpreadsheetGrid
            ref={(handle) => (grid = handle)}
            rows={rows()}
            onRowsChange={(next) => setRows(next)}
            columns={columns}
            rowKeyGetter={rowKey}
            createRow={createRow}
            newRow={newRowOn() ? { placeholder: '品番を入力して明細を追加' } : false}
            trackChanges={{ rows: true }}
            onChangesChange={(next) => setSummary(next)}
            excelShortcuts
            enableRowSelection
            onRowSelectionChange={() => setSelectedCount(grid?.getSelectedRowCount() ?? 0)}
            totalRow
            onActiveCellChange={(ref) => {
              activeLog.push(ref ? { rowKey: ref.rowKey, rowIndex: ref.rowIndex, sourceRowIndex: ref.sourceRowIndex, columnKey: ref.columnKey, code: (ref.row as Line | undefined)?.code } : null)
            }}
            getRowClassName={(row) => {
              return row.qty != null && row.unitPrice != null && row.qty * row.unitPrice >= 1_000_000 ? 'row-large' : undefined
            }}
            height="100%"
            theme="auto"
          />
        </Show>
      </div>
    </div>
  )
}
