// Minimal repro: full SpreadsheetGrid + serverSide + agent tools (no Mantine, no /lite)
import { StrictMode, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import { SpreadsheetGrid, type GridColumn, type ServerSideDataSource, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid'
import { useGridAgentTools } from '@ishibashi0112/spreadsheet-grid/ai'
import '@ishibashi0112/spreadsheet-grid/style.css'

type Row = { id: number; name: string; qty: number }
const all: Row[] = Array.from({ length: 1000 }, (_, i) => ({ id: i + 1, name: `item ${i + 1}`, qty: i % 7 }))
const w = window as unknown as { failWrites: boolean; saved: Row[][]; exec: unknown; grid: unknown }
w.failWrites = false
w.saved = []
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
const dataSource: ServerSideDataSource<Row> = {
  getRows: async ({ startIndex, endIndex, query }) => {
    await wait(300)
    const f = query.columnFilters?.qty
    const rows = f && f.kind === 'number' && f.parsed?.mode === 'comparison' ? all.filter((r) => r.qty === (f.parsed as { value: number }).value) : all
    return { rows: rows.slice(startIndex, endIndex), totalRowCount: rows.length }
  },
  updateRows: async ({ updates }) => {
    await wait(300)
    if (w.failWrites) throw new Error('save failed')
    w.saved.push(updates.map((u) => u.row))
  },
}
const columns: GridColumn<Row>[] = [
  { key: 'name', title: 'Name', width: 160 },
  { key: 'qty', title: 'Qty', width: 100, editor: { type: 'number' }, filterType: 'number' },
]
function App() {
  const ref = useRef<SpreadsheetGridHandle<Row>>(null)
  const tools = useGridAgentTools({ grid: ref, columns, readRows: true, editCells: true })
  w.exec = tools.execute
  w.grid = () => ref.current
  return <SpreadsheetGrid ref={ref} columns={columns} dataSource={dataSource} rowKeyGetter={(r) => r.id} height={400} />
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
