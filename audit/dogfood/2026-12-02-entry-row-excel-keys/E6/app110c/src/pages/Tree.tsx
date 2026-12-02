// 部署の階層(treeData)。予算と人数は課の合計。
import { useEffect, useRef, useState } from 'react'
import { SpreadsheetGrid, numberFormatter, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid'
import { createDepts, type Dept } from '../data'
import { exposeGrid, log } from '../debugLog'

const rowKeyGetter = (row: Dept) => row.id
let seq = 0
const treeParams = new URLSearchParams(window.location.hash.split('?')[1] ?? '')
const newParent = treeParams.get('parent') ?? null
const createDept = (): Dept => ({ id: `nd-${++seq}`, parentId: newParent, name: '', manager: '', headcount: null, budget: null })

const columns: GridColumn<Dept>[] = [
  { key: 'name', title: '部署', width: 220, editable: true, filterType: 'text' },
  { key: 'manager', title: '責任者', width: 140, editable: true },
  { key: 'headcount', title: '人数', width: 80, align: 'right', editable: true, editor: { type: 'number', min: 0, integer: true }, aggFunc: 'sum' },
  { key: 'budget', title: '予算(万円)', width: 120, align: 'right', editable: true, editor: { type: 'number', min: 0 }, aggFunc: 'sum', valueFormatter: numberFormatter() },
]

export function TreePage() {
  const [rows, setRows] = useState<Dept[]>(() => createDepts())
  const [unsaved, setUnsaved] = useState(0)
  const gridRef = useRef<SpreadsheetGridHandle<Dept>>(null)
  const rowsRef = useRef(rows)
  useEffect(() => {
    rowsRef.current = rows
  }, [rows])
  useEffect(() => {
    exposeGrid('tree', gridRef.current)
    window.__e6.app.treeRows = () => rowsRef.current
  })

  // 選んでいる行の下に課を足す
  const addChild = () => {
    const grid = gridRef.current
    const active = grid?.getActiveCell()
    const parent = active ? grid?.getSelectedRows()[0] : undefined
    const parentId = parent?.id ?? 'hq'
    const row: Dept = { id: `new-${++seq}`, parentId, name: '新しい課', manager: '', headcount: 0, budget: 0 }
    grid?.applyRows((prev) => [...prev, row])
    grid?.revealRow(row.id, { columnKey: 'name' })
    grid?.focus()
  }

  return (
    <>
      <div className="toolbar">
        <h1>部署の予算</h1>
        <button type="button" onClick={addChild} data-testid="tree-add">
          選んだ部署の下に課を足す
        </button>
        <button type="button" onClick={() => gridRef.current?.collapseAllTreeRows()}>すべて閉じる</button>
        <button type="button" onClick={() => gridRef.current?.expandAllTreeRows()}>すべて開く</button>
        <span className="status" data-testid="tree-unsaved">未保存 {unsaved} 行</span>
      </div>
      <div className="grid-area">
        <SpreadsheetGrid
          ref={gridRef}
          ariaLabel="部署"
          rows={rows}
          onRowsChange={(next) => {
            log('tree.onRowsChange', { length: next.length })
            setRows(next)
          }}
          columns={columns}
          rowKeyGetter={rowKeyGetter}
          treeData={{ getParentKey: (row) => row.parentId, column: 'name' }}
          createRow={createDept}
          newRow
          excelShortcuts
          onTreeRowOpenChange={(p) => log('tree.onTreeRowOpenChange', p)}
          trackChanges={{ rows: true }}
          onChangesChange={(s) => {
            log('tree.onChangesChange', s)
            setUnsaved(s.rowCount)
          }}
          totalRow
          find
          height="100%"
        />
      </div>
    </>
  )
}
