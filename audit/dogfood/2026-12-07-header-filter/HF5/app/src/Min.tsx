// HF5 の最小再現(1 ファイル)。?case=ime / ?case=tear / ?case=warn
import { render } from '@solidjs/web'
import { createSignal } from 'solid-js'
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid-solid'
import '@ishibashi0112/spreadsheet-grid-solid/style.css'

type Row = { id: number; name: string; qty: number; shop: string }
const NAMES = ['佐藤 太郎', '鈴木 花子', '佐藤 彩', '田中 一郎', '鈴木 健']
const SHOPS = ['渋谷店', '新宿店']
const initial: Row[] = Array.from({ length: 30 }, (_, i) => ({ id: i + 1, name: NAMES[i % 5], qty: i, shop: SHOPS[i % 2] }))
const kase = new URLSearchParams(location.search).get('case') ?? 'ime'
const columns: GridColumn<Row>[] = [
  { key: 'name', title: '担当', width: 140, filterType: 'text' },
  { key: 'qty', title: '件数', width: 100, filterType: 'numberSet', editor: { type: 'number' } },
  // case=warn: set の列に filterConditions: 2 を書く(開発時に 1 回警告のはず)
  { key: 'shop', title: '店舗', width: 100, filterType: 'set', ...(kase === 'warn' ? { filterConditions: 2 as const } : {}) },
]
declare global { interface Window { __grid?: SpreadsheetGridHandle<Row> } }

function Min() {
  const [rows, setRows] = createSignal(initial)
  return (
    <SpreadsheetGrid
      ref={(h) => { window.__grid = h }}
      rows={rows()}
      onRowsChange={setRows}
      rowKeyGetter={(r) => r.id}
      columns={columns}
      height="100%"
      headerFilters={kase === 'ops1' ? { operators: true } : true}
      filterConditions={kase === 'ops1' ? undefined : 2}
    />
  )
}
render(() => <Min />, document.getElementById('root')!)
