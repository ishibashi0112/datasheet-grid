// 行グルーピング(1.8.0 と比べるため)。区分 → 仕入先でまとめる
import { render } from '@solidjs/web'
import { createSignal } from 'solid-js'
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid-solid'
import '@ishibashi0112/spreadsheet-grid-solid/style.css'
import { createBom, type BomRow } from './data'
import { amountOf } from './columns'

const columns: GridColumn<BomRow>[] = [
  { key: 'kind', title: '区分', width: 100, rowGroup: true },
  { key: 'supplier', title: '仕入先', width: 120, rowGroup: true },
  { key: 'name', title: '品名', width: 260 },
  { key: 'qty', title: '数量', width: 90 },
  { key: 'amount', title: '金額', width: 120, getValue: amountOf, aggFunc: 'sum', editable: false },
]
function App() {
  const [rows, setRows] = createSignal(createBom())
  let grid!: SpreadsheetGridHandle<BomRow>
  ;(window as unknown as { getGrid: () => unknown }).getGrid = () => grid
  return <SpreadsheetGrid ref={grid} rows={rows()} onRowsChange={(n) => setRows(n)} rowKeyGetter={(r) => r.id} columns={columns} height={600} />
}
render(() => <App />, document.getElementById('root')!)
