import { forwardRef } from 'react'
import {
  SpreadsheetGrid,
  type GridColumn,
  type SpreadsheetGridHandle,
  type SpreadsheetGridProps,
} from '@ishibashi0112/spreadsheet-grid'
import { EMPLOYEES, KINDS, type Attendance } from './data'

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/

const validateTime = ({ value }: { value: unknown }) =>
  value == null || value === '' || TIME_RE.test(String(value)) || '時刻は HH:mm で入力してください'

export const attendanceColumns: GridColumn<Attendance>[] = [
  {
    key: 'date',
    title: '日付',
    width: 130,
    pinned: 'left',
    editor: { type: 'date' },
    validate: ({ value }) => (value != null && value !== '') || '日付は必須です',
  },
  {
    key: 'employee',
    title: '社員',
    width: 140,
    editor: { type: 'select', options: EMPLOYEES, clipboard: 'label' },
    valueFormatter: ({ value }) => EMPLOYEES.find((e) => e.value === value)?.label ?? String(value ?? ''),
    validate: ({ value }) => (value != null && value !== '') || '社員を選んでください',
  },
  { key: 'clockIn', title: '出勤', width: 90, validate: validateTime },
  {
    key: 'clockOut',
    title: '退勤',
    width: 90,
    validate: ({ value, row }) => {
      const base = validateTime({ value })
      if (base !== true) return base
      if (value && row.clockIn && TIME_RE.test(row.clockIn) && String(value) <= row.clockIn) return '退勤は出勤より後にしてください'
      return true
    },
  },
  { key: 'breakMin', title: '休憩(分)', width: 100, editor: { type: 'number', min: 0, max: 600, integer: true } },
  { key: 'kind', title: '区分', width: 110, editor: { type: 'select', options: KINDS } },
  { key: 'note', title: '備考', width: 280, editor: { type: 'text', multiline: true } },
]

export const createAttendanceRow = (): Attendance => {
  const w = window as unknown as { __createRowCalls?: number }
  w.__createRowCalls = (w.__createRowCalls ?? 0) + 1
  return {
  id: `new-${crypto.randomUUID()}`,
  date: null,
  employee: null,
  clockIn: '',
  clockOut: '',
  breakMin: 60,
  kind: '出勤',
  note: '',
  }
}

const rowKeyGetter = (row: Attendance) => row.id

type Props = Omit<SpreadsheetGridProps<Attendance>, 'columns' | 'rowKeyGetter' | 'createRow'>

// React 18 なので forwardRef で包む(ドキュメント「React で気をつけること」)
export const AttendanceGrid = forwardRef<SpreadsheetGridHandle<Attendance>, Props>(function AttendanceGrid(props, ref) {
  return (
    <SpreadsheetGrid
      {...props}
      ref={ref}
      columns={attendanceColumns}
      rowKeyGetter={rowKeyGetter}
      createRow={createAttendanceRow}
      newRow
      excelShortcuts
      imeDirectInput
    />
  )
})
