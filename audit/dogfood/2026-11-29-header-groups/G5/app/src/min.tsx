// 最小再現用のページ。?case=<名前> で構成を選ぶ。
import { StrictMode, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { SpreadsheetGrid, type GridColumn, type GridColumnGroup, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid'
import '@ishibashi0112/spreadsheet-grid/style.css'
import { UseWrapper } from './check/wrapper'
import { LiteCheck } from './check/lite'

type Row = { id: number; name: string; who: string; a: number; b: number; c: number; t: number; d: number; e: number }
const rows: Row[] = Array.from({ length: 30 }, (_, i) => ({ id: i + 1, name: `作業${i + 1}`, who: ['佐藤', '鈴木', '高橋'][i % 3]!, a: i, b: i * 2, c: i * 3, t: i * 6, d: i + 5, e: i + 7 }))
const params = new URLSearchParams(location.search)
const kase = params.get('case') ?? 'narrow'
const noGroups = params.has('nogroups')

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

function cases(): { columns: GridColumn<Row>[]; groups: GridColumnGroup[]; extra?: Record<string, unknown> } {
  switch (kase) {
    case 'narrow':
      // 閉じると 80px の列だけが残るグループ。左は名前だけ、右は renderHeader
      return {
        columns: baseCols,
        groups: [
          { key: 'g1', title: '2027年1月', collapsible: { keep: ['t'] }, children: ['a', 'b', 'c', 't'] },
          {
            key: 'g2',
            title: '2027年2月',
            collapsible: { keep: ['d'] },
            renderHeader: (ctx) => (
              <span>
                {ctx.group.title}
                {!ctx.open && <span style={{ marginLeft: 4, background: '#e7eefc' }}>合計のみ</span>}
              </span>
            ),
            children: ['d', 'e'],
          },
        ],
        extra: { initialState: { closedColumnGroups: ['g1', 'g2'] } },
      }
    case 'shift':
      // 選んだまま左のグループを閉じる / 左の列を隠す
      return {
        columns: baseCols,
        groups: [
          { key: 'g1', title: '1月', collapsible: { keep: ['t'] }, children: ['a', 'b', 'c', 't'] },
          { key: 'g2', title: '2月', children: ['d', 'e'] },
        ],
      }
    case 'keepgroup':
      // 開閉できるグループの先頭の列(keep なし)が行のグループ化のグループ元の列
      return {
        columns: baseCols.map((c) => (c.key === 'who' ? { ...c, rowGroup: true } : c)),
        groups: [{ key: 'g1', title: '担当と数', collapsible: true, children: ['who', 'a', 'b', 'c'] }],
        extra: { initialState: { closedColumnGroups: ['g1'] } },
      }
    case 'anim': {
      // 行のグループ化 + 横に長い表(横にスクロールしてから行のグループを開閉する)
      const many: GridColumn<Row>[] = Array.from({ length: 24 }, (_, i) => ({
        key: `x${i}`,
        title: `列${i}`,
        width: 90,
        getValue: (r: Row) => `${r.id}-${i}`,
      }))
      return {
        columns: [
          { key: 'name', title: '作業名', width: 160, pinned: 'left' },
          { key: 'who', title: '担当', width: 80, rowGroup: true },
          ...many,
          { key: 't', title: '計', width: 80, pinned: 'right' },
        ],
        groups: [
          { key: 'g1', title: '前半', children: many.slice(0, 12).map((c) => c.key) },
          { key: 'g2', title: '後半', children: many.slice(12).map((c) => c.key) },
        ],
        extra: { motion: 'on' },
      }
    }
    case 'grouping':
      // 行のグループ化 + 列のグループ
      return {
        columns: baseCols.map((c) => (c.key === 'who' ? { ...c, rowGroup: true } : c)),
        groups: [{ key: 'g1', title: '1月', children: ['a', 'b', 'c', 't'] }],
      }
    default:
      return { columns: baseCols, groups: [{ key: 'g1', title: '1月', collapsible: true, children: ['a', 'b', 'c', 't'] }] }
  }
}

function Min() {
  const c = cases()
  const [columns, setColumns] = useState(c.columns)
  const ref = useRef<SpreadsheetGridHandle<Row>>(null)
  ;(window as unknown as { grid: unknown }).grid = ref
  ;(window as unknown as { hideKey: (k: string) => void }).hideKey = (k) =>
    setColumns((cols) => cols.map((col) => (col.key === k ? { ...col, visible: false } : col)))
  ;(window as unknown as { hideLeft: () => void }).hideLeft = () =>
    setColumns((cols) => cols.map((col) => (['a', 'b', 'c'].includes(col.key) ? { ...col, visible: false } : col)))
  return (
    <SpreadsheetGrid<Row>
      ref={ref}
      rows={rows}
      columns={columns}
      onColumnsChange={setColumns}
      columnGroups={noGroups ? undefined : c.groups}
      rowKeyGetter={(r) => r.id}
      height={400}
      {...c.extra}
    />
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {kase === 'wrapper' ? <UseWrapper /> : kase === 'lite' ? <LiteCheck /> : <Min />}
  </StrictMode>,
)
