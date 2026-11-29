// 公開版 1.5.1 での比べ用(列のグループなし)。?case=shift|grouping|anim
import { StrictMode, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid'
import '@ishibashi0112/spreadsheet-grid/style.css'

type Row = { id: number; name: string; who: string; a: number; b: number; c: number; t: number; d: number; e: number }
const rows: Row[] = Array.from({ length: 30 }, (_, i) => ({ id: i + 1, name: `作業${i + 1}`, who: ['佐藤', '鈴木', '高橋'][i % 3]!, a: i, b: i * 2, c: i * 3, t: i * 6, d: i + 5, e: i + 7 }))
const kase = new URLSearchParams(location.search).get('case') ?? 'shift'
const baseCols: GridColumn<Row>[] = [
  { key: 'name', title: '作業名', width: 120, pinned: 'left' },
  { key: 'who', title: '担当', width: 80 },
  { key: 'a', title: 'A', width: 70 },
  { key: 'b', title: 'B', width: 70 },
  { key: 'c', title: 'C', width: 70 },
  { key: 't', title: '計', width: 80 },
  { key: 'd', title: 'D', width: 70 },
  { key: 'e', title: 'E', width: 70 },
]
function cols(): { columns: GridColumn<Row>[]; extra?: Record<string, unknown> } {
  if (kase === 'grouping') return { columns: baseCols.map((c) => (c.key === 'who' ? { ...c, rowGroup: true } : c)) }
  if (kase === 'anim') {
    const many: GridColumn<Row>[] = Array.from({ length: 24 }, (_, i) => ({ key: `x${i}`, title: `列${i}`, width: 90, getValue: (r: Row) => `${r.id}-${i}` }))
    return {
      columns: [{ key: 'name', title: '作業名', width: 160, pinned: 'left' }, { key: 'who', title: '担当', width: 80, rowGroup: true }, ...many, { key: 't', title: '計', width: 80, pinned: 'right' }],
      extra: { motion: 'on' },
    }
  }
  return { columns: baseCols }
}
function Min() {
  const c = cols()
  const [columns, setColumns] = useState(c.columns)
  const ref = useRef<SpreadsheetGridHandle<Row>>(null)
  ;(window as unknown as { grid: unknown }).grid = ref
  ;(window as unknown as { hideLeft: () => void }).hideLeft = () =>
    setColumns((cs) => cs.map((col) => (['a', 'b', 'c'].includes(col.key) ? { ...col, visible: false } : col)))
  return <SpreadsheetGrid<Row> ref={ref} rows={rows} columns={columns} onColumnsChange={setColumns} rowKeyGetter={(r) => r.id} height={400} {...c.extra} />
}
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Min />
  </StrictMode>,
)
