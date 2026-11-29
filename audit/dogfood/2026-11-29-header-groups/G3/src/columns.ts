import { numberFormatter, type GridColumn, type GridColumnGroup } from '@ishibashi0112/spreadsheet-grid'
import { STATUSES, type Order } from './fakeServer'

const statusOptions = STATUSES.map((value) => ({ value, label: value }))
const yen = numberFormatter()

export const defaultColumns: GridColumn<Order>[] = [
  { key: 'code', title: '受注番号', width: 120, pinned: 'left', filterType: 'text', editable: false },
  { key: 'company', title: '会社名', width: 130, filterType: 'text', editable: false },
  { key: 'contact', title: '担当者', width: 110, filterType: 'text' },
  { key: 'phone', title: '電話', width: 130, editable: false },
  { key: 'address', title: '住所', width: 200, filterType: 'text' },
  { key: 'deliveryDate', title: '配送日', width: 110, filterType: 'date', editor: { type: 'date' } },
  {
    key: 'status',
    title: '状態',
    width: 100,
    filterType: 'set',
    filterOptions: statusOptions,
    editor: { type: 'select', options: statusOptions },
  },
  { key: 'qty', title: '数量', width: 80, align: 'right', filterType: 'number', editor: { type: 'number', min: 0, integer: true } },
  { key: 'unitPrice', title: '単価', width: 100, align: 'right', filterType: 'number', editor: { type: 'number', min: 0 }, valueFormatter: yen },
  { key: 'amount', title: '金額', width: 120, align: 'right', filterType: 'number', editable: false, valueFormatter: yen },
  { key: 'memo', title: 'メモ', width: 160, filterType: 'text' },
]

export const columnGroups: GridColumnGroup[] = [
  {
    key: 'customer',
    title: '顧客',
    children: ['company', { key: 'contactInfo', title: '連絡先', children: ['contact', 'phone'] }],
  },
  {
    key: 'shipping',
    title: '配送',
    collapsible: { keep: ['status'] },
    children: ['address', 'deliveryDate', 'status'],
  },
  {
    key: 'money',
    title: '金額',
    headerAlign: 'center',
    collapsible: { keep: ['amount'] },
    children: ['qty', 'unitPrice', 'amount'],
  },
]

// 「列の定義を差し替える」の試し用
export type ColumnVariant = 'default' | 'addColumn' | 'removeColumn' | 'renameKey'

export function columnsForVariant(variant: ColumnVariant): GridColumn<Order>[] {
  switch (variant) {
    case 'default':
      return defaultColumns
    case 'addColumn':
      // 「配送」に入らない新しい列(配送メモ)を 配送日 の後ろに足す。グループの定義は変えない。
      return [
        ...defaultColumns.slice(0, 6),
        { key: 'shipNote', title: '配送メモ', width: 140, getValue: (row) => (row.memo ? `(${row.memo})` : ''), editable: false },
        ...defaultColumns.slice(6),
      ]
    case 'removeColumn':
      // 電話の列を消す(columnGroups は phone を指したまま)
      return defaultColumns.filter((column) => column.key !== 'phone')
    case 'renameKey':
      // 単価の key を price に変える(columnGroups は unitPrice を指したまま)
      return defaultColumns.map((column) =>
        column.key === 'unitPrice' ? { ...column, key: 'price', getValue: (row: Order) => row.unitPrice, setValue: (row: Order, value: unknown) => ({ ...row, unitPrice: Number(value) }) } : column,
      )
  }
}
