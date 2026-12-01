import { useCallback, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { SpreadsheetGrid, type GridState, type SpreadsheetGridHandle, type TreeRowOpenChangeParams } from '@ishibashi0112/spreadsheet-grid'
import '@ishibashi0112/spreadsheet-grid/style.css'
import { columns, getParentKey, rowKey } from './columns'
import { createBom, createChildPart, type BomRow } from './data'

const params = new URLSearchParams(location.search)
const STATE_KEY = 'bom-grid-state'
type Depth = 'all' | 0 | 1 | 2 | 3
const parseDepth = (v: string | null): Depth => (v === null || v === 'all' ? 'all' : (Number(v) as Depth))

export function App() {
  const [treeOn, setTreeOn] = useState(params.get('tree') !== '0')
  const [depth, setDepth] = useState<Depth>(parseDepth(params.get('depth') ?? '1'))
  const [visible, setVisible] = useState(true)
  const [persist] = useState(params.get('persist') !== '0')
  return (
    <div className="app">
      <header className="toolbar">
        <h1>部品表(BOM)React</h1>
        <label><input id="tree-on" type="checkbox" checked={treeOn} onChange={(e) => setTreeOn(e.currentTarget.checked)} />階層で見る</label>
        <select id="depth" value={String(depth)} onChange={(e) => setDepth(parseDepth(e.currentTarget.value))}>
          <option value="all">全部</option><option value="0">0</option><option value="1">1</option><option value="2">2</option><option value="3">3</option>
        </select>
        <button id="toggle-visible" type="button" onClick={() => setVisible((v) => !v)}>{visible ? '表を隠す' : '表を出す'}</button>
      </header>
      {visible ? <BomGrid treeOn={treeOn} depth={depth} persist={persist} /> : <p className="hint">表を隠しています</p>}
    </div>
  )
}

function BomGrid(props: { treeOn: boolean; depth: Depth; persist: boolean }) {
  const [rows, setRows] = useState<BomRow[]>(() => createBom())
  const grid = useRef<SpreadsheetGridHandle<BomRow>>(null)
  const [initialState] = useState<GridState | undefined>(() => {
    const saved = props.persist ? localStorage.getItem(STATE_KEY) : null
    return saved ? JSON.parse(saved) : undefined
  })
  const [openLog, setOpenLog] = useState<string[]>([])
  const [query, setQuery] = useState('')
  const [message, setMessage] = useState('')
  const log = useCallback((p: TreeRowOpenChangeParams) => setOpenLog((c) => [`${String(p.rowKey)} ${p.open ? '開' : '閉'}`, ...c].slice(0, 6)), [])
  ;(window as any).grid = grid.current
  ;(window as any).bomRows = () => rows
  ;(window as any).reactFlushSync = flushSync
  const selectedRowKeys = () => new Set((grid.current?.getSelectedRows() ?? []).map((r) => r.id))
  const reveal = () => {
    const q = query.trim()
    const target = rows.find((r) => r.id === q) ?? rows.find((r) => r.code === q)
    if (!target) return setMessage(`「${q}」は見つかりません`)
    grid.current?.revealRow(target.id)
    const index = grid.current?.getViewRowIndex(target.id) ?? -1
    if (index >= 0) grid.current?.setActiveCell({ row: index, col: 1 })
    setMessage(`${target.code} ${target.name} を表示しました(表示の ${index + 1} 行目)`)
  }
  const addChild = () => {
    const parent = rows.find((r) => r.id === [...selectedRowKeys()][0])
    if (!parent) return
    const child = createChildPart(parent)
    flushSync(() => setRows((current) => { const i = current.findIndex((r) => r.id === parent.id); return [...current.slice(0, i + 1), child, ...current.slice(i + 1)] }))
    grid.current?.revealRow(child.id)
    const index = grid.current?.getViewRowIndex(child.id) ?? -1
    console.debug('addChild', index)
    if (index >= 0) grid.current?.startEditing(index, 1)
  }
  return (
    <>
      <div className="toolbar">
        <button type="button" id="expand-all" onClick={() => grid.current?.expandAllTreeRows()}>全部開く</button>
        <button type="button" id="collapse-all" onClick={() => grid.current?.collapseAllTreeRows()}>全部閉じる</button>
        <input id="reveal-input" placeholder="品番 / 行 ID" value={query} onChange={(e) => setQuery(e.currentTarget.value)} onKeyDown={(e) => e.key === 'Enter' && reveal()} />
        <button type="button" id="reveal" onClick={reveal}>表示</button>
        <button type="button" id="add-child" onClick={addChild}>選んだ行の下に追加</button>
        <span id="message" className="hint">{message}</span>
      </div>
      <div className="hint" id="open-log">開閉: {openLog.join(' / ')}</div>
      <div className="grid-area">
        <SpreadsheetGrid
          ref={(h) => { grid.current = h; (window as any).grid = h }}
          rows={rows}
          columns={columns}
          onRowsChange={setRows}
          rowKeyGetter={rowKey}
          treeData={props.treeOn ? { getParentKey, column: 'name', defaultOpenDepth: props.depth } : undefined}
          onTreeRowOpenChange={log}
          initialState={initialState}
          onStateChange={(state) => { if (props.persist) localStorage.setItem(STATE_KEY, JSON.stringify(state)) }}
          trackChanges
          height="100%"
          fillHandle
          find
          totalRow
        />
      </div>
    </>
  )
}
