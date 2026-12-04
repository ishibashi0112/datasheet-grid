// 最小の再現(?case=...)
import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { SpreadsheetGrid, type GridColumn } from '@ishibashi0112/spreadsheet-grid'
import '@ishibashi0112/spreadsheet-grid/style.css'

type Row = { id: number; name: string; note: string }
const columns: GridColumn<Row>[] = [
  { key: 'name', title: '名前', width: 160 },
  { key: 'note', title: 'メモ', width: 200 },
]
const params = new URLSearchParams(location.search)
const initial: Row[] = Array.from({ length: Number(params.get('n') ?? 10) }, (_, i) => ({ id: i + 1, name: `名前${i + 1}`, note: `東京メモ${i + 1}` }))
const kase = params.get('case') ?? 'cut'

function Min() {
  const [rows, setRows] = useState(initial)
  ;(window as unknown as { __minRows: Row[] }).__minRows = rows
  const extra: Record<string, unknown> = {}
  if (kase === 'cut-excel') extra.excelShortcuts = true
  if (kase === 'cut-track') Object.assign(extra, { excelShortcuts: true, trackChanges: true })
  for (const f of (params.get('f') ?? '').split(',').filter(Boolean)) {
    if (f === 'fill') extra.fillHandle = true
    if (f === 'find') extra.find = true
    if (f === 'pinned') extra.pinnedTopRows = [{ id: 0, name: '予算', note: '固定' }]
    if (f === 'total') extra.totalRow = true
    if (f === 'newrow') Object.assign(extra, { newRow: true, createRow: () => ({ id: Date.now(), name: '', note: '' }) })
    if (f === 'canedit') extra.canEditCell = () => true
    if (f === 'track') extra.trackChanges = { rows: true }
    if (f === 'excel') extra.excelShortcuts = true
    if (f === 'replace') extra.find = { replace: true }
    if (f === 'rich') extra.copyFormat = 'rich'
    if (f === 'headers') extra.copyHeaders = true
  }
  return (
    <div style={{ height: 500, padding: 16 }}>
      <SpreadsheetGrid
        rows={rows}
        onRowsChange={(next) => {
          ;((window as unknown as { __rows: Row[][] }).__rows ??= []).push(next)
          setRows(next)
        }}
        columns={columns}
        rowKeyGetter={(r) => r.id}
        height="100%"
        {...extra}
      />
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<StrictMode><Min /></StrictMode>)
