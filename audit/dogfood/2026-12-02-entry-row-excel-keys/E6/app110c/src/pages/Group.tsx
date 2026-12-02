// 売上(地域 > 担当 の行のグループ化)
import { useEffect, useRef, useState } from 'react'
import { SpreadsheetGrid, numberFormatter, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid'
import { createSales, type Sale } from '../data'
import { exposeGrid, log } from '../debugLog'

const rowKeyGetter = (row: Sale) => row.id
let seq = 0
const createSale = (): Sale => ({ id: `ns-${++seq}`, region: '関東', rep: '', product: '', qty: null, amount: null })

const columns: GridColumn<Sale>[] = [
  { key: 'region', title: '地域', width: 100, rowGroup: true },
  { key: 'rep', title: '担当', width: 100, rowGroup: true, editable: true },
  { key: 'product', title: '商品', width: 160, editable: true },
  { key: 'qty', title: '数量', width: 90, align: 'right', editable: true, editor: { type: 'number' }, aggFunc: 'sum' },
  { key: 'amount', title: '金額', width: 120, align: 'right', editable: true, editor: { type: 'number' }, aggFunc: 'sum', valueFormatter: numberFormatter() },
]

export function GroupPage() {
  const [rows, setRows] = useState<Sale[]>(() => createSales(400))
  const gridRef = useRef<SpreadsheetGridHandle<Sale>>(null)
  const rowsRef = useRef(rows)
  useEffect(() => {
    rowsRef.current = rows
  }, [rows])
  useEffect(() => {
    exposeGrid('group', gridRef.current)
    window.__e6.app.groupRows = () => rowsRef.current
  })
  return (
    <>
      <div className="toolbar">
        <h1>売上(地域・担当)</h1>
      </div>
      <div className="grid-area">
        <SpreadsheetGrid
          ref={gridRef}
          ariaLabel="売上"
          rows={rows}
          onRowsChange={(next) => {
            log('group.onRowsChange', { length: next.length })
            setRows(next)
          }}
          columns={columns}
          rowKeyGetter={rowKeyGetter}
          createRow={createSale}
          newRow
          excelShortcuts
          trackChanges={{ rows: true }}
          onChangesChange={(s) => log('group.onChangesChange', s)}
          height="100%"
        />
      </div>
    </>
  )
}
