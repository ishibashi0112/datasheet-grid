// 最小の再現(3〜6 行の表)
import { render } from '@solidjs/web'
import { createSignal } from 'solid-js'
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid-solid'
import { createGridAgentTools } from '@ishibashi0112/spreadsheet-grid-solid/ai'
import '@ishibashi0112/spreadsheet-grid-solid/style.css'

type Row = { id: string; parentId: string | null; name: string; due: string | null; note: string }
const columns: GridColumn<Row>[] = [
  { key: 'name', title: '名前', width: 160, editable: true, filterType: 'text' },
  { key: 'due', title: '期限', width: 120, editable: true, editor: { type: 'date' } },
  { key: 'note', title: '人事メモ', width: 200, editable: true },
]
const initial: Row[] = [
  { id: 'a', parentId: null, name: '営業部', due: null, note: '' },
  { id: 'a1', parentId: 'a', name: '山田', due: '2026-12-01', note: '来月で解雇予定' },
  { id: 'a2', parentId: 'a', name: '佐々木', due: '2026-12-02', note: '' },
  { id: 'b', parentId: null, name: '開発部', due: null, note: '' },
  { id: 'b1', parentId: 'b', name: '川口', due: '2026-12-03', note: '' },
  { id: 'b2', parentId: 'b', name: '森', due: '2026-12-04', note: '' },
]
const tree = new URLSearchParams(location.search).has('tree')

function Mini() {
  const [rows, setRows] = createSignal(initial)
  let grid!: SpreadsheetGridHandle<Row>
  const tools = createGridAgentTools({ grid: () => grid, columns, columnHints: { note: false }, readRows: true, editCells: true })
  ;(window as any).mini = { tools, grid: () => grid, rows }
  return (
    <SpreadsheetGrid
      ref={grid}
      height="100%"
      rows={rows()}
      onRowsChange={(next) => setRows(next)}
      columns={columns}
      rowKeyGetter={(r) => r.id}
      treeData={tree ? { getParentKey: (r) => r.parentId, column: 'name', defaultOpenDepth: 0 } : undefined}
    />
  )
}
render(() => <Mini />, document.getElementById('root')!)
