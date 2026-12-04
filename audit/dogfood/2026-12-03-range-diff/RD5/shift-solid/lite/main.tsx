// Solid 版の createSpreadsheetGrid で差分の表示と範囲の飾り(機能の部品の有無)
import { render } from '@solidjs/web'
import { createSignal } from 'solid-js'
import { createSpreadsheetGrid, standardFeatures, changeTrackingFeature, diffViewFeature, rangeDecorationsFeature, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid-solid'
import '@ishibashi0112/spreadsheet-grid-solid/style.css'
import { createDraft, createPublished, type Shift } from '../src/data'

const v = new URLSearchParams(location.search).get('v') ?? '0'
const Grid = createSpreadsheetGrid({
  features:
    v === '0' ? { ...standardFeatures }
    : v === '1' ? { ...standardFeatures, diffView: diffViewFeature }
    : { ...standardFeatures, changeTracking: changeTrackingFeature, diffView: diffViewFeature, rangeDecorations: rangeDecorationsFeature },
})
const columns: GridColumn<Shift>[] = [
  { key: 'id', title: 'ID', width: 90 },
  { key: 'date', title: '日付', width: 120, editable: true },
  { key: 'staff', title: '担当', width: 130, editable: true },
  { key: 'memo', title: 'メモ', width: 200, editable: true },
]
const published = createPublished()
const draft = createDraft(published)
function App() {
  const [rows, setRows] = createSignal(draft.rows)
  let grid!: SpreadsheetGridHandle<Shift>
  ;(window as any).__lite = { get grid() { return grid } }
  return <Grid ref={grid} rows={rows()} columns={columns} onRowsChange={(n) => setRows(n)} rowKeyGetter={(r) => r.id} height="100%"
    trackChanges={{ baseline: published, showRemoved: true }}
    rangeDecorations={[{ id: 'a', rowKeys: [rows()[2].id], columnKeys: ['staff'], label: '佐藤' }]} />
}
render(() => <App />, document.getElementById('root')!)
