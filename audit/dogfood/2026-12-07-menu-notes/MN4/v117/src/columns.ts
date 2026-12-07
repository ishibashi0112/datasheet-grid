import { numberFormatter, type GridColumn } from '@ishibashi0112/spreadsheet-grid'
import { OWNERS, RANKS, REGIONS, type Customer } from './fakeServer'

const toOptions = (values: readonly string[]) => values.map((value) => ({ value, label: value }))

export const columns: GridColumn<Customer>[] = [
  { key: 'code', title: '顧客番号', width: 120, pinned: 'left', filterType: 'text', readOnly: true },
  { key: 'name', title: '顧客名', width: 160, editable: true, filterType: 'text' },
  { key: 'kana', title: 'フリガナ', width: 170, editable: true, filterType: 'text' },
  {
    key: 'region',
    title: '地域',
    width: 90,
    editable: true,
    editor: { type: 'select', options: toOptions(REGIONS) },
    filterType: 'set',
    filterOptions: toOptions(REGIONS),
  },
  {
    key: 'rank',
    title: 'ランク',
    width: 80,
    editable: true,
    editor: { type: 'select', options: toOptions(RANKS) },
    filterType: 'set',
    filterOptions: toOptions(RANKS),
  },
  {
    key: 'owner',
    title: '担当者',
    width: 110,
    editable: true,
    editor: { type: 'select', options: toOptions(OWNERS) },
    filterType: 'set',
    filterOptions: toOptions(OWNERS),
  },
  {
    key: 'creditLimit',
    title: '与信限度額',
    width: 120,
    align: 'right',
    editable: true,
    editor: { type: 'number', min: 0, step: 10000 },
    valueFormatter: numberFormatter(),
    filterType: 'number',
    // 列の定義から決めるメモ(画面で書くメモと並べて出る)
    cellNote: ({ value }) => (value === 0 ? '与信停止中(限度額 0 円)' : undefined),
  },
  { key: 'lastOrderAt', title: '最終取引日', width: 120, editable: true, editor: { type: 'date' }, filterType: 'date' },
  { key: 'email', title: 'メール', width: 210, editable: true, filterType: 'text' },
  { key: 'phone', title: '電話', width: 130, editable: true, filterType: 'text' },
  { key: 'memo', title: '備考', width: 200, editable: true, filterType: 'text' },
]
