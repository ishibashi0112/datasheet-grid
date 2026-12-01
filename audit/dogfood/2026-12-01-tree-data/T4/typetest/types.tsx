// React 18 の型で、ドキュメントの書き方が通るか
import { forwardRef, useRef } from 'react'
import {
  SpreadsheetGrid,
  type GridColumn,
  type GridTreeDataOptions,
  type CellTreeContext,
  type GridTreeRow,
  type TreeRowOpenChangeParams,
  type SpreadsheetGridHandle,
  type SpreadsheetGridProps,
  type GridState,
} from '@ishibashi0112/spreadsheet-grid'
import { createSpreadsheetGrid, treeDataFeature, standardFeatures } from '@ishibashi0112/spreadsheet-grid/lite'

type Dept = { id: string; parentId: string | null; name: string; budget: number }

// デザインシステムのガイドの例(React 18 / 19 のどちらでも ref が届く書き方)
export const Grid = forwardRef<SpreadsheetGridHandle<Dept>, SpreadsheetGridProps<Dept>>(function Grid(props, ref) {
  return <SpreadsheetGrid {...props} ref={ref} />
})

const columns: GridColumn<Dept>[] = [
  {
    key: 'name',
    title: '部署',
    width: 240,
    renderCell: ({ value, tree }) => <span style={{ fontWeight: tree?.hasChildren ? 600 : 400 }}>{String(value)}</span>,
  },
  { key: 'budget', title: '予算', width: 120, align: 'right', aggFunc: 'sum' },
]

const tree: GridTreeDataOptions<Dept> = { getParentKey: (row) => row.parentId, column: 'name', defaultOpenDepth: 1 }
const tree2: GridTreeDataOptions<Dept> = { getParentKey: (row) => row.parentId, column: 'name', defaultOpenDepth: undefined }
// @ts-expect-error 存在しない列のキーは型で止まる?
const tree3: GridTreeDataOptions<Dept> = { getParentKey: (row) => row.parentId, column: 'nme' }
const ctxCheck = (t: CellTreeContext) => [t.level, t.hasChildren, t.open, t.setOpen(true)]
type R = GridTreeRow
const onOpen = (p: TreeRowOpenChangeParams) => p.rowKey
const st = (s: GridState) => s.closedTreeRows?.map((k) => k)

const LiteGrid = createSpreadsheetGrid({ features: { ...standardFeatures, treeData: treeDataFeature } })

export function Use() {
  const ref = useRef<SpreadsheetGridHandle<Dept>>(null)
  ref.current?.setTreeRowOpen('a', true)
  ref.current?.expandAllTreeRows()
  ref.current?.collapseAllTreeRows()
  ref.current?.revealRow('a')
  const data = ref.current?.getExportData()
  const lv: (number | null)[] | undefined = data?.treeLevels
  ref.current?.exportCsv({ treeIndent: true })
  ref.current?.exportCsv({ treeIndent: '- ' })
  return (
    <>
      <Grid ref={ref} rows={[]} columns={columns} rowKeyGetter={(r) => r.id} treeData={tree} onTreeRowOpenChange={onOpen} initialState={{ closedTreeRows: ['a'] }} />
      <LiteGrid ref={ref} rows={[]} columns={columns} rowKeyGetter={(r) => r.id} treeData={tree2} />
      {String(lv)}{String(ctxCheck)}{String(st)}{String(tree3)}
    </>
  )
}
export type { R }
