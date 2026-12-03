// 備品の貸し出しの一覧(5,000 行)。行は ?mode=store なら createStore、それ以外は signal の配列で持つ。
import { createSignal, createStore, reconcile, Show } from 'solid-js'
import {
  SpreadsheetGrid,
  type FindChangeParams,
  type GridChangesSummary,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid-solid'
import '@ishibashi0112/spreadsheet-grid-solid/style.css'
import { columnGroups, columns } from './columns'
import { createLendings, type Lending } from './data'
import { saveLendings, seedServer, serverDebug, setFailNext } from './fakeServer'

const params = new URLSearchParams(location.search)
const MODE = params.get('mode') === 'store' ? 'store' : 'signal'
const ROW_COUNT = Number(params.get('rows') ?? 5000)

export function App() {
  const initial = createLendings(ROW_COUNT)
  seedServer(initial)

  let readRows: () => readonly Lending[]
  let writeRows: (next: Lending[]) => void
  let mutateStore: ((fn: (rows: Lending[]) => void) => void) | undefined
  if (MODE === 'store') {
    const [state, setState] = createStore({ rows: initial })
    readRows = () => state.rows
    mutateStore = (fn) => setState((s) => { fn(s.rows) })
    writeRows = (next) =>
      setState((s) => {
        reconcile(next, 'id')(s.rows)
      })
  } else {
    const [rows, setRows] = createSignal(initial)
    readRows = rows
    writeRows = (next) => setRows(next)
  }

  let grid!: SpreadsheetGridHandle<Lending>
  const [visible, setVisible] = createSignal(true)
  const [dark, setDark] = createSignal(false)
  const [unsaved, setUnsaved] = createSignal<GridChangesSummary>({ rowCount: 0, cellCount: 0 })
  const [saving, setSaving] = createSignal(false)
  const [message, setMessage] = createSignal('')
  const [findState, setFindState] = createSignal<FindChangeParams | null>(null)
  let rowsChangeCount = 0
  const rowsChangeLog: { t: number; gridInDom: boolean; changedMemo: number }[] = []

  const onRowsChange = (next: Lending[]) => {
    rowsChangeCount += 1
    const prev = readRows()
    let changedMemo = 0
    for (let i = 0; i < next.length; i++) if (next[i] !== prev[i] && next[i]?.memo !== prev[i]?.memo) changedMemo++
    rowsChangeLog.push({ t: performance.now(), gridInDom: !!document.querySelector('.ssg-root'), changedMemo })
    writeRows(next)
  }

  const save = async () => {
    if (saving()) return
    if (grid.getInvalidCells().length > 0) {
      setMessage('入力に誤りがあるセルがあります')
      return
    }
    const changes = grid.getChanges()
    if (changes.rowCount === 0) return
    setSaving(true)
    setMessage('保存中…')
    try {
      const result = await saveLendings(
        changes.rows.map(({ rowKey, columnKeys, row }) => ({ id: rowKey as number, columnKeys, row })),
      )
      grid.markChangesSaved(changes)
      setMessage(`${result.savedIds.length} 行を保存しました`)
    } catch (error) {
      setMessage(`保存に失敗しました: ${(error as Error).message}`)
    } finally {
      setSaving(false)
    }
  }

  const replaceOldOffice = async () => {
    grid.openFind({ query: '旧本社', replace: true })
    const { replaced, skipped } = await grid.replaceAll('新本社')
    setMessage(`${replaced} 件を置換、${skipped} 件は飛ばしました`)
  }

  // Playwright から中を見るための口(実アプリでは置かない)
  ;(window as unknown as { __app: unknown }).__app = {
    mode: MODE,
    rows: () => JSON.parse(JSON.stringify(readRows())) as Lending[],
    rowsRef: () => readRows(),
    grid: () => grid,
    server: serverDebug,
    rowsChangeCount: () => rowsChangeCount,
    rowsChangeLog: () => rowsChangeLog,
    mutateStore: (fn: (rows: Lending[]) => void) => mutateStore?.(fn),
    unsaved: () => unsaved(),
    message: () => message(),
    findState: () => findState(),
    setFailNext,
  }

  return (
    <div class="app">
      <header class="toolbar">
        <h1>備品の貸し出し({MODE === 'store' ? 'store' : 'signal'})</h1>
        <button type="button" data-testid="save" disabled={saving() || unsaved().rowCount === 0} onClick={() => void save()}>
          {saving() ? '保存中…' : '保存'}
        </button>
        <button type="button" data-testid="open-replace" onClick={() => grid.openFind({ replace: true })}>
          置換
        </button>
        <button type="button" data-testid="replace-office" onClick={() => void replaceOldOffice()}>
          「旧本社」を「新本社」に直す
        </button>
        <button type="button" data-testid="undo" onClick={() => grid.undo()}>
          元に戻す
        </button>
        <button type="button" data-testid="toggle-grid" onClick={() => setVisible((v) => !v)}>
          {visible() ? '表を隠す' : '表を出す'}
        </button>
        <label>
          <input
            type="checkbox"
            data-testid="dark"
            checked={dark()}
            onChange={(e) => {
              setDark(e.currentTarget.checked)
              document.documentElement.classList.toggle('dark', e.currentTarget.checked)
            }}
          />
          ダーク
        </label>
        <label>
          <input type="checkbox" data-testid="fail-next" onChange={(e) => setFailNext(e.currentTarget.checked)} />
          次の保存を失敗させる
        </label>
      </header>
      <div class="status">
        <span data-testid="unsaved">
          未保存 {unsaved().rowCount} 行・{unsaved().cellCount} セル
        </span>
        <span data-testid="find-state">
          {findState()?.open ? `検索「${findState()?.query}」${findState()?.matchCount} 件` : ''}
        </span>
        <span data-testid="message" class={{ error: message().includes('失敗'), ok: message().includes('保存しました') }}>
          {message()}
        </span>
      </div>
      <div class="grid-area">
        <Show when={visible()}>
          <SpreadsheetGrid
            ref={grid}
            rows={readRows()}
            columns={columns}
            columnGroups={columnGroups}
            onRowsChange={onRowsChange}
            rowKeyGetter={(row) => row.id}
            height="100%"
            theme={dark() ? 'dark' : 'light'}
            find={{ replace: true }}
            onFindChange={setFindState}
            copyFormat="rich"
            copyHeaders
            trackChanges
            onChangesChange={setUnsaved}
          />
        </Show>
      </div>
    </div>
  )
}
