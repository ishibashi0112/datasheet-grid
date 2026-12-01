// 最小再現(1 ファイル)。クエリ: rows / cols / cf(1 で数値の列 3 つにデータバー)/ track(0/1)
import { StrictMode, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid'
import '@ishibashi0112/spreadsheet-grid/style.css'

type Row = Record<string, number | string>
const q = new URLSearchParams(location.search)
const N = Number(q.get('rows') ?? 5000)
const COLS = Number(q.get('cols') ?? 200)
const CF = q.get('cf') === '1'
const TRACK = q.get('track') !== '0'
// onc=1: ドキュメントの例のとおり onChangesChange で件数を state に入れる / stable=1: rowKeyGetter をモジュールの関数に
const ONC = q.get('onc') === '1'
const STABLE = q.get('stable') === '1'
const stableKey = (r: Row) => r.id as string

const columns: GridColumn<Row>[] = [
  { key: 'id', title: 'ID', width: 90, editable: false },
  ...Array.from({ length: COLS - 1 }, (_, i): GridColumn<Row> => ({
    key: `c${i}`,
    title: `列${i}`,
    width: 70,
    editor: { type: 'number' },
    conditionalFormat: CF && i < 3 ? { dataBar: {} } : undefined,
  })),
]
const NULLS = q.get('nulls') === '1'
const initial: Row[] = Array.from({ length: N }, (_, r) => {
  const row: Row = { id: `R${r}` }
  for (let i = 0; i < COLS - 1; i++) row[`c${i}`] = NULLS && i < 30 ? (null as never) : (r * 7 + i) % 100
  return row
})

function App() {
  const [rows, setRows] = useState(initial)
  const ref = useRef<SpreadsheetGridHandle<Row>>(null)
  const [log, setLog] = useState('')
  const [unsaved, setUnsaved] = useState(0)
  const [tick, setTick] = useState(0)
  ;(window as never as { grid: unknown }).grid = ref
  const rewrite = (n: number) => {
    ref.current?.applyRows((prev) =>
      prev.map((r) => {
        const next = { ...r }
        for (let i = 0; i < n; i++) next[`c${i}`] = (r[`c${i}`] as number) + 1
        return next
      }),
    )
  }
  // セルを 1 つずつ書き換えるように、列ごとに行を作り直す(貼り付け・フィルハンドルと同じ形)
  const rewriteSeq = (n: number) => {
    ref.current?.applyRows((prev) =>
      prev.map((r) => {
        let next = r
        for (let i = 0; i < n; i++) next = { ...next, [`c${i}`]: (r[`c${i}`] as number) + 1 }
        return next
      }),
    )
  }
  const time = (label: string, fn: () => unknown) => {
    const s = performance.now()
    fn()
    setLog(`${label}: ${Math.round(performance.now() - s)}ms`)
  }
  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column' }}>
      <div>
        <button id="rw20" onClick={() => rewrite(20)}>全行の 20 列を書き換える</button>
        <button id="rw20s" onClick={() => rewriteSeq(20)}>全行の 20 列を 1 列ずつ書き換える</button>
        <button id="rw1" onClick={() => rewrite(1)}>全行の 1 列を書き換える</button>
        <button id="gc" onClick={() => time('getChanges', () => ref.current?.getChanges())}>getChanges</button>
        <button id="rv" onClick={() => time('revertChanges', () => ref.current?.revertChanges())}>revertChanges</button>
        <button id="rr" onClick={() => setTick((t) => t + 1)}>親を描き直す({tick})</button>
        <output id="log">{log}</output> <span id="unsaved">未保存 {unsaved} 行</span>
      </div>
      <div style={{ flex: 1, minHeight: 0 }}>
        <SpreadsheetGrid
          ref={ref}
          rows={rows}
          onRowsChange={setRows}
          rowKeyGetter={STABLE ? stableKey : (r) => r.id as string}
          onChangesChange={ONC ? ({ rowCount }) => setUnsaved(rowCount) : undefined}
          columns={columns}
          height="100%"
          trackChanges={TRACK}
          fillHandle
        />
      </div>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
