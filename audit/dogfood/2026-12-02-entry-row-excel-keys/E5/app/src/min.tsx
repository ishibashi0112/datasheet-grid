// 最小の再現: 入力行の下書き
//   1) 下書きのセルを編集中に、グリッドの外の入力欄 / ボタンを押すと、下書きが行にならない
//   2) 編集していない下書きで、最後の列の Tab を押すと、行にはなるがフォーカスがグリッドの外(body)へ出て、次に打った文字が消える
//   3) アクティブセルが入力行にあるとき、ハンドルの setActiveCell({ row, col }) が何もしない(selectCell は効く)
import { render } from '@solidjs/web'
import { createSignal } from 'solid-js'
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid-solid'
import '@ishibashi0112/spreadsheet-grid-solid/style.css'

type Item = { id: string; name: string; qty: number | null }
const columns: GridColumn<Item>[] = [
  { key: 'name', title: '品名', width: 200, editable: true },
  { key: 'qty', title: '数量', width: 100, editable: true, editor: { type: 'number' } },
]

const q = new URLSearchParams(location.search)

function App() {
  const [rows, setRows] = createSignal<Item[]>([
    { id: 'a', name: 'りんご', qty: 1 },
    { id: 'b', name: 'みかん', qty: 2 },
  ])
  let grid!: SpreadsheetGridHandle<Item>
  const [log, setLog] = createSignal('')
  return (
    <div style={{ height: '100%' }}>
      <input id="outside" placeholder="グリッドの外の入力欄" />
      <button
        id="save"
        onClick={() => {
          const c = grid.getChanges()
          setLog(`保存に送る: 追加 ${c.addedCount} 行 / rows ${rows().length}`)
        }}
      >
        保存
      </button>
      <span id="log">{log()}</span>
      <SpreadsheetGrid
        ref={(handle) => {
          grid = handle
          ;(window as unknown as { __grid: unknown }).__grid = handle
        }}
        rows={rows()}
        onRowsChange={(next) => setRows(next)}
        columns={columns}
        rowKeyGetter={q.has('noKey') ? undefined : (row) => row.id}
        createRow={q.has('noCreateRow') ? undefined : () => ({ id: crypto.randomUUID(), name: '', qty: null })}
        readOnly={q.has('readOnly')}
        newRow
        excelShortcuts={q.has('excel') ? true : undefined}
        trackChanges={{ rows: true }}
        height="100%"
      />
    </div>
  )
}

render(() => <App />, document.getElementById('root')!)
