// シフト表の共同編集。公開した版(baseline)と今の下書きの差分を見せ、ほかの人の今いるセルを範囲の飾りで出す。
//   ?rows=store で行を createStore で持つ。既定は signal の配列。
import { createMemo, createSignal, createStore, flush, reconcile, Show, snapshot } from 'solid-js'
import {
  SpreadsheetGrid,
  type GridChangesSummary,
  type GridColumn,
  type GridRangeDecoration,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid-solid'
import '@ishibashi0112/spreadsheet-grid-solid/style.css'
import { createDraft, createPublished, ROLES, SLOTS, STORES, type Shift } from './data'
import { publishShifts, serverLog } from './fakeServer'
import { createPresence } from './presence'

const toOptions = (values: readonly string[]) => values.map((value) => ({ value, label: value }))

const columns: GridColumn<Shift>[] = [
  { key: 'id', title: 'ID', width: 90, pinned: 'left' },
  { key: 'date', title: '日付', width: 120, editable: true, editor: { type: 'date' }, filterType: 'dateSet' },
  { key: 'slot', title: '時間帯', width: 150, editable: true, editor: { type: 'select', options: toOptions(SLOTS) }, filterType: 'set' },
  { key: 'staff', title: '担当', width: 130, editable: true, filterType: 'text' },
  { key: 'store', title: '店舗', width: 100, editable: true, editor: { type: 'select', options: toOptions(STORES) }, filterType: 'set' },
  { key: 'role', title: '役割', width: 100, editable: true, editor: { type: 'select', options: toOptions(ROLES) }, filterType: 'set' },
  { key: 'memo', title: 'メモ', width: 200, minWidth: 160, flex: 1, editable: true, filterType: 'text' },
]

const params = new URLSearchParams(location.search)
const MODE: 'store' | 'signal' = params.get('rows') === 'store' ? 'store' : 'signal'

export function App() {
  // 公開した版と下書きはサーバーから別々に届く(別々のオブジェクト)
  const published = createPublished()
  const draft = createDraft(published)
  const [baseline, setBaseline] = createSignal<Shift[]>(published)

  // 行の持ち方: signal か store
  // ?share=1: サーバーから届いた同じ行を baseline と下書きの両方に使う(よくある書き方)
  const initialRows = params.get('share') === '1' ? published : draft.rows
  const [rowsSignal, setRowsSignal] = createSignal<Shift[]>(initialRows)
  const [state, setState] = createStore<{ rows: Shift[] }>({ rows: initialRows })
  const rows = (): Shift[] => (MODE === 'store' ? state.rows : rowsSignal())
  const setRows = (next: Shift[]) => {
    if (MODE === 'store') setState((s) => { reconcile(next, 'id')(s.rows) })
    else setRowsSignal(next)
  }

  const [showRemoved, setShowRemoved] = createSignal(true)
  const [changedOnly, setChangedOnly] = createSignal(false)
  const [showOriginal, setShowOriginal] = createSignal(false)
  const [motionOff, setMotionOff] = createSignal(params.get('motion') === 'off')
  const [visible, setVisible] = createSignal(true)
  const [presencePaused, setPresencePaused] = createSignal(params.get('presence') === 'off')
  const [status, setStatus] = createSignal('')
  const [summary, setSummary] = createSignal<GridChangesSummary | null>(null)
  const [saving, setSaving] = createSignal(false)
  const [extra, setExtra] = createSignal<GridRangeDecoration[]>([])

  let grid!: SpreadsheetGridHandle<Shift>

  const rowKeys = createMemo(() => rows().map((r) => r.id))
  const presence = createPresence(rowKeys, presencePaused)

  // 範囲の飾り: 確認中(塗り)・要確認(破線)・ほかの人の今いるセル
  const decorations = (): GridRangeDecoration[] => [
    { id: 'review', rowKeys: rowKeys().slice(8, 12), columnKeys: ['staff', 'store'], label: '確認中', color: '#d97706', fill: true },
    { id: 'check', rowKeys: rowKeys().slice(14, 16), columnKeys: ['slot', 'staff', 'store', 'role'], label: '要確認(人数)', color: '#7c3aed', lineStyle: 'dashed' },
    ...presence.people().map((p) => ({ id: p.id, rowKeys: [p.rowKey], columnKeys: [p.columnKey], label: p.name, color: p.color })),
    ...extra(),
  ]

  const publish = async () => {
    const changes = grid.getChanges()
    setSaving(true)
    setStatus('公開しています…')
    // 送る時点の行(保存が成功したらこれを新しい baseline にする)
    const sent = MODE === 'store' ? snapshot(state.rows) : rows()
    try {
      await publishShifts({
        insert: changes.added?.map(({ row }) => row) ?? [],
        update: changes.rows.map(({ row }) => row),
        delete: changes.removed?.map(({ rowKey }) => rowKey) ?? [],
      })
      if (params.get('save') === 'guide') setBaseline(rows()) // ガイドの Solid のタブのとおり
      else setBaseline(MODE === 'store' ? structuredClone(sent) : sent) // 送った時点の行を新しい比べる相手に
      setStatus(`公開しました(追加 ${changes.addedCount ?? 0}・削除 ${changes.removedCount ?? 0}・変更 ${changes.cellCount} セル)`)
    } catch (e) {
      setStatus(`公開に失敗しました: ${(e as Error).message}`)
    } finally {
      setSaving(false)
    }
  }

  // 点検用の入口
  ;(window as any).__app = {
    mode: MODE,
    get grid() { return grid },
    rows: () => snapshot(rows()),
    rawRows: rows,
    baseline: () => baseline(),
    setBaseline: (b: Shift[]) => setBaseline(b),
    setRows: (r: Shift[]) => setRows(r),
    mutateStore: (fn: (s: { rows: Shift[] }) => void) => setState(fn),
    people: () => presence.people(),
    setPeople: presence.setPeople,
    setPresencePaused,
    setExtra,
    decorations,
    serverLog,
    draftInfo: draft.info,
    summary,
    flush,
    published,
  }

  return (
    <div class="app">
      <header class="toolbar">
        <h1>12 月のシフト(下書き)</h1>
        <span class="mode">行の持ち方: {MODE}</span>
        <button type="button" data-test="prev" onClick={() => grid.goToPrevChange()}>前の変更</button>
        <button type="button" data-test="next" onClick={() => grid.goToNextChange()}>次の変更</button>
        <button type="button" data-test="publish" disabled={saving()} onClick={publish}>公開する</button>
        <button type="button" data-test="revert" onClick={() => grid.revertChanges()}>下書きを捨てる</button>
        <button type="button" data-test="toggle" onClick={() => setVisible((v) => !v)}>{visible() ? '表を隠す' : '表を出す'}</button>
        <label><input type="checkbox" checked={showRemoved()} onChange={(e) => setShowRemoved(e.currentTarget.checked)} />削除の行</label>
        <label><input type="checkbox" checked={changedOnly()} onChange={(e) => setChangedOnly(e.currentTarget.checked)} />変更だけ</label>
        <label><input type="checkbox" checked={showOriginal()} onChange={(e) => setShowOriginal(e.currentTarget.checked)} />前の値</label>
        <label><input type="checkbox" checked={motionOff()} onChange={(e) => setMotionOff(e.currentTarget.checked)} />動きを止める</label>
        <label><input type="checkbox" checked={presencePaused()} onChange={(e) => setPresencePaused(e.currentTarget.checked)} />同期を止める</label>
      </header>
      <p class="status" data-test="status">
        {status()} {summary() ? `/ 未公開: 変更 ${summary()!.cellCount} セル・追加 ${summary()!.addedCount ?? 0} 行・削除 ${summary()!.removedCount ?? 0} 行` : ''}
      </p>
      <div class="grid-area">
        <Show when={visible()} fallback={<p>表は隠しています</p>}>
          <SpreadsheetGrid
            ref={grid}
            rows={rows()}
            columns={columns}
            onRowsChange={(next) => setRows(next)}
            rowKeyGetter={(row) => row.id}
            height="100%"
            theme="auto"
            motion={motionOff() ? 'off' : 'auto'}
            activeCellFollows={params.get('follows') === 'row' ? 'row' : 'position'}
            find
            trackChanges={{ baseline: baseline(), showRemoved: showRemoved(), changedOnly: changedOnly(), showOriginal: showOriginal() }}
            onChangesChange={(s) => setSummary(s)}
            rangeDecorations={decorations()}
            enableContextMenu
            getContextMenuItems={(p) => [...(p.revertItems ?? [])]}
          />
        </Show>
      </div>
    </div>
  )
}
