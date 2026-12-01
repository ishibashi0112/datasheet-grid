// Solid 版の割り当て表と同じ構成の React 版(比較用)
import { useMemo, useRef, useState } from 'react'
import {
  SpreadsheetGrid,
  numberFormatter,
  type GridColumn,
  type GridColumnGroup,
  type GridSelectEditorOption,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid'
import '@ishibashi0112/spreadsheet-grid/style.css'
import { DAY_KEYS, TASKS_BY_DEPT, createAssignments, dayTitle, deptName, staffById, staffOptions, taskLabel, toTaskOption, type Assignment, type DeptId, type Staff } from './data'
import { searchSupportSites, setFailRate, stats } from './fakeApi'

declare global {
  interface Window {
    __app: Record<string, unknown>
  }
}
const staffName = (id: unknown) => (typeof id === 'string' ? staffById.get(id)?.name ?? id : '')

export function App() {
  const [rows, setRows] = useState(createAssignments)
  const [dept, setDept] = useState<DeptId>('nurse')
  const [masterVersion, setMasterVersion] = useState(0)
  const [visible, setVisible] = useState(true)
  const grid = useRef<SpreadsheetGridHandle<Assignment>>(null)
  const changeCount = useRef(0)
  const rowsRef = useRef(rows)
  rowsRef.current = rows

  const taskOptions = useMemo(() => {
    const list = TASKS_BY_DEPT[dept].map(toTaskOption)
    for (let i = 1; i <= masterVersion; i++) list.push({ value: `TMP-${i}`, label: `臨時業務 ${i}`, description: '取り直しで追加', searchText: `りんじ ${i}` })
    return list
  }, [dept, masterVersion])

  const columns = useMemo<GridColumn<Assignment>[]>(
    () => [
      {
        key: 'staffId',
        title: '職員',
        width: 170,
        pinned: 'left',
        editable: true,
        editor: {
          type: 'select',
          options: staffOptions,
          search: true,
          fillRow: (option: GridSelectEditorOption) => {
            const staff = option.data as Staff
            return { dept: deptName(staff.dept), kubun: staff.kubun, wage: staff.wage }
          },
        },
        valueFormatter: ({ value }) => staffName(value),
        filterType: 'set',
        filterOptions: staffOptions,
        renderCell: (ctx) => (
          <span className="staff-cell">
            <span className="staff-name">{staffName(ctx.value)}</span>
            {ctx.row.kubun ? <span className="badge badge-full">{ctx.row.kubun}</span> : null}
          </span>
        ),
      },
      { key: 'dept', title: '所属', width: 90, editable: false, filterType: 'set' },
      { key: 'kubun', title: '区分', width: 70, editable: false, filterType: 'set' },
      { key: 'wage', title: '時給', width: 80, align: 'right', editable: false, valueFormatter: numberFormatter({ maximumFractionDigits: 0 }) },
      ...DAY_KEYS.map(
        (key, index): GridColumn<Assignment> => ({
          key,
          title: dayTitle(index),
          width: 110,
          editable: true,
          editor: { type: 'select', options: taskOptions, search: true },
          valueFormatter: ({ value }) => taskLabel(value),
        }),
      ),
      {
        key: 'support',
        title: '応援先',
        width: 200,
        editable: true,
        editor: {
          type: 'select',
          options: [],
          loadOptions: async ({ query, signal }) => {
            const sites = await searchSupportSites(query, signal)
            return sites.map((s) => ({ value: s.id, label: s.name, description: s.area, searchText: s.kana }))
          },
          fillRow: (option) => ({ supportName: option.label }),
        },
        valueFormatter: ({ row }) => row?.supportName ?? '',
      },
      { key: 'note', title: '備考', width: 160, editable: true },
    ],
    [taskOptions],
  )

  const columnGroups: GridColumnGroup[] = useMemo(
    () => [
      { key: 'w1', title: '第 1 週', children: DAY_KEYS.slice(0, 7) as unknown as string[] },
      { key: 'w2', title: '第 2 週', children: DAY_KEYS.slice(7) as unknown as string[] },
    ],
    [],
  )

  window.__app = {
    setDept,
    bumpMaster: () => setMasterVersion((v) => v + 1),
    setVisible,
    setFailRate,
    stats,
    getRows: () => rowsRef.current,
    getChangeCount: () => changeCount.current,
    grid: () => grid.current,
  }

  return (
    <div className="app">
      <header className="toolbar">
        <h1>React 比較</h1>
        <button type="button" onClick={() => setVisible((v) => !v)}>{visible ? '表を隠す' : '表を出す'}</button>
      </header>
      <div className="grid-area">
        {visible ? (
          <SpreadsheetGrid
            ref={grid}
            rows={rows}
            columns={columns}
            columnGroups={columnGroups}
            onRowsChange={(next) => {
              changeCount.current++
              setRows(next)
            }}
            rowKeyGetter={(row) => row.id}
            height="100%"
            imeDirectInput
            fillHandle
          />
        ) : (
          <div>hidden</div>
        )}
      </div>
    </div>
  )
}
