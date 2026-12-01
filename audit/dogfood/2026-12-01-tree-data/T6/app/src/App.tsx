// 組織図の編集(5,000 人)。上司(managerId)で親を決めるツリーデータの表。
//   上司の列を変えると、その社員(と部下)が別の上司の下へ移る。
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  SpreadsheetGrid,
  numberFormatter,
  type GridColumn,
  type GridContextMenuItem,
  type GridContextMenuParams,
  type GridSelectEditorOption,
  type GridState,
  type SpreadsheetGridHandle,
  type TreeRowOpenChangeParams,
} from '@ishibashi0112/spreadsheet-grid'
import '@ishibashi0112/spreadsheet-grid/style.css'
import { TITLES, createEmployee, createEmployees, type Employee } from './data'

const STORAGE_KEY = 'org-chart-grid-state'

function loadSavedState(): GridState | undefined {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as GridState) : undefined
  } catch {
    return undefined
  }
}

const params = new URLSearchParams(location.search)
const DEFAULT_DEPTH = params.get('depth')
const FOLLOWS = params.get('follows') === 'row' ? 'row' : 'position'
const USE_INITIAL_STATE = params.get('initial') !== 'off'
const ASYNC = params.get('async') === '1'
const TREE_OFF = params.get('tree') === 'off'
const VALIDATE = params.get('validate') === '1'

type LogEntry = { at: number; text: string }

export function App() {
  const [rows, setRows] = useState<Employee[]>(() => (ASYNC ? [] : createEmployees(5000)))
  // サーバーから読む想定(?async=1): 最初は空で、少し後に届く
  useEffect(() => {
    if (!ASYNC) return
    const t = setTimeout(() => setRows(createEmployees(5000)), 600)
    return () => clearTimeout(t)
  }, [])
  const gridRef = useRef<SpreadsheetGridHandle<Employee>>(null)
  const [initialState] = useState(() => (USE_INITIAL_STATE ? loadSavedState() : undefined))
  const [log, setLog] = useState<LogEntry[]>([])
  const [activeKey, setActiveKey] = useState<string | null>(null)
  const [selectedCount, setSelectedCount] = useState(0)
  const [undoState, setUndoState] = useState({ canUndo: false, canRedo: false })
  const [search, setSearch] = useState('')
  const [deleteMode, setDeleteMode] = useState<'promote' | 'cascade' | 'orphan'>('promote')

  const pushLog = useCallback((text: string) => {
    setLog((prev) => [{ at: Date.now(), text }, ...prev].slice(0, 40))
  }, [])

  // 上司の候補(全社員)。名前を直したら候補も変わるので rows から作る。
  const managerOptions = useMemo<GridSelectEditorOption[]>(
    () =>
      rows.map((e) => ({
        value: e.id,
        label: e.name || `(名前なし ${e.employeeNo})`,
        description: `${e.employeeNo} ${e.title} ${e.department}`,
        searchText: e.employeeNo,
      })),
    [rows],
  )
  const nameById = useMemo(() => new Map(rows.map((e) => [e.id, e.name])), [rows])
  const byId = useMemo(() => new Map(rows.map((e) => [e.id, e])), [rows])
  const departments = useMemo(() => [...new Set(rows.map((e) => e.department))].sort(), [rows])

  const columns = useMemo<GridColumn<Employee>[]>(
    () => [
      {
        key: 'name',
        title: '氏名',
        width: 260,
        editable: true,
        filterType: 'text',
        renderCell: ({ value, tree, row }) => (
          <span style={{ fontWeight: tree?.hasChildren ? 600 : 400 }}>
            {String(value ?? '')}
            {tree?.hasChildren && row ? <span className="badge">{row.title}</span> : null}
          </span>
        ),
      },
      { key: 'employeeNo', title: '社員番号', width: 100, filterType: 'text' },
      {
        key: 'title',
        title: '役職',
        width: 90,
        editable: true,
        editor: { type: 'select', options: TITLES.map((t) => ({ value: t, label: t })) },
        filterType: 'set',
      },
      {
        key: 'managerId',
        title: '上司',
        width: 160,
        editable: true,
        editor: { type: 'select', options: managerOptions, search: true },
        // 自分や自分の部下を上司にすると循環するので、確定の前に止める(?validate=1)
        ...(VALIDATE
          ? {
              validationMode: 'reject' as const,
              validate: ({ row, value }: { row: Employee; value: unknown }) => {
                if (value == null || value === '') return true
                if (!byId.has(String(value))) return '社員が見つかりません'
                let cur: string | null = String(value)
                const seen = new Set<string>()
                while (cur && !seen.has(cur)) {
                  if (cur === row.id) return '自分か自分の部下は上司にできません'
                  seen.add(cur)
                  cur = byId.get(cur)?.managerId ?? null
                }
                return true
              },
            }
          : {}),
        valueFormatter: ({ value }) => (value == null ? '' : (nameById.get(String(value)) ?? `(不明 ${String(value)})`)),
        filterType: 'text',
      },
      {
        key: 'department',
        title: '部署',
        width: 170,
        editable: true,
        editor: { type: 'select', options: departments.map((d) => ({ value: d, label: d })) },
        filterType: 'set',
      },
      { key: 'joinedAt', title: '入社日', width: 120, editable: true, editor: { type: 'date' }, filterType: 'date' },
      {
        key: 'salary',
        title: '年収(万円)',
        width: 120,
        align: 'right',
        editable: true,
        editor: { type: 'number', min: 0 },
        valueFormatter: numberFormatter(),
        aggFunc: 'sum',
        filterType: 'number',
      },
    ],
    [managerOptions, nameById, departments, byId],
  )

  // 開閉の通知(ドキュメントでは印・キー・setTreeRowOpen・revealRow・検索の移動で呼ぶ)
  const onTreeRowOpenChange = useCallback(
    ({ rowKey, open }: TreeRowOpenChangeParams) => {
      const name = nameById.get(String(rowKey)) ?? String(rowKey)
      pushLog(`開閉: ${name}(${String(rowKey)})を${open ? '開いた' : '閉じた'}`)
      ;(window as unknown as { __openLog: unknown[] }).__openLog.push({ rowKey, open })
    },
    [nameById, pushLog],
  )

  const onStateChange = useCallback((state: GridState) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    ;(window as unknown as { __stateLog: unknown[] }).__stateLog.push(state.closedTreeRows ?? null)
  }, [])

  // 部下を足す(アクティブセルの社員の部下として)
  const addSubordinate = (managerKey: string | null) => {
    const manager = rows.find((e) => e.id === managerKey)
    const added = createEmployee(manager?.id ?? null, manager?.department ?? '本社')
    added.name = `新入社員 ${added.employeeNo.slice(-3)}`
    gridRef.current?.applyRows([...rows, added])
    pushLog(`追加: ${added.name}(上司 ${manager?.name ?? 'なし'})`)
    requestAnimationFrame(() => gridRef.current?.revealRow(added.id))
  }

  // 社員を消す。部下の扱いを選べる。
  const deleteEmployees = (keys: Set<string>) => {
    if (keys.size === 0) return
    const byId = new Map(rows.map((e) => [e.id, e]))
    let next: Employee[]
    if (deleteMode === 'cascade') {
      const removed = new Set(keys)
      let changed = true
      while (changed) {
        changed = false
        for (const e of rows) {
          if (!removed.has(e.id) && e.managerId && removed.has(e.managerId)) {
            removed.add(e.id)
            changed = true
          }
        }
      }
      next = rows.filter((e) => !removed.has(e.id))
    } else if (deleteMode === 'promote') {
      const resolve = (id: string | null): string | null => {
        let cur = id
        while (cur && keys.has(cur)) cur = byId.get(cur)?.managerId ?? null
        return cur
      }
      next = rows
        .filter((e) => !keys.has(e.id))
        .map((e) => (e.managerId && keys.has(e.managerId) ? { ...e, managerId: resolve(e.managerId) } : e))
    } else {
      // 部下はそのまま(いない上司を指す)
      next = rows.filter((e) => !keys.has(e.id))
    }
    gridRef.current?.applyRows(next)
    pushLog(`削除: ${keys.size} 人(${deleteMode})→ 残り ${next.length} 人`)
  }

  const getContextMenuItems = (p: GridContextMenuParams<Employee>): GridContextMenuItem[] => {
    const row = p.target.row
    if (!row) return []
    const key = String(p.target.rowKey)
    return [
      { kind: 'label', label: row.name || row.employeeNo },
      { id: 'add', label: 'この人の部下を追加', onSelect: () => addSubordinate(key) },
      { id: 'open', label: '配下をすべて開く', onSelect: () => openDescendants(key, true) },
      { id: 'close', label: '配下をすべて閉じる', onSelect: () => openDescendants(key, false) },
      {
        id: 'top',
        label: '上司なしにする',
        onSelect: () =>
          gridRef.current?.applyRows(rows.map((e) => (e.id === key ? { ...e, managerId: null } : e))),
      },
      { kind: 'separator' },
      { id: 'delete', label: 'この社員を削除', danger: true, onSelect: () => deleteEmployees(new Set([key])) },
    ]
  }

  const openDescendants = (key: string, open: boolean) => {
    const children = new Map<string, string[]>()
    for (const e of rows) {
      if (!e.managerId) continue
      const list = children.get(e.managerId) ?? []
      list.push(e.id)
      children.set(e.managerId, list)
    }
    const stack = [key]
    while (stack.length) {
      const k = stack.pop()!
      const kids = children.get(k)
      if (!kids) continue
      gridRef.current?.setTreeRowOpen(k, open)
      stack.push(...kids)
    }
  }

  // 役職で開く深さを決める(applyState の closedTreeRows)
  const showUntil = (title: string) => {
    const rank = TITLES.indexOf(title as (typeof TITLES)[number])
    const closed = rows.filter((e) => TITLES.indexOf(e.title as (typeof TITLES)[number]) >= rank).map((e) => e.id)
    gridRef.current?.applyState({ closedTreeRows: closed })
    pushLog(`applyState: ${title} 以下を閉じる(${closed.length} キー)`)
  }

  const exportSelected = () => {
    const keys = new Set((gridRef.current?.getSelectedRowKeys() ?? []).map(String))
    const data = gridRef.current?.getExportData({ scope: 'view' })
    if (!data) return
    // getExportData は行のキーを返さないので、社員番号の列で選んだ行を探す
    const noIndex = data.columns.findIndex((c) => c.key === 'employeeNo')
    const selectedNos = new Set(rows.filter((e) => keys.has(e.id)).map((e) => e.employeeNo))
    const picked = data.rows
      .map((r, i) => ({ r, level: data.treeLevels?.[i] ?? null }))
      .filter(({ r }) => selectedNos.has(String(r[noIndex]?.value)))
    const text = picked
      .map(({ r, level }) => `${'　'.repeat(level ?? 0)}${r.map((c) => c.text).join('\t')}`)
      .join('\n')
    ;(window as unknown as { __lastExport: unknown }).__lastExport = { data, picked: picked.length, text }
    pushLog(`選択した ${keys.size} 人を出力(${picked.length} 行)`)
    setExportText(text)
  }
  const [exportText, setExportText] = useState('')

  useEffect(() => {
    ;(window as unknown as { __grid: unknown }).__grid = gridRef.current
    ;(window as unknown as { __rows: unknown }).__rows = rows
  })

  return (
    <div className="app">
      <header className="toolbar">
        <h1>組織図</h1>
        <button type="button" onClick={() => gridRef.current?.expandAllTreeRows()}>
          全部開く
        </button>
        <button type="button" onClick={() => gridRef.current?.collapseAllTreeRows()}>
          全部閉じる
        </button>
        <button type="button" onClick={() => showUntil('課長')}>
          部長まで表示
        </button>
        <button type="button" onClick={() => addSubordinate(activeKey)}>
          部下を追加
        </button>
        <select aria-label="削除の仕方" value={deleteMode} onChange={(e) => setDeleteMode(e.target.value as typeof deleteMode)}>
          <option value="promote">部下は上の上司へ</option>
          <option value="cascade">部下も消す</option>
          <option value="orphan">部下はそのまま</option>
        </select>
        <button
          type="button"
          onClick={() => deleteEmployees(new Set((gridRef.current?.getSelectedRowKeys() ?? []).map(String)))}
        >
          選んだ社員を削除({selectedCount})
        </button>
        <button type="button" onClick={exportSelected}>
          選んだ社員を出力
        </button>
        <button type="button" disabled={!undoState.canUndo} onClick={() => gridRef.current?.undo()}>
          元に戻す
        </button>
        <button type="button" disabled={!undoState.canRedo} onClick={() => gridRef.current?.redo()}>
          やり直す
        </button>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            const hit = rows.find((r) => r.name.includes(search) || r.employeeNo === search)
            if (hit) {
              gridRef.current?.revealRow(hit.id)
              pushLog(`revealRow: ${hit.name}`)
            } else pushLog(`見つからない: ${search}`)
          }}
        >
          <input aria-label="社員を探す" placeholder="氏名か社員番号" value={search} onChange={(e) => setSearch(e.target.value)} />
          <button type="submit">見せる</button>
        </form>
      </header>
      <main className="main">
        <div className="grid">
          <SpreadsheetGrid<Employee>
            ref={gridRef}
            rows={rows}
            onRowsChange={setRows}
            columns={columns}
            rowKeyGetter={(row) => row.id}
            treeData={TREE_OFF ? undefined : {
              getParentKey: (row) => row.managerId,
              column: 'name',
              defaultOpenDepth: DEFAULT_DEPTH == null ? 2 : DEFAULT_DEPTH === 'all' ? 'all' : Number(DEFAULT_DEPTH),
            }}
            onTreeRowOpenChange={onTreeRowOpenChange}
            initialState={initialState}
            onStateChange={onStateChange}
            enableRowSelection
            onRowSelectionChange={() => setSelectedCount(gridRef.current?.getSelectedRowCount() ?? 0)}
            onPasteSkipped={(p) => pushLog(`貼り付けで飛ばした: ${p.cells.length} セル(${p.cells.map((c) => c.reason).join(',')})`)}
            enableContextMenu
            getContextMenuItems={getContextMenuItems}
            onUndoRedoStateChange={setUndoState}
            onActiveCellChange={(cell) => setActiveKey(cell ? String(cell.rowKey) : null)}
            activeCellFollows={FOLLOWS}
            enableGlobalFilter
            globalFilterMatch="both"
            enableColumnFilter
            find
            fillHandle
            height="100%"
          />
        </div>
        <aside className="side">
          <h2>ログ</h2>
          <ol className="log">
            {log.map((l) => (
              <li key={l.at + l.text}>{l.text}</li>
            ))}
          </ol>
          <h2>出力</h2>
          <pre className="export">{exportText}</pre>
        </aside>
      </main>
    </div>
  )
}

;(window as unknown as { __openLog: unknown[] }).__openLog = []
;(window as unknown as { __stateLog: unknown[] }).__stateLog = []