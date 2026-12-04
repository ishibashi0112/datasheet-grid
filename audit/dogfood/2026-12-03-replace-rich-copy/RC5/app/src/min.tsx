// 最小再現(1 ファイル): copyHeaders の貼り直し / すべて置換の後のフォーカス / 外したハンドルの replaceAll / 「選んだ範囲だけ」
import { render } from '@solidjs/web'
import { createSignal, Show } from 'solid-js'
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid-solid'
import '@ishibashi0112/spreadsheet-grid-solid/style.css'

type Row = { id: number; name: string; note: string }
const columns: GridColumn<Row>[] = [
  { key: 'name', title: '名前', width: 140 },
  { key: 'note', title: 'メモ', width: 200 },
]

function Min() {
  const [rows, setRows] = createSignal<Row[]>(
    Array.from({ length: 20 }, (_, i) => ({ id: i + 1, name: `名前${i + 1}`, note: i % 3 === 0 ? '旧本社' : 'その他' })),
  )
  const [visible, setVisible] = createSignal(true)
  let grid!: SpreadsheetGridHandle<Row>
  ;(window as unknown as Record<string, unknown>).__min = { rows, grid: () => grid }
  return (
    <>
      <button id="toggle" onClick={() => setVisible((v) => !v)}>出し入れ</button>
      <button
        id="fix"
        onClick={async () => {
          grid.openFind({ query: '旧本社', replace: true })
          const { replaced, skipped } = await grid.replaceAll('新本社') // ガイドの Solid の例のまま
          document.title = `${replaced} / ${skipped}`
        }}
      >
        一括で直す
      </button>
      <Show when={visible()}>
        <SpreadsheetGrid ref={grid} rows={rows()} onRowsChange={setRows} columns={columns} rowKeyGetter={(r) => r.id} find={{ replace: true }} copyHeaders height={360} />
      </Show>
    </>
  )
}
render(() => <Min />, document.getElementById('root')!)
