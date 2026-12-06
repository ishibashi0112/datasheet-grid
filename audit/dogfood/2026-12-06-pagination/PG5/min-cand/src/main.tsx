// 最小再現(Solid)。?pg=1 でページ送り(20 行)、?async=1 で createSignal(async) + <Loading>、?find=1 で find={{ replace: true }}
import { render } from '@solidjs/web'
import { createSignal, Loading, Show, isPending } from 'solid-js'
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid-solid'
import '@ishibashi0112/spreadsheet-grid-solid/style.css'

type Row = { id: number; name: string; qty: number }
const make = () => Array.from({ length: 200 }, (_, i) => ({ id: i + 1, name: `品目 ${i + 1}`, qty: i }))
const columns: GridColumn<Row>[] = [
  { key: 'name', title: '名前', width: 200, editable: true },
  { key: 'qty', title: '数', width: 100, editable: true },
]
const q = new URLSearchParams(location.search)
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

function App() {
  let grid: SpreadsheetGridHandle<Row> | undefined
  const [rows, setRows] = createSignal<Row[]>(make())
  const [loading, setLoading] = createSignal(false)
  const [shown, setShown] = createSignal(true)
  const [asyncKey, setAsyncKey] = createSignal(0)
  const extra = () => ({
    ...(q.get('pg') ? { pagination: { pageSize: 20 } } : {}),
    ...(q.get('find') ? { find: { replace: true } } : {}),
    ...(q.get('tc') ? { trackChanges: true } : {}),
    ...(q.get('fill') ? { fillHandle: true } : {}),
    ...(q.get('total') ? { totalRow: true } : {}),
  })
  ;(window as any).__min = {
    grid: () => grid,
    rows: () => rows(),
    reload: () => { setLoading(true); setTimeout(() => setLoading(false), 2000) },
    hide: () => setShown(false),
    refetch: () => setAsyncKey((k) => k + 1),
    shrink: () => setRows(make().slice(0, 30)),
  }
  const AsyncGrid = () => {
    const [asyncRows, setAsyncRows] = createSignal<Row[]>(async () => { asyncKey(); await sleep(300); return make() })
    return <SpreadsheetGrid ref={(h) => (grid = h)} rows={asyncRows()} columns={columns} onRowsChange={(n) => setAsyncRows(n)} rowKeyGetter={(r) => r.id} height={500} loading={q.get('ld') ? isPending(() => asyncRows()) : false} {...extra()} />
  }
  return (
    <Show when={shown()}>
      {q.get('async') ? (
        <Loading fallback={<p>読み込み中…</p>}>
          <AsyncGrid />
        </Loading>
      ) : (
        <SpreadsheetGrid ref={(h) => (grid = h)} rows={rows()} columns={columns} onRowsChange={(n) => setRows(n)} rowKeyGetter={(r) => r.id} height={500} loading={loading()} {...extra()} />
      )}
    </Show>
  )
}
render(() => <App />, document.getElementById('root')!)
