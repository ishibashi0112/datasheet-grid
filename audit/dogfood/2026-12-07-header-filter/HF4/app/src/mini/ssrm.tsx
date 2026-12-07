// 最小再現: serverSide の query.columnFilters のキーの順
import { StrictMode, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import { SpreadsheetGrid, type GridColumn, type ServerSideDataSource, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid'
import '@ishibashi0112/spreadsheet-grid/style.css'
type Row = { id: number; a: string; b: string; c: string }
const all: Row[] = Array.from({ length: 300 }, (_, i) => ({ id: i + 1, a: 'a' + i, b: 'b' + (i % 7), c: 'c' + (i % 3) }))
declare global { interface Window { __q: string[]; __ref: unknown } }
window.__q = []
const ds: ServerSideDataSource<Row> = {
  getRows: async ({ startIndex, endIndex, query }) => {
    window.__q.push(JSON.stringify(query))
    return { rows: all.slice(startIndex, endIndex), totalRowCount: all.length }
  },
}
const columns: GridColumn<Row>[] = [
  { key: 'a', title: 'A', filterType: 'text' },
  { key: 'b', title: 'B', filterType: 'text' },
  { key: 'c', title: 'C', filterType: 'text' },
]
function App() {
  const ref = useRef<SpreadsheetGridHandle<Row>>(null)
  window.__ref = ref
  return <SpreadsheetGrid ref={ref} dataSource={ds} columns={columns} rowKeyGetter={(r) => r.id} height={400} />
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
