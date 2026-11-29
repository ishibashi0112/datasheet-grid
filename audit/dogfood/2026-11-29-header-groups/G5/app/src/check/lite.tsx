// React 18 + /lite: 列のグループの部品を入れた表に ref を渡す
import { useEffect, useRef } from 'react'
import { createSpreadsheetGrid, columnGroupsFeature, type SpreadsheetGridHandle, type GridColumnGroup } from '@ishibashi0112/spreadsheet-grid/lite'

type Row = { id: number; a: number; b: number; c: number }
const LiteGrid = createSpreadsheetGrid({ features: { columnGroups: columnGroupsFeature } })
const NoFeatureGrid = createSpreadsheetGrid({ features: {} })
const groups: GridColumnGroup[] = [{ key: 'g', title: 'グループ', collapsible: true, children: ['a', 'b'] }]
const columns = [
  { key: 'a', title: 'A', width: 80 },
  { key: 'b', title: 'B', width: 80 },
  { key: 'c', title: 'C', width: 80 },
]
const rows: Row[] = [{ id: 1, a: 1, b: 2, c: 3 }]

export function LiteCheck() {
  const ref = useRef<SpreadsheetGridHandle<Row>>(null)
  const ref2 = useRef<SpreadsheetGridHandle<Row>>(null)
  useEffect(() => {
    ref.current?.setColumnGroupOpen('g', false)
    ;(window as unknown as { liteRefs: unknown }).liteRefs = { a: !!ref.current, b: !!ref2.current }
  }, [])
  return (
    <div>
      <div id="lite-with">
        <LiteGrid ref={ref} rows={rows} columns={columns} columnGroups={groups} rowKeyGetter={(r) => r.id} height={120} />
      </div>
      <div id="lite-without">
        <NoFeatureGrid ref={ref2} rows={rows} columns={columns} columnGroups={groups} rowKeyGetter={(r) => r.id} height={120} />
      </div>
    </div>
  )
}
