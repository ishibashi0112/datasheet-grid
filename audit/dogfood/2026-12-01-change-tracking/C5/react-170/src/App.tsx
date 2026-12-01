// Solid 版のシフト表と同じ表を React 版で(比較用の最小構成)
import { useRef, useState } from 'react'
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid'
import { DAYS, DEPTS, EMPLOYMENTS, SHIFT_CODES, SHIFT_LABELS, createStaffList, weekdayOf, type ShiftCode, type Staff } from './data'

const shiftOptions = SHIFT_CODES.map((code) => ({ value: code, label: SHIFT_LABELS[code] }))
const toOptions = (values: readonly string[]) => values.map((value) => ({ value, label: value }))
const countShift = (row: Staff, codes: readonly ShiftCode[]) => DAYS.reduce((n, day) => (codes.includes(row[`d${day}`] as ShiftCode) ? n + 1 : n), 0)
const columns: GridColumn<Staff>[] = [
  { key: 'code', title: '職員番号', width: 92, pinned: 'left', editable: false },
  { key: 'name', title: '氏名', width: 120, pinned: 'left', validate: ({ value }) => (String(value ?? '').trim() === '' ? '氏名を入力してください' : true) },
  { key: 'dept', title: '部署', width: 110, editor: { type: 'select', options: toOptions(DEPTS) } },
  { key: 'employment', title: '雇用', width: 76, editor: { type: 'select', options: toOptions(EMPLOYMENTS) } },
  { key: 'nightOk', title: '夜勤可', width: 64, align: 'center', editor: { type: 'checkbox' } },
  ...DAYS.map((day): GridColumn<Staff> => ({
    key: `d${day}`, title: `${day}(${weekdayOf(day)})`, width: 58, align: 'center',
    editor: { type: 'select', options: shiftOptions, clipboard: 'label' },
    valueFormatter: ({ value }) => (value ? (SHIFT_LABELS[value as ShiftCode] ?? String(value)) : ''),
    conditionalFormat: { chips: { N: 'critical', A: 'warning', P: 'good' } },
  })),
  { key: 'workDays', title: '出勤', width: 60, align: 'right', editable: false, pinned: 'right', getValue: (row) => countShift(row, ['D', 'E', 'L', 'N']) },
  { key: 'note', title: '備考', width: 140 },
]

function Grid({ rows, setRows, track, onUnsaved, gridRef }: { rows: Staff[]; setRows: (r: Staff[]) => void; track: boolean; onUnsaved: (n: number) => void; gridRef: React.RefObject<SpreadsheetGridHandle<Staff> | null> }) {
  return (
    <SpreadsheetGrid<Staff>
      ref={gridRef}
      rows={rows}
      onRowsChange={setRows}
      rowKeyGetter={(row) => row.id}
      columns={columns}
      height={600}
      density="compact"
      fillHandle
      enableContextMenu
      getContextMenuItems={(p) => [...(p.revertItems ?? [])]}
      trackChanges={track}
      onChangesChange={({ rowCount }) => onUnsaved(rowCount)}
    />
  )
}

export function App() {
  const params = new URLSearchParams(location.search)
  const [rows, setRows] = useState(() => createStaffList(Number(params.get('count') ?? 300)))
  const [track] = useState(params.get('track') !== '0')
  const [visible, setVisible] = useState(true)
  const [unsaved, setUnsaved] = useState(0)
  const gridRef = useRef<SpreadsheetGridHandle<Staff>>(null)
  Object.assign(window, {
    __app: {
      get grid() { return gridRef.current },
      rows: () => rows,
      setVisible,
      addRowExternal: (row: Staff) => setRows((prev) => [row, ...prev]),
    },
  })
  return (
    <div style={{ padding: 12 }}>
      <div className="toolbar">
        <label><input type="checkbox" checked={visible} onChange={(e) => setVisible(e.currentTarget.checked)} /> 表を表示</label>
        <button type="button" className="primary">保存({unsaved} 人)</button>
        <span className="message"></span>
      </div>
      {visible ? <Grid rows={rows} setRows={setRows} track={track} onUnsaved={setUnsaved} gridRef={gridRef} /> : <p>表を隠しています</p>}
    </div>
  )
}
