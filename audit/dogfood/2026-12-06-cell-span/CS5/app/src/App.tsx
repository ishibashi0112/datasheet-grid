import { createSignal, createStore, reconcile, Show, onSettled, flush } from 'solid-js'
import { SpreadsheetGrid, type SpreadsheetGridHandle, type GridChanges } from '@ishibashi0112/spreadsheet-grid-solid'
import { columns as initialColumns } from './columns'
import type { GridColumn } from '@ishibashi0112/spreadsheet-grid-solid'
import { fetchShifts, saveShifts, type SaveItem } from './server'
import type { Shift } from './data'

const params = new URLSearchParams(location.search)
const MODE = params.get('mode') === 'store' ? 'store' : 'signal'

// 記録(点検のスクリプトが読む)
const rowsChangeLog: { at: number; changedIds: string[]; count: number }[] = []
;(window as any).__rowsChangeLog = rowsChangeLog

function diffIds(prev: readonly Shift[], next: readonly Shift[]): string[] {
  const byId = new Map(prev.map((r) => [r.id, r]))
  const out: string[] = []
  for (const r of next) {
    const p = byId.get(r.id)
    if (!p || p !== r) {
      if (!p || JSON.stringify(p) !== JSON.stringify(r)) out.push(r.id)
    }
  }
  return out
}

export function App() {
  let grid!: SpreadsheetGridHandle<Shift>
  const [loading, setLoading] = createSignal(true)
  const [error, setError] = createSignal<string | null>(null)
  const [message, setMessage] = createSignal('')
  const [unsaved, setUnsaved] = createSignal(0)
  const [shown, setShown] = createSignal(true)
  const [dark, setDark] = createSignal(params.get('dark') === '1')
  const [saving, setSaving] = createSignal(false)
  const [cols, setCols] = createSignal<GridColumn<Shift>[]>(initialColumns)

  // signal の版と store の版
  const [rowsSig, setRowsSig] = createSignal<Shift[]>([])
  const [state, setState] = createStore<{ rows: Shift[] }>({ rows: [] })
  const rows = () => (MODE === 'store' ? state.rows : rowsSig())
  const setRows = (next: Shift[]) => {
    const prev = rows()
    rowsChangeLog.push({ at: Date.now(), changedIds: diffIds(prev, next), count: next.length })
    if (MODE === 'store') setState((s) => { reconcile(next, 'id')(s.rows) })
    else setRowsSig(next)
  }

  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await fetchShifts()
      if (MODE === 'store') setState((s) => { reconcile(data, 'id')(s.rows) })
      else setRowsSig(data)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setLoading(false)
    }
  }

  onSettled(() => {
    void load()
  })

  const save = async () => {
    if (!grid) return
    const changes: GridChanges<Shift> = grid.getChanges()
    if (changes.rows.length === 0) {
      setMessage('保存する変更はありません')
      return
    }
    const items: SaveItem[] = changes.rows.map(({ rowKey, row, columnKeys }) => ({ id: String(rowKey), columnKeys: [...columnKeys], row: { ...row } }))
    ;(window as any).__lastSaveItems = items
    setSaving(true)
    try {
      const saved = await saveShifts(items)
      grid.markChangesSaved(changes)
      // サーバーが返した行(更新者)を保存済みとして入れる
      const byId = new Map(saved.map((r) => [r.id, r]))
      grid.applyRows((cur) => cur.map((r) => {
        const s = byId.get(r.id)
        return s ? { ...r, updatedBy: s.updatedBy } : r
      }), { asSaved: true })
      setMessage(`${items.length} 行を保存しました`)
    } catch (e) {
      setMessage((e as Error).message)
    } finally {
      setSaving(false)
    }
  }

  const exportSpans = () => {
    const d = grid.getExportData({ includeCellSpans: true })
    ;(window as any).__lastExport = d
    setMessage(`書き出し: ${d.rows.length} 行・結合 ${d.cellSpans?.length ?? 0} 個`)
  }

  const downloadCsv = () => {
    ;(window as any).__lastCsv = grid.exportCsv()
    grid.downloadCsv('当番表.csv')
  }

  ;(window as any).__app = {
    grid: () => grid,
    rows,
    mode: MODE,
    setShown: (v: boolean) => { setShown(v); flush() },
  }

  return (
    <div class="page">
      <header class="toolbar">
        <h1>店舗の当番表</h1>
        <span class="mode">行の持ち方: {MODE === 'store' ? 'store' : 'signal'}</span>
        <button onClick={() => void load()} disabled={loading()}>再読み込み</button>
        <button onClick={() => void save()} disabled={saving() || unsaved() === 0}>保存{unsaved() ? `(${unsaved()} 行)` : ''}</button>
        <button onClick={() => grid.revertChanges()} disabled={unsaved() === 0}>変更を取り消す</button>
        <button onClick={exportSpans}>書き出し(結合つき)</button>
        <button onClick={downloadCsv}>CSV</button>
        <button onClick={() => setShown((v) => !v)}>{shown() ? '表を隠す' : '表を出す'}</button>
        <label><input type="checkbox" checked={dark()} onChange={(e) => setDark(e.currentTarget.checked)} /> ダーク</label>
        <span class="msg" data-testid="msg">{message()}</span>
        <Show when={error()}>{(err) => <span class="err">{err()} <button onClick={() => void load()}>もう一度</button></span>}</Show>
      </header>
      <main class={dark() ? 'grid-wrap dark' : 'grid-wrap'}>
        <Show when={shown()} fallback={<p class="hidden-note">表を隠しています</p>}>
          <SpreadsheetGrid
            ref={grid}
            rows={rows()}
            columns={cols()}
            onColumnsChange={setCols}
            onRowsChange={setRows}
            rowKeyGetter={(row) => row.id}
            loading={loading()}
            trackChanges
            onChangesChange={({ rowCount }) => setUnsaved(rowCount)}
            find={{ replace: true }}
            copyFormat="rich"
            onPasteSkipped={(p) => {
              ;(window as any).__pasteSkipped = ((window as any).__pasteSkipped ?? []).concat([p.cells.map((c) => ({ rowKey: c.rowKey, columnKey: c.columnKey, reason: c.reason, text: c.text }))])
              setMessage(`貼り付けで ${p.cells.length} セルを書きませんでした`)
            }}
            canEditCell={(_r, _c, row, column) => !(row.closed && column.key !== 'note')}
            theme={dark() ? 'dark' : 'light'}
            height="100%"
          />
        </Show>
      </main>
    </div>
  )
}
