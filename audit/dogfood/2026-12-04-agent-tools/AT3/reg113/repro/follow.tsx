// 最小の再現: ツリー + 入力行で、親の行を選んで「すべて開く」とアクティブセルが入力行へ移る
import { render } from '@solidjs/web'
import { createSignal } from 'solid-js'
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid-solid'
import '@ishibashi0112/spreadsheet-grid-solid/style.css'

type Row = { id: string; parentId: string | null; name: string }
const columns: GridColumn<Row>[] = [{ key: 'name', title: '名前', width: 200, editable: true }]
const initial: Row[] = []
for (const p of ['a', 'b', 'c']) {
  initial.push({ id: p, parentId: null, name: `部 ${p}` })
  for (let i = 1; i <= 3; i += 1) initial.push({ id: `${p}${i}`, parentId: p, name: `人 ${p}${i}` })
}
const params = new URLSearchParams(location.search)
let seq = 0

function Follow() {
  const [rows, setRows] = createSignal(initial)
  let grid!: SpreadsheetGridHandle<Row>
  ;(window as any).follow = { grid: () => grid, rows }
  return (
    <>
      <button type="button" onClick={() => grid.expandAllTreeRows()}>すべて開く</button>
      <SpreadsheetGrid
        ref={grid}
        height={400}
        rows={rows()}
        onRowsChange={(next) => setRows(next)}
        columns={columns}
        rowKeyGetter={(r) => r.id}
        treeData={{ getParentKey: (r) => r.parentId, column: 'name', defaultOpenDepth: 0 }}
        createRow={() => ({ id: `n${++seq}`, parentId: null, name: '' })}
        newRow={params.has('nonew') ? undefined : {}}
      />
    </>
  )
}
render(() => <Follow />, document.getElementById('root')!)
