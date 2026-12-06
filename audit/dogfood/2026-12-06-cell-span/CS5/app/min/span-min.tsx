// 最小の再現: 縦に長い結合(100 行)と 5 行の結合。Ctrl+Home / Ctrl+↑ の位置・置換の数・<Show> で外した後の cellSpans
import { render } from '@solidjs/web'
import { createSignal, Show } from 'solid-js'
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid-solid'
import '@ishibashi0112/spreadsheet-grid-solid/style.css'

type Row = { id: number; team: string; sub: string; name: string }
const columns: GridColumn<Row>[] = [
  { key: 'team', title: 'チーム', width: 120, spanRows: true },
  { key: 'sub', title: '班', width: 120, spanRows: true },
  { key: 'name', title: '名前', width: 200 },
]
function App() {
  let grid!: SpreadsheetGridHandle<Row>
  const [shown, setShown] = createSignal(true)
  const [rows, setRows] = createSignal<Row[]>(
    Array.from({ length: 300 }, (_, i) => ({ id: i + 1, team: ['A', 'B', 'C'][Math.floor(i / 100)]!, sub: `班${Math.floor(i / 5) + 1}`, name: `名前${i + 1}` })),
  )
  ;(window as any).__min = { rows: () => rows(), grid: () => grid, setShown }
  return (
    <>
      <button onClick={() => setShown(!shown())}>表を隠す</button>
      <div style={{ height: '600px' }}>
        <Show when={shown()}>
          <SpreadsheetGrid
            ref={grid}
            rows={rows()}
            columns={columns}
            onRowsChange={(next) => setRows(next)}
            rowKeyGetter={(row) => row.id}
            find={{ replace: true }}
            height="100%"
          />
        </Show>
      </div>
    </>
  )
}
render(() => <App />, document.getElementById('root')!)
