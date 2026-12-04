// RD5 の比較用: Solid 版と同じシフト表を React 版で(同じ tarball の React 版)
import { useEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import {
  SpreadsheetGrid,
  type GridChangesSummary,
  type GridColumn,
  type GridRangeDecoration,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid'
import '@ishibashi0112/spreadsheet-grid/style.css'
import { createDraft, createPublished, ROLES, SLOTS, STORES, type Shift } from './data'
import { publishShifts, serverLog } from './fakeServer'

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
const published = createPublished()
const draft = createDraft(published)
type Presence = { id: string; name: string; color: string; rowKey: string; columnKey: string }
const PEOPLE = [
  { id: 'u-sato', name: '佐藤(店長)', color: '#2563eb' },
  { id: 'u-suzuki', name: '鈴木', color: '#db2777' },
  { id: 'u-takahashi', name: '高橋', color: '#059669' },
]
const PCOLS = ['slot', 'staff', 'store', 'role', 'memo']
const rowKeyGetter = (row: Shift) => row.id

export function App() {
  const [baseline, setBaseline] = useState<Shift[]>(published)
  const [rows, setRows] = useState<Shift[]>(draft.rows)
  const [showRemoved, setShowRemoved] = useState(true)
  const [changedOnly, setChangedOnly] = useState(false)
  const [showOriginal, setShowOriginal] = useState(false)
  const [motionOff, setMotionOff] = useState(params.get('motion') === 'off')
  const [visible, setVisible] = useState(true)
  const [paused, setPaused] = useState(params.get('presence') === 'off')
  const [status, setStatus] = useState('')
  const [summary, setSummary] = useState<GridChangesSummary | null>(null)
  const [saving, setSaving] = useState(false)
  const [extra, setExtra] = useState<GridRangeDecoration[]>([])
  const [people, setPeople] = useState<Presence[]>(() => PEOPLE.map((p, i) => ({ ...p, rowKey: draft.rows[2 + i * 3].id, columnKey: PCOLS[i] })))
  const gridRef = useRef<SpreadsheetGridHandle<Shift>>(null)
  const rowKeys = useMemo(() => rows.map((r) => r.id), [rows])

  useEffect(() => {
    if (paused) return
    let t: ReturnType<typeof setTimeout>
    const tick = () => {
      const who = Math.floor(Math.random() * PEOPLE.length)
      setPeople((list) => list.map((p, i) => {
        if (i !== who) return p
        const at = Math.max(0, rowKeys.indexOf(p.rowKey))
        const nextAt = Math.min(Math.max(0, at + Math.floor(Math.random() * 5) - 2), 40)
        return { ...p, rowKey: rowKeys[nextAt] ?? p.rowKey, columnKey: Math.random() < 0.3 ? PCOLS[Math.floor(Math.random() * PCOLS.length)] : p.columnKey }
      }))
      t = setTimeout(tick, 1000 + Math.random() * 1000)
    }
    t = setTimeout(tick, 1000)
    return () => clearTimeout(t)
  }, [paused, rowKeys])

  // useMemo しないで毎回作る(ガイド: 中身が同じなら何もしない)
  const decorations: GridRangeDecoration[] = [
    { id: 'review', rowKeys: rowKeys.slice(8, 12), columnKeys: ['staff', 'store'], label: '確認中', color: '#d97706', fill: true },
    { id: 'check', rowKeys: rowKeys.slice(14, 16), columnKeys: ['slot', 'staff', 'store', 'role'], label: '要確認(人数)', color: '#7c3aed', lineStyle: 'dashed' },
    ...people.map((p) => ({ id: p.id, rowKeys: [p.rowKey], columnKeys: [p.columnKey], label: p.name, color: p.color })),
    ...extra,
  ]

  const publish = async () => {
    const grid = gridRef.current
    if (!grid) return
    const changes = grid.getChanges()
    const sent = rows
    setSaving(true); setStatus('公開しています…')
    try {
      await publishShifts({ insert: changes.added?.map(({ row }) => row) ?? [], update: changes.rows.map(({ row }) => row), delete: changes.removed?.map(({ rowKey }) => rowKey) ?? [] })
      setBaseline(sent)
      setStatus(`公開しました(追加 ${changes.addedCount ?? 0}・削除 ${changes.removedCount ?? 0}・変更 ${changes.cellCount} セル)`)
    } catch (e) {
      setStatus(`公開に失敗しました: ${(e as Error).message}`)
    } finally { setSaving(false) }
  }

  const latest = { rows, baseline, people, decorations, summary }
  const latestRef = useRef(latest)
  useEffect(() => { latestRef.current = latest })
  useEffect(() => {
    ;(window as any).__app = {
      mode: 'react',
      get grid() { return gridRef.current },
      rows: () => JSON.parse(JSON.stringify(latestRef.current.rows)),
      rawRows: () => latestRef.current.rows,
      baseline: () => latestRef.current.baseline,
      setBaseline: (b: Shift[]) => flushSync(() => setBaseline(b)),
      setRows: (r: Shift[]) => flushSync(() => setRows(r)),
      people: () => latestRef.current.people,
      setPeople: (f: any) => flushSync(() => setPeople(f)),
      setPresencePaused: setPaused,
      setExtra: (x: GridRangeDecoration[]) => flushSync(() => setExtra(x)),
      decorations: () => latestRef.current.decorations,
      serverLog,
      draftInfo: draft.info,
      summary: () => latestRef.current.summary,
      flush: () => {},
      published,
    }
  }, [])

  return (
    <div className="app">
      <header className="toolbar">
        <h1>12 月のシフト(下書き)</h1>
        <span className="mode">React 版</span>
        <button type="button" data-test="prev" onClick={() => gridRef.current?.goToPrevChange()}>前の変更</button>
        <button type="button" data-test="next" onClick={() => gridRef.current?.goToNextChange()}>次の変更</button>
        <button type="button" data-test="publish" disabled={saving} onClick={publish}>公開する</button>
        <button type="button" data-test="revert" onClick={() => gridRef.current?.revertChanges()}>下書きを捨てる</button>
        <button type="button" data-test="toggle" onClick={() => setVisible((v) => !v)}>{visible ? '表を隠す' : '表を出す'}</button>
        <label><input type="checkbox" checked={showRemoved} onChange={(e) => setShowRemoved(e.currentTarget.checked)} />削除の行</label>
        <label><input type="checkbox" checked={changedOnly} onChange={(e) => setChangedOnly(e.currentTarget.checked)} />変更だけ</label>
        <label><input type="checkbox" checked={showOriginal} onChange={(e) => setShowOriginal(e.currentTarget.checked)} />前の値</label>
        <label><input type="checkbox" checked={motionOff} onChange={(e) => setMotionOff(e.currentTarget.checked)} />動きを止める</label>
        <label><input type="checkbox" checked={paused} onChange={(e) => setPaused(e.currentTarget.checked)} />同期を止める</label>
      </header>
      <p className="status" data-test="status">{status} {summary ? `/ 未公開: 変更 ${summary.cellCount} セル・追加 ${summary.addedCount ?? 0} 行・削除 ${summary.removedCount ?? 0} 行` : ''}</p>
      <div className="grid-area">
        {visible ? (
          <SpreadsheetGrid
            ref={gridRef}
            rows={rows}
            columns={columns}
            onRowsChange={setRows}
            rowKeyGetter={rowKeyGetter}
            height="100%"
            theme="auto"
            motion={motionOff ? 'off' : 'auto'}
            find
            trackChanges={{ baseline, showRemoved, changedOnly, showOriginal }}
            onChangesChange={setSummary}
            rangeDecorations={decorations}
            enableContextMenu
            getContextMenuItems={(p) => [...(p.revertItems ?? [])]}
          />
        ) : <p>表は隠しています</p>}
      </div>
    </div>
  )
}
