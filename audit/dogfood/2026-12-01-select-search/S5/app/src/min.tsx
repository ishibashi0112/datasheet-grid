// 最小の再現: 一覧が止まったマウスの下に開くと、その下の候補がハイライトされる(F2 → Enter で値が変わる)
import { render } from '@solidjs/web'
import { createSignal } from 'solid-js'
import { SpreadsheetGrid, type GridColumn, type GridSelectEditorOption } from '@ishibashi0112/spreadsheet-grid-solid'
import '@ishibashi0112/spreadsheet-grid-solid/style.css'

type Row = { id: number; fruit: string | null; plain: string | null; remote: string | null; remoteName: string; remote2: string | null }
const options: GridSelectEditorOption[] = Array.from({ length: 20 }, (_, i) => ({ value: `F${i + 1}`, label: `果物 ${i + 1}` }))
let fail = false
;(window as any).setFail = (v: boolean) => (fail = v)
const columns: GridColumn<Row>[] = [
  { key: 'fruit', title: '検索あり', width: 160, editor: { type: 'select', options, search: true } },
  { key: 'plain', title: '検索なし', width: 160, editor: { type: 'select', options } },
  {
    key: 'remote',
    title: 'loadOptions',
    width: 160,
    editor: {
      type: 'select',
      options: [],
      loadOptions: ({ signal }) =>
        new Promise((resolve, reject) => {
          const t = setTimeout(() => (fail ? reject(new Error('fail')) : resolve(options)), 200)
          signal.addEventListener('abort', () => clearTimeout(t))
        }),
      fillRow: (o) => ({ remoteName: o.label }),
    },
    valueFormatter: ({ row }) => row?.remoteName ?? '',
  },
  {
    key: 'remote2',
    title: 'loadOptions + options',
    width: 170,
    editor: {
      type: 'select',
      options, // 今の値の候補を入れておく(valueFormatter は書かない)
      loadOptions: async () => options,
    },
  },
]
function App() {
  const [rows, setRows] = createSignal<Row[]>(Array.from({ length: 20 }, (_, i) => ({ id: i + 1, fruit: 'F1', plain: 'F1', remote: 'F10', remoteName: '果物 10', remote2: 'F3' })))
  ;(window as any).rows = rows
  return <SpreadsheetGrid rows={rows()} columns={columns} onRowsChange={setRows} rowKeyGetter={(r) => r.id} height={600} />
}
render(() => <App />, document.getElementById('root')!)
