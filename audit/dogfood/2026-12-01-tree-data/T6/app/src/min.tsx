// 最小再現: ?mode=tree|flat &follows=row|position
import { StrictMode, useRef, useState, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid'
import '@ishibashi0112/spreadsheet-grid/style.css'

type Row = { id: string; parentId: string | null; name: string; score: number | null }
const q = new URLSearchParams(location.search)
const mode = q.get('mode') ?? 'tree'
const follows = q.get('follows') === 'row' ? 'row' : 'position'

const initial: Row[] =
  mode === 'depth'
    ? [
        { id: 'A', parentId: null, name: '社長', score: 1 },
        { id: 'B', parentId: 'A', name: '部長', score: 2 },
        { id: 'C', parentId: 'B', name: '課長', score: 3 },
        { id: 'D', parentId: 'C', name: '係員', score: 4 },
        { id: 'E', parentId: null, name: '顧問', score: 5 },
        { id: 'F', parentId: 'E', name: '秘書', score: 6 },
      ]
    : Array.from({ length: 12 }, (_, i) => ({
        id: `r${i}`,
        parentId: mode === 'tree' ? (i < 3 ? null : `r${i % 3}`) : null,
        name: `社員${i}`,
        score: i * 10,
      }))
const columns: GridColumn<Row>[] = [
  {
    key: 'name',
    title: '氏名',
    width: 240,
    editable: true,
    renderCell: ({ value, tree }) => (
      <span>
        {String(value ?? '')}
        {tree?.hasChildren ? (
          <button type="button" className="my-toggle" data-ssg-interactive onClick={() => tree.setOpen(!tree.open)}>
            {tree.open ? '畳む' : '広げる'}
          </button>
        ) : null}
      </span>
    ),
  },
  { key: 'parentId', title: '親', width: 120, editable: true },
  { key: 'score', title: '点', width: 100, editable: true, editor: { type: 'number' } },
]

function App() {
  const [rows, setRows] = useState(initial)
  const ref = useRef<SpreadsheetGridHandle<Row>>(null)
  useEffect(() => {
    ;(window as any).__grid = ref.current
    ;(window as any).__rows = rows
  })
  const extra = mode === 'tree' || mode === 'depth'
    ? { treeData: { getParentKey: (r: Row) => r.parentId, column: 'name', defaultOpenDepth: mode === 'depth' ? 1 : ('all' as const) } }
    : { initialState: { sort: [{ columnKey: 'score', direction: 'asc' as const }] } }
  return (
    <SpreadsheetGrid<Row>
      ref={ref}
      rows={rows}
      onRowsChange={setRows}
      columns={columns}
      rowKeyGetter={(r) => r.id}
      activeCellFollows={follows}
      onTreeRowOpenChange={(p) => (window as any).__open = [...((window as any).__open ?? []), p]}
      {...extra}
    />
  )
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
