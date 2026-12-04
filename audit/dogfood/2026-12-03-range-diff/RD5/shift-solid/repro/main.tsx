// RD5 の最小再現(1 ファイル)。?case=original | handle | labels | save
import { render } from '@solidjs/web'
import { createSignal, Show } from 'solid-js'
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid-solid'
import '@ishibashi0112/spreadsheet-grid-solid/style.css'

type Row = { id: number; slot: string; memo: string }
const columns: GridColumn<Row>[] = [
  { key: 'slot', title: '時間帯', width: 150, editable: true },
  { key: 'memo', title: 'メモ', width: 150, editable: true },
]
const base: Row[] = [1, 2, 3, 4, 5].map((id) => ({ id, slot: '遅番 15:00-23:00', memo: '' }))
const c = new URLSearchParams(location.search).get('case')

function App() {
  const [rows, setRows] = createSignal<Row[]>(base.map((r) => (r.id === 2 ? { ...r, slot: '夜勤 22:00-7:00' } : { ...r })))
  const [baseline, setBaseline] = createSignal(base)
  const [shown, setShown] = createSignal(true)
  let grid!: SpreadsheetGridHandle<Row>
  const save = async () => {
    const changes = grid.getChanges()
    ;(window as any).__sent = JSON.parse(JSON.stringify(changes.rows.map(({ row }) => row)))
    await new Promise((r) => setTimeout(r, 600)) // api.save(...)
    setBaseline(rows()) // ガイドの Solid のタブのとおり
  }
  ;(window as any).__r = { get grid() { return grid }, setShown, save, rows, baseline }
  return (
    <div style={{ height: '300px' }}>
      <Show when={shown()}>
        <SpreadsheetGrid ref={grid} rows={rows()} columns={columns} onRowsChange={(n) => setRows(n)} rowKeyGetter={(r) => r.id} height="100%"
          trackChanges={{ baseline: baseline(), showOriginal: c === 'original' }}
          rangeDecorations={c === 'labels' ? [
            { id: 'review', rowKeys: [3, 4], columnKeys: ['slot', 'memo'], label: '確認中', fill: true, color: '#d97706' },
            { id: 'sato', rowKeys: [3], columnKeys: ['memo'], label: '高橋', color: '#059669' },
          ] : []} />
      </Show>
    </div>
  )
}
render(() => <App />, document.getElementById('root')!)
