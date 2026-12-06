// 最小の再現: rows を createStore で持ち、README のとおり reconcile で戻す。編集 → Ctrl+Z で戻るか。
import { render } from '@solidjs/web'
import { createStore, reconcile } from 'solid-js'
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid-solid'
import '@ishibashi0112/spreadsheet-grid-solid/style.css'

type Row = { id: number; name: string; team: string }
const columns: GridColumn<Row>[] = [
  { key: 'team', title: 'チーム', width: 120, spanRows: new URLSearchParams(location.search).get('span') === '1' },
  { key: 'name', title: '名前', width: 200 },
]
function App() {
  let grid!: SpreadsheetGridHandle<Row>
  const [state, setState] = createStore<{ rows: Row[] }>({
    rows: Array.from({ length: 20 }, (_, i) => ({ id: i + 1, name: `名前${i + 1}`, team: i < 5 ? 'A' : 'B' })),
  })
  ;(window as any).__min = { rows: () => state.rows.map((r) => ({ ...r })), grid: () => grid }
  return (
    <SpreadsheetGrid
      ref={grid}
      rows={state.rows}
      columns={columns}
      onRowsChange={(next) => setState((s) => { reconcile(next, 'id')(s.rows) })}
      rowKeyGetter={(row) => row.id}
      height="100%"
    />
  )
}
render(() => <App />, document.getElementById('root')!)
