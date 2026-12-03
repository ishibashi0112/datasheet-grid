import type { GridColumn, GridColumnEditor } from '@ishibashi0112/spreadsheet-grid-solid'
import {
  EQUIPMENT_OPTIONS,
  GUEST_OPTIONS,
  KINDS,
  ONLINE_OPTIONS,
  PEOPLE_OPTIONS,
  ROOM_OPTIONS,
  type Booking,
} from './data'

const KIND_OPTIONS = KINDS.map((k) => ({ value: k, label: k }))

// 種別ごとの「詳細」のエディタ(定数の表を引くだけ)
const DETAIL_EDITORS: Record<Booking['kind'], GridColumnEditor<Booking> | undefined> = {
  通常: undefined, // 列の editor(text)
  来客: { type: 'select', multiple: true, options: GUEST_OPTIONS },
  定例: { type: 'checkbox' },
  弁当: { type: 'number', min: 0, max: 100, integer: true },
  オンライン: { type: 'select', options: ONLINE_OPTIONS },
  片付け: { type: 'time', step: 15 },
  仮押さえ: { type: 'datetime', timeInput: true, defaultTime: '17:00' },
  下見: { type: 'date', picker: 'calendar' },
}

const toMinutes = (hhmm: string | null) => {
  if (!hhmm || !/^\d{2}:\d{2}$/.test(hhmm)) return null
  return Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3))
}

export const columns: GridColumn<Booking>[] = [
  { key: 'no', title: '予約番号', width: 96, pinned: 'left', editable: false, filterType: 'text' },
  { key: 'title', title: '件名', width: 150, pinned: 'left', editable: true, filterType: 'text' },
  {
    key: 'date',
    title: '日付',
    width: 120,
    editable: true,
    editor: { type: 'date', picker: 'calendar' },
    filterType: 'dateSet',
  },
  {
    key: 'start',
    title: '開始',
    width: 80,
    editable: true,
    editor: { type: 'time', picker: 'list', step: 15 },
  },
  {
    key: 'end',
    title: '終了',
    width: 80,
    editable: true,
    editor: { type: 'time', picker: 'list', step: 15 },
    validate: ({ value, row }) => {
      const s = toMinutes(row.start)
      const e = toMinutes(value as string | null)
      if (s === null || e === null) return true
      return e > s || '終了は開始より後にしてください'
    },
  },
  {
    key: 'room',
    title: '会議室',
    width: 130,
    editable: true,
    editor: { type: 'select', options: ROOM_OPTIONS },
    valueFormatter: ({ value }) => ROOM_OPTIONS.find((o) => o.value === value)?.label ?? String(value ?? ''),
    filterType: 'set',
  },
  {
    key: 'attendees',
    title: '参加者',
    width: 220,
    editable: true,
    editor: { type: 'select', multiple: true, search: true, options: PEOPLE_OPTIONS },
    filterType: 'set',
  },
  {
    key: 'equipment',
    title: '設備',
    width: 200,
    editable: true,
    editor: { type: 'select', multiple: true, options: EQUIPMENT_OPTIONS },
    filterType: 'set',
  },
  {
    key: 'kind',
    title: '種別',
    width: 100,
    editable: true,
    editor: { type: 'select', options: KIND_OPTIONS },
    filterType: 'set',
  },
  {
    key: 'detail',
    title: '詳細',
    width: 170,
    editable: true,
    editor: { type: 'text' },
    editorForRow: (row) => DETAIL_EDITORS[row.kind],
  },
  {
    key: 'createdAt',
    title: '作成日時',
    width: 150,
    editable: true,
    editor: { type: 'datetime' },
  },
]
