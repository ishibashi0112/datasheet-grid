// 製品の部品表(BOM)。行は signal で持つ版と createStore で持つ版を切り替えられる。
import { Match, Show, Switch, createSignal, createStore, flush, reconcile, untrack } from 'solid-js'
import {
  SpreadsheetGrid,
  type GridState,
  type SpreadsheetGridHandle,
  type TreeRowOpenChangeParams,
} from '@ishibashi0112/spreadsheet-grid-solid'
import '@ishibashi0112/spreadsheet-grid-solid/style.css'
import { columns, getParentKey, rowKey } from './columns'
import { createBom, createChildPart, type BomRow } from './data'
import { saveBomLines } from './fakeServer'

const params = new URLSearchParams(location.search)
const STATE_KEY = 'bom-grid-state'
type Depth = 'all' | 0 | 1 | 2 | 3

const parseDepth = (v: string | null): Depth => (v === null || v === 'all' ? 'all' : (Number(v) as Depth))

export function App() {
  const [storage, setStorage] = createSignal<'signal' | 'store'>(params.get('store') === '1' ? 'store' : 'signal')
  const [treeOn, setTreeOn] = createSignal(params.get('tree') !== '0')
  const [depth, setDepth] = createSignal<Depth>(parseDepth(params.get('depth') ?? '1'))
  const [visible, setVisible] = createSignal(true)
  const [persist, setPersist] = createSignal(params.get('persist') !== '0')
  const [dark, setDark] = createSignal(params.get('dark') === '1')

  return (
    <div class={{ app: true, dark: dark() }}>
      <header class="toolbar">
        <h1>部品表(BOM)</h1>
        <label>
          行の持ち方{' '}
          <select
            id="storage"
            value={storage()}
            onChange={(e) => setStorage(e.currentTarget.value as 'signal' | 'store')}
          >
            <option value="signal">signal の配列</option>
            <option value="store">createStore</option>
          </select>
        </label>
        <label>
          <input id="tree-on" type="checkbox" checked={treeOn()} onChange={(e) => setTreeOn(e.currentTarget.checked)} />
          階層で見る(treeData)
        </label>
        <label>
          最初に開く深さ{' '}
          <select id="depth" value={String(depth())} onChange={(e) => setDepth(parseDepth(e.currentTarget.value))}>
            <option value="all">全部</option>
            <option value="0">0(製品だけ)</option>
            <option value="1">1</option>
            <option value="2">2</option>
            <option value="3">3</option>
          </select>
        </label>
        <label>
          <input id="persist" type="checkbox" checked={persist()} onChange={(e) => setPersist(e.currentTarget.checked)} />
          開閉を保存
        </label>
        <label>
          <input id="dark" type="checkbox" checked={dark()} onChange={(e) => setDark(e.currentTarget.checked)} />
          ダーク
        </label>
        <button id="toggle-visible" type="button" onClick={() => setVisible((v) => !v)}>
          {visible() ? '表を隠す' : '表を出す'}
        </button>
      </header>
      <Show when={visible()} fallback={<p class="hint">表を隠しています</p>}>
        <Switch>
          <Match when={storage() === 'signal'}>
            <SignalBomPage treeOn={treeOn()} depth={depth()} persist={persist()} dark={dark()} />
          </Match>
          <Match when={storage() === 'store'}>
            <StoreBomPage treeOn={treeOn()} depth={depth()} persist={persist()} dark={dark()} />
          </Match>
        </Switch>
      </Show>
    </div>
  )
}

type PageProps = { treeOn: boolean; depth: Depth; persist: boolean; dark: boolean }

function SignalBomPage(props: PageProps) {
  const [rows, setRows] = createSignal<BomRow[]>(createBom())
  return (
    <BomGrid
      {...props}
      label="signal"
      rows={rows()}
      onRowsChange={(next) => setRows(next)}
      addChild={(parent) => {
        const child = createChildPart(parent)
        setRows((current) => {
          const i = current.findIndex((r) => r.id === parent.id)
          return [...current.slice(0, i + 1), child, ...current.slice(i + 1)]
        })
        return child
      }}
      deleteRows={(ids) => setRows((current) => current.filter((r) => !ids.has(r.id)))}
      moveRows={(ids, parentId) => setRows((current) => current.map((r) => (ids.has(r.id) ? { ...r, parentId } : r)))}
      raisePrice={(ids) =>
        setRows((current) =>
          current.map((r) => (ids.has(r.id) && r.unitPrice != null ? { ...r, unitPrice: Math.round(r.unitPrice * 1.1) } : r)),
        )
      }
    />
  )
}

function StoreBomPage(props: PageProps) {
  const [state, setState] = createStore<{ rows: BomRow[] }>({ rows: createBom() })
  const useReconcile = params.get('reconcile') === '1'
  return (
    <BomGrid
      {...props}
      label={useReconcile ? 'store(reconcile)' : 'store'}
      rows={state.rows}
      onRowsChange={(next) =>
        setState((s) => {
          if (useReconcile) reconcile(next, 'id')(s.rows)
          else s.rows = next
        })
      }
      addChild={(parent) => {
        const child = createChildPart(parent)
        // store の中を直接変える(splice)
        setState((s) => {
          const i = s.rows.findIndex((r) => r.id === parent.id)
          s.rows.splice(i + 1, 0, child)
        })
        return child
      }}
      deleteRows={(ids) =>
        setState((s) => {
          for (let i = s.rows.length - 1; i >= 0; i--) if (ids.has(s.rows[i].id)) s.rows.splice(i, 1)
        })
      }
      moveRows={(ids, parentId) =>
        setState((s) => {
          // store の中を直接変える(行の親を書き換える)
          for (const r of s.rows) if (ids.has(r.id)) r.parentId = parentId
        })
      }
      raisePrice={(ids) =>
        setState((s) => {
          for (const r of s.rows) if (ids.has(r.id) && r.unitPrice != null) r.unitPrice = Math.round(r.unitPrice * 1.1)
        })
      }
    />
  )
}

type BomGridProps = PageProps & {
  label: string
  rows: readonly BomRow[]
  onRowsChange: (next: BomRow[]) => void
  addChild: (parent: BomRow) => BomRow
  deleteRows: (ids: Set<string>) => void
  moveRows: (ids: Set<string>, parentId: string | null) => void
  raisePrice: (ids: Set<string>) => void
}

function BomGrid(props: BomGridProps) {
  let grid: SpreadsheetGridHandle<BomRow> | undefined
  // 部品の本体は 1 回だけ動くので、そのまま読んでよい(ドキュメントの「開くときに戻す」)
  const saved = untrack(() => props.persist) ? localStorage.getItem(STATE_KEY) : null
  const initialState: GridState | undefined = saved ? JSON.parse(saved) : undefined

  const [unsaved, setUnsaved] = createSignal(0)
  const [saving, setSaving] = createSignal(false)
  const [message, setMessage] = createSignal('')
  const [openLog, setOpenLog] = createSignal<string[]>([])
  const [query, setQuery] = createSignal('')
  const [csv, setCsv] = createSignal('')
  const [moveTarget, setMoveTarget] = createSignal('')

  const log = (p: TreeRowOpenChangeParams) =>
    setOpenLog((current) => [`${String(p.rowKey)} ${p.open ? '開' : '閉'}`, ...current].slice(0, 6))

  // 選んでいる行(選択に交差する行。無ければアクティブセルの行)のキー
  const selectedRowKeys = (): Set<string> => new Set((grid?.getSelectedRows() ?? []).map((r) => r.id))

  const reveal = () => {
    const q = query().trim()
    if (!q) return
    // 行の ID か品番(同じ品番があれば最初の行)
    const target = props.rows.find((r) => r.id === q) ?? props.rows.find((r) => r.code === q)
    if (!target) {
      setMessage(`「${q}」は見つかりません`)
      return
    }
    grid?.revealRow(target.id)
    if (!params.has('noflush2')) flush()
    const index = grid?.getViewRowIndex(target.id) ?? -1
    if (index >= 0) grid?.setActiveCell({ row: index, col: 1 })
    setMessage(`${target.code} ${target.name} を表示しました(表示の ${index + 1} 行目)`)
  }

  const addChild = () => {
    const keys = [...selectedRowKeys()]
    const parent = props.rows.find((r) => r.id === keys[0])
    if (!parent) return
    const child = props.addChild(parent)
    const beforeFlush = grid?.getViewRowIndex(child.id)
    flush() // 足した行をすぐ使うので反映させる(Solid で気をつけること)
    const afterFlush = grid?.getViewRowIndex(child.id)
    grid?.revealRow(child.id)
    if (!params.has('noflush2')) flush() // revealRow で開いた後の並びも反映させる(無いと getViewRowIndex が -1)
    const index = grid?.getViewRowIndex(child.id) ?? -1
    console.debug('addChild', { beforeFlush, afterFlush, index, closed: grid?.getState().closedTreeRows?.includes(parent.id) })
    if (index >= 0) grid?.startEditing(index, 1)
  }

  const deleteSelected = () => {
    const keys = selectedRowKeys()
    if (keys.size === 0) return
    // 子も消す(親を消したら下の部品も)
    const all = new Set(keys)
    let grew = true
    while (grew) {
      grew = false
      for (const r of props.rows) if (r.parentId && all.has(r.parentId) && !all.has(r.id)) (all.add(r.id), (grew = true))
    }
    props.deleteRows(all)
    setMessage(`${all.size} 行を消しました`)
  }

  const save = async () => {
    if (!grid || saving()) return
    const changes = grid.getChanges()
    if (changes.rowCount === 0) return
    setSaving(true)
    setMessage('保存しています…')
    try {
      await saveBomLines(changes.rows.map(({ rowKey, columnKeys, row }) => ({ id: String(rowKey), columnKeys, row })))
      grid.markChangesSaved(changes)
      setMessage(`${changes.rowCount} 行を保存しました`)
    } catch (error) {
      setMessage(`保存に失敗しました: ${(error as Error).message}`)
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <div class="toolbar">
        <span class="badge" id="storage-label">
          行: {props.label}
        </span>
        <button type="button" id="expand-all" onClick={() => grid?.expandAllTreeRows()}>
          全部開く
        </button>
        <button type="button" id="collapse-all" onClick={() => grid?.collapseAllTreeRows()}>
          全部閉じる
        </button>
        <input
          id="reveal-input"
          placeholder="品番 / 行 ID"
          value={query()}
          onInput={(e) => setQuery(e.currentTarget.value)}
          onKeyDown={(e) => e.key === 'Enter' && reveal()}
        />
        <button type="button" id="reveal" onClick={reveal}>
          表示
        </button>
        <button type="button" id="add-child" onClick={addChild}>
          選んだ行の下に追加
        </button>
        <button type="button" id="delete-rows" onClick={deleteSelected}>
          選んだ行を消す
        </button>
        <input id="move-target" placeholder="移す先の行 ID" value={moveTarget()} onInput={(e) => setMoveTarget(e.currentTarget.value)} />
        <button type="button" id="move" onClick={() => props.moveRows(selectedRowKeys(), moveTarget().trim() || null)}>
          選んだ行を移す
        </button>
        <button type="button" id="raise-price" onClick={() => props.raisePrice(selectedRowKeys())}>
          単価 +10%
        </button>
        <button type="button" id="export" onClick={() => setCsv(grid?.exportCsv({ treeIndent: true }) ?? '')}>
          CSV(字下げ)
        </button>
        <button type="button" id="save" disabled={unsaved() === 0 || saving()} onClick={() => void save()}>
          保存{unsaved() > 0 ? `(${unsaved()} 行)` : ''}
        </button>
        <span id="message" class="hint">
          {message()}
        </span>
      </div>
      <div class="hint" id="open-log">
        開閉: {openLog().join(' / ')}
      </div>
      <div class="grid-area">
        <SpreadsheetGrid
          ref={(handle) => {
            grid = handle
            // 点検用: ハンドルと今の行を window に出す
            ;(window as unknown as { grid: unknown }).grid = handle
            ;(window as unknown as { bomRows: unknown }).bomRows = () => props.rows
            ;(window as unknown as { solidFlush: unknown }).solidFlush = flush
          }}
          rows={props.rows}
          columns={columns}
          onRowsChange={props.onRowsChange}
          rowKeyGetter={rowKey}
          treeData={props.treeOn ? { getParentKey, column: 'name', defaultOpenDepth: props.depth } : undefined}
          onTreeRowOpenChange={log}
          initialState={initialState}
          onStateChange={(state) => {
            if (props.persist) localStorage.setItem(STATE_KEY, JSON.stringify(state))
          }}
          trackChanges
          onChangesChange={({ rowCount }) => setUnsaved(rowCount)}
          height="100%"
          theme={props.dark ? 'dark' : 'light'}
          fillHandle
          find
          totalRow
        />
      </div>
      <Show when={csv()}>
        <textarea id="csv" readonly rows={6} value={csv().split('\r\n').slice(0, 30).join('\n')} />
      </Show>
    </>
  )
}
