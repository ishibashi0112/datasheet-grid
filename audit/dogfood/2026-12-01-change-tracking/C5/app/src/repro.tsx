// C5 の所見の最小再現(?case=newrow / remount / nulldelete / bleed)
import { render } from '@solidjs/web'
import { Show, createSignal } from 'solid-js'
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid-solid'
import '@ishibashi0112/spreadsheet-grid-solid/style.css'

type Row = { id: number; name: string; shift: string | null; a: string; b: string; c: string; d: string; e: string }
const make = (id: number, name: string, shift: string | null): Row => ({ id, name, shift, a: `A${id}`, b: `B${id}`, c: `C${id}`, d: `D${id}`, e: `E${id}` })
const columns: GridColumn<Row>[] = [
  { key: 'name', title: '氏名', width: 120, pinned: 'left', validate: ({ value }) => (String(value ?? '').trim() ? true : '氏名を入力してください') },
  { key: 'shift', title: '勤務', width: 80, editor: { type: 'select', options: [{ value: 'D', label: '日' }, { value: 'N', label: '夜' }] }, valueFormatter: ({ value }) => (value === 'D' ? '日' : value === 'N' ? '夜' : '') },
  ...(['a', 'b', 'c', 'd', 'e'] as const).map((key) => ({ key, title: key.toUpperCase(), width: 160 })),
]

function App() {
  const kase = new URLSearchParams(location.search).get('case') ?? 'newrow'
  const [rows, setRows] = createSignal<Row[]>([make(1, '佐藤 美咲', 'D'), make(2, '鈴木 翔太', null), make(3, '高橋 葵', 'N')])
  const [shown, setShown] = createSignal(true)
  const [unsaved, setUnsaved] = createSignal(0)
  let grid: SpreadsheetGridHandle<Row> | undefined
  Object.assign(window, { __r: { get grid() { return grid }, rows, setRows, setShown, unsaved } })
  return (
    <div style={{ padding: '12px', width: '560px' }}>
      <p>case: {kase} / 未保存 {unsaved()} 行(onChangesChange)</p>
      <button id="add" onClick={() => setRows((prev) => [...prev, make(99, '新人 太郎', 'D')])}>外から行を足す</button>
      <button id="toggle" onClick={() => setShown((v) => !v)}>表を出し入れ</button>
      <Show when={shown()}>
        <SpreadsheetGrid
          ref={(h) => (grid = h)}
          rows={rows()}
          onRowsChange={(next) => setRows(next)}
          rowKeyGetter={(row) => row.id}
          columns={columns}
          height={200}
          trackChanges
          onChangesChange={({ rowCount }) => setUnsaved(rowCount)}
        />
      </Show>
    </div>
  )
}
render(() => <App />, document.getElementById('root')!)
