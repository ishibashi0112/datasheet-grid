// React 18 で自分の部品で包むとき(README のとおり forwardRef)
import { forwardRef, useEffect, useRef } from 'react'
import { SpreadsheetGrid, type SpreadsheetGridHandle, type SpreadsheetGridProps, type GridColumnGroup } from '@ishibashi0112/spreadsheet-grid'

type Row = { id: number; a: number; b: number }

export const MyGrid = forwardRef<SpreadsheetGridHandle<Row>, SpreadsheetGridProps<Row>>(function MyGrid(props, ref) {
  return <SpreadsheetGrid {...props} ref={ref} />
})

const groups: GridColumnGroup[] = [{ key: 'g', title: 'G', collapsible: true, children: ['a', 'b'] }]

export function UseWrapper() {
  const ref = useRef<SpreadsheetGridHandle<Row>>(null)
  useEffect(() => {
    ref.current?.setColumnGroupOpen('g', false)
  }, [])
  return (
    <MyGrid
      ref={ref}
      rows={[{ id: 1, a: 1, b: 2 }]}
      columns={[
        { key: 'a', title: 'A', width: 80 },
        { key: 'b', title: 'B', width: 80 },
      ]}
      columnGroups={groups}
      rowKeyGetter={(r) => r.id}
    />
  )
}
