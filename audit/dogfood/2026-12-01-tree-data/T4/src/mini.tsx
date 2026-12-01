// 最小の再現用(?case= で切り替え)
import { StrictMode, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid'
import '@ishibashi0112/spreadsheet-grid/style.css'

type Dept = { id: string; parentId: string | null; name: string; budget: number | null }
const initial: Dept[] = [
  { id: 'hq', parentId: null, name: '本社', budget: null },
  { id: 'sales', parentId: 'hq', name: '営業部', budget: null },
  { id: 's1', parentId: 'sales', name: '第一課', budget: 100 },
  { id: 's2', parentId: 'sales', name: '第二課', budget: 200 },
  { id: 'dev', parentId: 'hq', name: '開発部', budget: null },
  { id: 'd1', parentId: 'dev', name: '基盤課', budget: 300 },
]
const columns: GridColumn<Dept>[] = [
  { key: 'name', title: '部署', width: 220, editable: true },
  { key: 'budget', title: '予算', width: 120, align: 'right', editable: true, editor: { type: 'number' }, aggFunc: 'sum' },
]
const caseName = new URLSearchParams(location.search).get('case') ?? 'base'
declare global { interface Window { __g: SpreadsheetGridHandle<Dept> | null; __miniRows: Dept[] } }

function App() {
  const [rows, setRows] = useState(initial)
  const ref = useRef<SpreadsheetGridHandle<Dept>>(null)
  window.__miniRows = rows
  setTimeout(() => { window.__g = ref.current })
  const column = caseName.startsWith('badColumn') ? 'nme' : 'name'
  return (
    <SpreadsheetGrid
      ref={ref}
      rows={rows}
      onRowsChange={setRows}
      columns={columns}
      rowKeyGetter={caseName === 'noKey' ? undefined : caseName === 'mixedKeys' ? (row) => (row.id === 'hq' ? 1 : row.id === 'sales' ? 2 : row.id) : (row) => row.id}
      treeData={{
        getParentKey: (row) => (caseName === 'mixedKeys' ? (row.parentId === 'hq' ? '1' : row.parentId === 'sales' ? '2' : row.parentId) : row.parentId),
        column,
        defaultOpenDepth: caseName.endsWith('depth0') ? 0 : undefined,
      }}
      height={400}
    />
  )
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
