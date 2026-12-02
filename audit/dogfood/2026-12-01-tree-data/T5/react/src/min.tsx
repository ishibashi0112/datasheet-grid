import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { SpreadsheetGrid, type GridColumn } from '@ishibashi0112/spreadsheet-grid'
import '@ishibashi0112/spreadsheet-grid/style.css'
type Row = { id: string | number; parentId: string | number | null; name: string; amount: number }
const caseName = new URLSearchParams(location.search).get('case') ?? 'ok'
const base: Row[] = [
  { id: 'a', parentId: null, name: '製品A', amount: 0 },
  { id: 'a1', parentId: 'a', name: '組立A1', amount: 0 },
  { id: 'a1x', parentId: 'a1', name: '部品A1x', amount: 10 },
  { id: 'a1y', parentId: 'a1', name: '部品A1y', amount: 20 },
  { id: 'a2', parentId: 'a', name: '部品A2', amount: 30 },
  { id: 'b', parentId: null, name: '製品B', amount: 0 },
  { id: 'b1', parentId: 'b', name: '部品B1', amount: 5 },
]
const init = caseName === 'numKey' ? base.map((r, i) => ({ ...r, id: i + 1, parentId: r.parentId == null ? null : String(base.findIndex((x) => x.id === r.parentId) + 1) })) : base
const columns: GridColumn<Row>[] = [{ key: 'name', title: '品名', width: 200 }, { key: 'amount', title: '金額', width: 100, aggFunc: 'sum' }]
function App() {
  const [rows, setRows] = useState(init)
  return <SpreadsheetGrid ref={(h) => { (window as any).getGrid = () => h }} rows={rows} onRowsChange={setRows} rowKeyGetter={(r) => r.id} columns={columns} height={400} trackChanges
    treeData={{ getParentKey: (r) => r.parentId, column: caseName === 'badColumn' ? 'nonexistent' : 'name', defaultOpenDepth: caseName === 'find' ? 0 : 'all' }} find />
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
