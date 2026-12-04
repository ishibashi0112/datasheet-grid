import type { GridColumn } from '@ishibashi0112/spreadsheet-grid-solid'
import { MEMBERS, PROGRESS, type Task } from './data'

const strictDates = typeof location !== 'undefined' && new URLSearchParams(location.search).has('strict')
const progressLabel = new Map(PROGRESS.map((o) => [o.value, o.label]))

// グリッドと AI の道具で同じ列定義を使う
export const columns: GridColumn<Task>[] = [
  { key: 'name', title: '作業名', width: 300, editable: true, filterType: 'text' },
  {
    key: 'assignees',
    title: '担当',
    width: 230,
    editable: true,
    filterType: 'set',
    editor: { type: 'select', multiple: true, options: MEMBERS },
  },
  // ?strict のときは読めない日付を書かない(AI の書き込みの対策を試す)
  strictDates
    ? { key: 'startDate', title: '開始日', width: 120, editable: true, editor: { type: 'date', strict: true }, validationMode: 'reject', filterType: 'dateSet' }
    : { key: 'startDate', title: '開始日', width: 120, editable: true, editor: { type: 'date' }, filterType: 'dateSet' },
  {
    key: 'hours',
    title: '工数',
    width: 90,
    align: 'right',
    editable: true,
    editor: { type: 'number', min: 0 },
    validate: ({ value }) => value === null || (typeof value === 'number' && value >= 0) || '0 以上で入力してください',
    validationMode: 'reject',
    aggFunc: 'sum',
    filterType: 'number',
  },
  {
    key: 'progress',
    title: '進み',
    width: 110,
    editable: true,
    editor: { type: 'select', options: PROGRESS, clipboard: 'label' },
    valueFormatter: ({ value }) => progressLabel.get(String(value)) ?? String(value ?? ''),
    filterType: 'set',
  },
  { key: 'secretMemo', title: '社外秘メモ', width: 280, editable: true, filterType: 'text' },
]