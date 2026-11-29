// 最小再現(G6-01): 範囲を選んでから、その左にあるグループを閉じると、選択とアクティブセルが同じ「表示の位置」のまま
// 別の列を指し、Delete で選んでいない列が消える。
import { render } from '@solidjs/web'
import { createSignal } from 'solid-js'
import { SpreadsheetGrid, type GridColumn, type GridColumnGroup, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid-solid'
import '@ishibashi0112/spreadsheet-grid-solid/style.css'

type Row = { id: number } & Record<string, string | number>
const keys = ['a1', 'a2', 'a3', 'b1', 'b2', 'b3', 'c1', 'c2', 'c3']
const columns: GridColumn<Row>[] = keys.map((key) => ({ key, title: key, width: 70 }))
const columnGroups: GridColumnGroup[] = [
  { key: 'A', title: 'A', collapsible: true, children: ['a1', 'a2', 'a3'] },
  { key: 'B', title: 'B', collapsible: true, children: ['b1', 'b2', 'b3'] },
  { key: 'C', title: 'C', collapsible: true, children: ['c1', 'c2', 'c3'] },
]

function App() {
  const [rows, setRows] = createSignal<Row[]>(
    Array.from({ length: 5 }, (_, i) => ({ id: i, ...Object.fromEntries(keys.map((k) => [k, `${k}-${i}`])) }) as Row),
  )
  let grid!: SpreadsheetGridHandle<Row>
  ;(window as any).min = { grid: () => grid, rows }
  return (
    <SpreadsheetGrid
      ref={grid}
      rows={rows()}
      onRowsChange={setRows}
      columns={columns}
      columnGroups={columnGroups}
      rowKeyGetter={(r) => r.id}
      height="100%"
    />
  )
}
render(() => <App />, document.getElementById('root')!)
