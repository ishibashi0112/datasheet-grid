// 作業の木(2,000 行)+ AI のチャット(Claude / OpenAI の形)
import { createSignal, createStore, For, reconcile, Show } from 'solid-js'
import {
  SpreadsheetGrid,
  type GridCellRef,
  type GridChangesSummary,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid-solid'
import { createGridAgentTools, type GridAgentConfirmRequest } from '@ishibashi0112/spreadsheet-grid-solid/ai'
import '@ishibashi0112/spreadsheet-grid-solid/style.css'
import { createTasks, type Task } from './data'
import { columns } from './columns'
import { askClaude } from './agent/claude'
import { askOpenAI } from './agent/openai'
import type { ChatEvent } from './agent/events'

const EXAMPLES = [
  'TK0153 へ移って',
  'PJ03 の作業を上から読んで',
  'TK0010 の担当に 鈴木 一郎 を足して',
  'PJ02 の名前と工数と進みを直して',
  'PJ01 の設計の作業を読んで要約して',
  '選んだ所を読んで',
  '社外秘メモを読んで',
]

// 切り分け用: ?nonew で入力行なし、?nofollow で activeCellFollows なし
const params = new URLSearchParams(location.search)

export function App() {
  const [state, setState] = createStore({ rows: createTasks() })
  let grid!: SpreadsheetGridHandle<Task>
  let newSeq = 0
  // 入力行で足す作業の親(最後に選んだ行の工程)
  let currentParent: string | null = 'PJ01-1'

  const [events, setEvents] = createSignal<ChatEvent[]>([])
  const [busy, setBusy] = createSignal(false)
  const [provider, setProvider] = createSignal<'claude' | 'openai'>('claude')
  const [text, setText] = createSignal('')
  const [askBeforeWrite, setAskBeforeWrite] = createSignal(true)
  const [pendingConfirm, setPendingConfirm] = createSignal<{ request: GridAgentConfirmRequest; resolve: (ok: boolean) => void } | null>(null)
  const [changes, setChanges] = createSignal<GridChangesSummary>({ rowCount: 0, cellCount: 0 })
  const [saveLog, setSaveLog] = createSignal('')

  const pushEvent = (e: ChatEvent) => setEvents((prev) => [...prev, e])

  const agentTools = createGridAgentTools({
    grid: () => grid,
    columns, // グリッドと同じ列定義
    name: 'tasks',
    description: 'プロジェクトの作業の木(プロジェクト > 工程 > 作業)',
    columnHints: { hours: '時間', secretMemo: false }, // false の列は AI に見せない
    readRows: true,
    readSelection: true,
    editCells: true,
    confirm: (request) => {
      if (!askBeforeWrite()) return true
      return new Promise<boolean>((resolve) => setPendingConfirm({ request, resolve }))
    },
    onToolCall: (call) => {
      ;(window as any).__at3.toolCalls.push(JSON.parse(JSON.stringify(call)))
    },
  })

  const answerConfirm = (ok: boolean) => {
    const pending = pendingConfirm()
    setPendingConfirm(null)
    pending?.resolve(ok)
  }

  const send = async (message: string, via: 'claude' | 'openai' = provider()) => {
    if (!message.trim() || busy()) return
    setBusy(true)
    pushEvent({ kind: 'user', text: message, provider: via })
    try {
      if (via === 'claude') await askClaude(agentTools, message, pushEvent)
      else await askOpenAI(agentTools, message, pushEvent)
    } catch (error) {
      pushEvent({ kind: 'error', text: String(error) })
    } finally {
      setBusy(false)
      ;(window as any).__at3.doneCount += 1
    }
  }

  const save = async () => {
    grid.commitNewRow()
    const c = grid.getChanges()
    const payload = {
      insert: c.added?.map(({ row }) => row) ?? [],
      update: c.rows.map(({ rowKey, row, columnKeys }) => ({ id: rowKey, columnKeys, row })),
      delete: c.removed?.map(({ rowKey }) => rowKey) ?? [],
    }
    const res = await fetch('/api/save', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) })
    if (res.ok) {
      grid.markChangesSaved(c)
      setSaveLog(`保存しました(追加 ${payload.insert.length} / 更新 ${payload.update.length} / 削除 ${payload.delete.length})`)
    }
  }

  const onActiveCellChange = (cell: GridCellRef<Task> | null) => {
    if (!cell || !cell.row) return
    const row = cell.row
    // 作業の行なら同じ工程、工程の行ならその工程
    currentParent = row.id.startsWith('TK') ? row.parentId : row.id.includes('-') ? row.id : `${row.id}-1`
  }

  // 試験のために外から見られるようにする
  ;(window as any).__at3 = {
    grid: () => grid,
    agentTools,
    rows: () => state.rows,
    toolCalls: [] as unknown[],
    rowsChanges: [] as number[],
    doneCount: 0,
    send,
    setProvider,
    setAskBeforeWrite,
    answerConfirm,
    pendingConfirm,
  }

  return (
    <div class="app">
      <header class="toolbar">
        <h1>作業の木</h1>
        <button type="button" onClick={() => grid.collapseAllTreeRows()}>すべて閉じる</button>
        <button type="button" onClick={() => grid.expandAllTreeRows()}>すべて開く</button>
        <button type="button" onClick={() => grid.focusNewRow()}>作業を追加</button>
        <button type="button" disabled={changes().cellCount === 0 && (changes().addedCount ?? 0) === 0 && (changes().removedCount ?? 0) === 0} onClick={() => void save()}>
          保存
        </button>
        <span class="hint" data-testid="changes">
          未保存 {changes().rowCount} 行 / {changes().cellCount} セル / 追加 {changes().addedCount ?? 0} / 削除 {changes().removedCount ?? 0}
        </span>
        <span class="hint" data-testid="save-log">{saveLog()}</span>
      </header>
      <div class="main">
        <div class="grid-wrap">
          <SpreadsheetGrid
            ref={grid}
            height="100%"
            globalFilterMatch="both"
            rows={state.rows}
            onRowsChange={(next) => {
              ;(window as any).__at3?.rowsChanges.push(next.length)
              setState((s) => {
                reconcile(next, 'id')(s.rows)
              })
            }}
            columns={columns}
            rowKeyGetter={(row) => row.id}
            treeData={{ getParentKey: (row) => row.parentId, column: 'name', defaultOpenDepth: 1 }}
            createRow={() => {
              newSeq += 1
              return {
                id: `NEW${String(newSeq).padStart(3, '0')}`,
                parentId: currentParent,
                name: '',
                assignees: [],
                startDate: null,
                hours: null,
                progress: 'todo',
                secretMemo: '',
              }
            }}
            newRow={params.has('nonew') ? undefined : { placeholder: '作業名を入力して追加' }}
            trackChanges={{ rows: true }}
            onChangesChange={setChanges}
            activeCellFollows={params.has('nofollow') ? undefined : 'row'}
            onActiveCellChange={onActiveCellChange}
            find
          />
        </div>
        <aside class="chat">
          <div class="chat-head">
            <label>
              <input type="radio" name="provider" checked={provider() === 'claude'} onChange={() => setProvider('claude')} /> Claude
            </label>
            <label>
              <input type="radio" name="provider" checked={provider() === 'openai'} onChange={() => setProvider('openai')} /> OpenAI
            </label>
            <label>
              <input type="checkbox" checked={askBeforeWrite()} onChange={(e) => setAskBeforeWrite(e.currentTarget.checked)} /> 書く前に確認
            </label>
          </div>
          <div class="examples">
            <For each={EXAMPLES}>{(ex) => <button type="button" disabled={busy()} onClick={() => void send(ex)}>{ex}</button>}</For>
          </div>
          <ol class="log" data-testid="chat-log">
            <For each={events()}>
              {(e) => (
                <li class={`log-${e.kind}`}>
                  <Show when={e.kind === 'tool'} fallback={<span>{(e as { text: string }).text}</span>}>
                    <details>
                      <summary>🔧 {(e as { name: string }).name}</summary>
                      <pre>入力: {JSON.stringify((e as { input: unknown }).input)}</pre>
                      <pre>結果: {JSON.stringify((e as { output: unknown }).output, null, 1)}</pre>
                    </details>
                  </Show>
                </li>
              )}
            </For>
          </ol>
          <form
            class="chat-form"
            onSubmit={(e) => {
              e.preventDefault()
              const t = text()
              setText('')
              void send(t)
            }}
          >
            <input value={text()} onInput={(e) => setText(e.currentTarget.value)} placeholder="AI に頼む(例: 進行中の作業を工数の多い順に)" />
            <button type="submit" disabled={busy()}>送る</button>
          </form>
        </aside>
      </div>
      <Show when={pendingConfirm()}>
        {(p) => (
          <div class="modal-back">
            <div class="modal" role="dialog" aria-modal="true" aria-label="AI の書き込みの確認">
              <p data-testid="confirm-summary">{p().request.summary}</p>
              <ul class="confirm-list">
                <For each={p().request.edits.slice(0, 10)}>
                  {(edit) => (
                    <li>
                      {String(edit.rowKey)} / {String(edit.columnKey)} ← {JSON.stringify(edit.value)}
                    </li>
                  )}
                </For>
              </ul>
              <div class="modal-buttons">
                <button type="button" onClick={() => answerConfirm(false)}>やめる</button>
                <button type="button" class="primary" onClick={() => answerConfirm(true)}>書く</button>
              </div>
            </div>
          </div>
        )}
      </Show>
    </div>
  )
}