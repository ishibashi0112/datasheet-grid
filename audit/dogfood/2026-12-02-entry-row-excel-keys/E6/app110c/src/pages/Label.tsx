// 見積明細(工程ごとの見出し = ラベル行)
import { useEffect, useRef, useState } from 'react'
import { SpreadsheetGrid, numberFormatter, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid'
import { createQuoteLines, type QuoteLine } from '../data'
import { exposeGrid, log } from '../debugLog'

const rowKeyGetter = (row: QuoteLine) => row.id
let seq = 0
const createLine = (): QuoteLine => ({ id: `nq-${++seq}`, code: '', name: '', qty: null, unitPrice: null })

const columns: GridColumn<QuoteLine>[] = [
  { key: 'code', title: 'コード', width: 100, editable: true },
  { key: 'name', title: '名称', width: 220, editable: true },
  { key: 'qty', title: '数量', width: 80, align: 'right', editable: true, editor: { type: 'number' }, aggFunc: 'sum' },
  { key: 'unitPrice', title: '単価', width: 100, align: 'right', editable: true, editor: { type: 'number' }, valueFormatter: numberFormatter() },
  {
    key: 'amount',
    title: '金額',
    width: 120,
    align: 'right',
    getValue: (row) => (row.qty !== null && row.unitPrice !== null ? row.qty * row.unitPrice : null),
    valueFormatter: numberFormatter(),
    aggFunc: 'sum',
  },
]

export function LabelPage() {
  const [rows, setRows] = useState<QuoteLine[]>(() => createQuoteLines())
  const gridRef = useRef<SpreadsheetGridHandle<QuoteLine>>(null)
  const rowsRef = useRef(rows)
  useEffect(() => {
    rowsRef.current = rows
  }, [rows])
  useEffect(() => {
    exposeGrid('label', gridRef.current)
    window.__e6.app.labelRows = () => rowsRef.current
  })
  return (
    <>
      <div className="toolbar">
        <h1>見積明細</h1>
      </div>
      <div className="grid-area">
        <SpreadsheetGrid
          ref={gridRef}
          ariaLabel="見積明細"
          rows={rows}
          onRowsChange={(next) => {
            log('label.onRowsChange', { length: next.length })
            setRows(next)
          }}
          columns={columns}
          rowKeyGetter={rowKeyGetter}
          createRow={createLine}
          newRow
          excelShortcuts
          labelRow={{ isLabelRow: (row) => row.kind === 'label', getLabel: (row) => row.name, sticky: true }}
          trackChanges={{ rows: true }}
          onChangesChange={(s) => log('label.onChangesChange', s)}
          totalRow
          height="100%"
        />
      </div>
    </>
  )
}
