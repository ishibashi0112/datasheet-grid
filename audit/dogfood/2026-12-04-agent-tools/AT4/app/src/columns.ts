import { numberFormatter, type GridColumn } from '@ishibashi0112/spreadsheet-grid'
import { INQUIRY_STATES, RANKS, REGIONS, STATUSES, type Customer, type Inquiry } from './data'

const RANK_OPTIONS = RANKS.map((r) => ({ value: r.value, label: r.label }))
const rankLabel = new Map<string, string>(RANK_OPTIONS.map((o) => [o.value, o.label]))

const toOptions = (values: readonly string[]) => values.map((value) => ({ value, label: value }))

export const customerColumns: GridColumn<Customer>[] = [
  { key: 'id', title: '顧客ID', width: 90, pinned: 'left', readOnly: true, filterType: 'text' },
  { key: 'company', title: '会社名', width: 150, editable: true, filterType: 'text' },
  { key: 'contact', title: '担当者', width: 130, editable: true, filterType: 'text' },
  {
    key: 'region',
    title: '地域',
    width: 90,
    editable: true,
    editor: { type: 'select', options: toOptions(REGIONS) },
    filterType: 'set',
  },
  {
    key: 'rank',
    title: 'ランク',
    width: 100,
    editable: true,
    // 値はコード、画面は表示名(ガイド「値と表示名が別の列」のとおり)
    editor: { type: 'select', options: RANK_OPTIONS, clipboard: 'label' },
    valueFormatter: ({ value }) => rankLabel.get(String(value)) ?? String(value ?? ''),
    filterOptions: RANK_OPTIONS,
    filterType: 'set',
  },
  {
    key: 'sales',
    title: '年間売上',
    width: 130,
    align: 'right',
    editable: true,
    editor: { type: 'number', min: 0, step: 10000 },
    validate: ({ value }) => value === null || (typeof value === 'number' && value >= 0) || '0 以上の数で入力してください',
    validationMode: 'reject',
    valueFormatter: numberFormatter({ maximumFractionDigits: 0 }),
    filterType: 'number',
  },
  {
    key: 'status',
    title: '状態',
    width: 100,
    editable: true,
    editor: { type: 'select', options: toOptions(STATUSES) },
    filterType: 'set',
  },
  { key: 'lastContact', title: '最終接触日', width: 120, editable: true, editor: { type: 'date' }, filterType: 'dateSet' },
  { key: 'creditNote', title: '与信メモ(社外秘)', width: 200, editable: true, filterType: 'text' },
  { key: 'note', title: '備考', width: 260, editable: true, filterType: 'text' },
]

export const inquiryColumns: GridColumn<Inquiry>[] = [
  { key: 'no', title: '番号', width: 80, readOnly: true },
  { key: 'customerId', title: '顧客ID', width: 90, editable: true, filterType: 'text' },
  { key: 'subject', title: '件名', width: 160, editable: true, filterType: 'text' },
  { key: 'owner', title: '担当', width: 120, editable: true, filterType: 'text' },
  {
    key: 'state',
    title: '対応',
    width: 90,
    editable: true,
    editor: { type: 'select', options: toOptions(INQUIRY_STATES) },
    filterType: 'set',
  },
]