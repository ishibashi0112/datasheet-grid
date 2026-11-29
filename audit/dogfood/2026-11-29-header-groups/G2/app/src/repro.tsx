// Minimal repros for G2 findings. Select with ?case=...
import { StrictMode, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { SpreadsheetGrid, type GridColumn, type GridColumnGroup, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid'
import '@ishibashi0112/spreadsheet-grid/style.css'

type Row = { id: number; a: number; b: number; c: number; d: number; e: string }
const rows: Row[] = Array.from({ length: 20 }, (_, i) => ({ id: i, a: i, b: i * 2, c: i * 3, d: i * 4, e: `e${i}` }))
const params = new URLSearchParams(location.search)
const kase = params.get('case') ?? 'overflow'
const clip = params.get('clip') === '1'

const wide = (label: string) => (
  <span style={{ display: 'flex', gap: 4, alignItems: 'center', ...(clip ? { overflow: 'hidden', minWidth: 0 } : {}) }}>
    <b>{label}</b>
    <span style={{ background: '#dcfce7', padding: '0 4px', fontSize: 10 }}>Final</span>
    <button type="button" style={{ fontSize: 10 }} onClick={() => console.log('custom button clicked')}>Unlock</button>
  </span>
)

const baseColumns: GridColumn<Row>[] = [
  { key: 'a', title: 'A', width: 100, conditionalFormat: kase === 'cfdark' ? { colorScale: { type: 'diverging', mid: 10 } } : undefined },
  { key: 'b', title: 'B', width: 100, conditionalFormat: kase === 'cfdark' ? { colorScale: { type: 'diverging', mid: 20, colors: ['#bbf7d0', '#f8fafc', '#fecaca'] } } : undefined },
  { key: 'c', title: 'C', width: 100, exportable: kase === 'exportable' ? false : undefined },
  { key: 'd', title: 'D', width: 100, renderHeader: kase === 'colheader' ? () => wide('Column D') : undefined },
  { key: 'e', title: 'E', width: 100 },
]

const groupsByCase: Record<string, GridColumnGroup[]> = {
  overflow: [
    { key: 'g1', title: 'G1', collapsible: true, renderHeader: () => wide('Quarter 1'), children: ['a', 'b'] },
    { key: 'g2', title: 'G2', renderHeader: () => wide('Quarter 2'), children: ['c', 'd'] },
  ],
  colheader: [{ key: 'g1', title: 'Group', children: ['a', 'b'] }],
  exportable: [{ key: 'g1', title: 'G1', children: ['b', 'c', 'd'] }, { key: 'g0', title: 'G0', children: ['a'] }],
  quote: [{ key: 'g', title: 'Budget, "FY26"\nH1', children: ['a', { key: 'g2', title: '=SUM(A1)', children: ['b'] }] }],
  cfdark: [{ key: 'g', title: 'G', children: ['a', 'b'] }],
  panel: [{ key: 'h', title: 'H', children: [{ key: 'q', title: 'Q', children: ['b', 'c'] }, 'd'] }],
}

function Repro() {
  const ref = useRef<SpreadsheetGridHandle<Row>>(null)
  const [cols, setCols] = useState(baseColumns)
  useEffect(() => {
    ;(window as unknown as { __grid?: unknown }).__grid = ref.current
  })
  return (
    <div style={{ padding: 12 }}>
      <SpreadsheetGrid
        ref={ref}
        rows={rows}
        columns={cols}
        onColumnsChange={setCols}
        columnGroups={groupsByCase[kase]}
        initialState={kase === 'overflow' ? { closedColumnGroups: ['g1'] } : undefined}
        rowKeyGetter={(r) => r.id}
        height={400}
        theme={kase === 'cfdark' ? 'dark' : 'light'}
      />
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Repro />
  </StrictMode>,
)
