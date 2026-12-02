// 最小の構成で警告と挙動を見る(?case=...)
import { render } from '@solidjs/web'
import { createSignal } from 'solid-js'
import {
  SpreadsheetGrid,
  createSpreadsheetGrid,
  standardFeatures,
  treeDataFeature,
  type GridColumn,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid-solid'
import '@ishibashi0112/spreadsheet-grid-solid/style.css'

type Row = { id: string | number; parentId: string | number | null; name: string; amount: number; group: string }
const caseName = new URLSearchParams(location.search).get('case') ?? 'ok'

const base: Row[] = [
  { id: 'a', parentId: null, name: '製品A', amount: 0, group: 'x' },
  { id: 'a1', parentId: 'a', name: '組立A1', amount: 0, group: 'x' },
  { id: 'a1x', parentId: 'a1', name: '部品A1x', amount: 10, group: 'y' },
  { id: 'a1y', parentId: 'a1', name: '部品A1y', amount: 20, group: 'y' },
  { id: 'a2', parentId: 'a', name: '部品A2', amount: 30, group: 'x' },
  { id: 'b', parentId: null, name: '製品B', amount: 0, group: 'y' },
  { id: 'b1', parentId: 'b', name: '部品B1', amount: 5, group: 'y' },
]

let rowsInit: Row[] = base
if (caseName === 'childFirst') rowsInit = [base[2], base[3], base[1], base[4], base[0], base[6], base[5]]
if (caseName === 'cycle') rowsInit = [...base, { id: 'c', parentId: 'd', name: '循環C', amount: 1, group: 'x' }, { id: 'd', parentId: 'c', name: '循環D', amount: 2, group: 'x' }]
if (caseName === 'self') rowsInit = [...base, { id: 's', parentId: 's', name: '自分が親', amount: 3, group: 'x' }]
if (caseName === 'orphan') rowsInit = [...base, { id: 'o', parentId: 'zzz', name: '親がいない', amount: 4, group: 'x' }]
if (caseName === 'numKey') rowsInit = base.map((r, i) => ({ ...r, id: i + 1, parentId: r.parentId == null ? null : String(base.findIndex((x) => x.id === r.parentId) + 1) }))
if (caseName === 'dupKey') rowsInit = [...base, { id: 'a1x', parentId: 'b', name: '重複キー', amount: 7, group: 'x' }]

const columns: GridColumn<Row>[] = [
  { key: 'name', title: '品名', width: 200 },
  { key: 'group', title: 'グループ', width: 100, rowGroup: caseName === 'combo' ? true : undefined },
  { key: 'amount', title: '金額', width: 100, aggFunc: 'sum' },
]

const LiteGrid = createSpreadsheetGrid({ features: { ...standardFeatures } })
const LiteTreeGrid = createSpreadsheetGrid({ features: { ...standardFeatures, treeData: treeDataFeature } })

function App() {
  const [rows, setRows] = createSignal<Row[]>(rowsInit)
  let grid!: SpreadsheetGridHandle<Row>
  ;(window as unknown as { getGrid: () => unknown }).getGrid = () => grid
  ;(window as unknown as { getRows: () => unknown }).getRows = () => rows()
  const common = {
    columns,
    onRowsChange: (next: Row[]) => setRows(next),
    treeData: {
      getParentKey: (row: Row) => row.parentId,
      column: caseName === 'badColumn' ? 'nonexistent' : 'name',
      defaultOpenDepth: (caseName === 'badDepth' ? -1 : caseName.startsWith('find') ? 0 : 'all') as number | 'all',
    },
    totalRow: true,
    height: 400,
  }
  if (caseName === 'find') return <SpreadsheetGrid ref={grid} rows={rows()} rowKeyGetter={(r) => r.id} {...common} find />
  if (caseName === 'findFlat') return <SpreadsheetGrid ref={grid} rows={rows()} rowKeyGetter={(r) => r.id} columns={columns} onRowsChange={(next: Row[]) => setRows(next)} height={400} find />
  if (caseName === 'lite') return <LiteGrid ref={grid} rows={rows()} rowKeyGetter={(r) => r.id} {...common} />
  if (caseName === 'liteTree') return <LiteTreeGrid ref={grid} rows={rows()} rowKeyGetter={(r) => r.id} {...common} />
  if (caseName === 'noKey') return <SpreadsheetGrid ref={grid} rows={rows()} {...common} />
  if (caseName === 'combo')
    return (
      <SpreadsheetGrid
        ref={grid}
        rows={rows()}
        rowKeyGetter={(r) => r.id}
        {...common}
        labelRow={{ isLabelRow: (r) => r.name === '製品B', getLabel: (r) => r.name }}
        enableRowDrag
        detailRow={{ render: (ctx) => <div>詳細 {ctx.row.name}</div> }}
      />
    )
  if (caseName === 'ssrm')
    return (
      <SpreadsheetGrid
        ref={grid}
        rowKeyGetter={(r) => r.id}
        {...common}
        dataSource={{ getRows: async () => ({ rows: base, totalRowCount: base.length }) }}
      />
    )
  return <SpreadsheetGrid ref={grid} rows={rows()} rowKeyGetter={(r) => r.id} {...common} />
}

render(() => <App />, document.getElementById('root')!)
