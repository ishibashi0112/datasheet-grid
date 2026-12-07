import { numberFormatter, type GridColumn } from '@ishibashi0112/spreadsheet-grid-solid'
import { CATEGORIES, type Handover } from './data'

const toOptions = (values: readonly string[]) => values.map((value) => ({ value, label: value }))

const baseColumns: GridColumn<Handover>[] = [
  { key: 'date', title: '日付', width: 120, pinned: 'left', editor: { type: 'date' }, filterType: 'dateSet' },
  { key: 'shop', title: '店舗', width: 110, filterType: 'set' },
  { key: 'staff', title: '担当', width: 120, filterType: 'text' },
  {
    key: 'category',
    title: '区分',
    width: 100,
    editor: { type: 'select', options: toOptions(CATEGORIES) },
    filterType: 'select',
  },
  {
    key: 'count',
    title: '件数',
    width: 100,
    align: 'right',
    editor: { type: 'number', min: 0, integer: true },
    filterType: 'numberSet',
  },
  { key: 'content', title: '内容', width: 320, filterType: 'textSet' },
  { key: 'time', title: '時刻', width: 80, editable: false },
  { key: 'priority', title: '優先度', width: 90, align: 'right', editor: { type: 'number' }, filterType: 'number' },
  { key: 'confirmer', title: '確認者', width: 100, filterType: 'text', headerFilter: false },
  { key: 'temperature', title: '気温', width: 90, align: 'right', editor: { type: 'number' }, filterType: 'number' },
  { key: 'visitors', title: '来客数', width: 100, align: 'right', editor: { type: 'number' }, filterType: 'number', valueFormatter: numberFormatter() },
  { key: 'sales', title: '売上', width: 130, align: 'right', editor: { type: 'number' }, filterType: 'numberSet', valueFormatter: numberFormatter() },
  { key: 'note', title: '備考', width: 160, filterType: 'text' },
  { key: 'updatedAt', title: '更新日時', width: 150, editable: false, filterType: 'date' },
]


// ?wide=1 で時間帯別の件数の列(24 列)を足す(横に長い表)
const hourColumns: GridColumn<Handover>[] = Array.from({ length: 24 }, (_, h) => ({
  key: `h${h}`,
  title: `${h}時`,
  width: 70,
  align: 'right' as const,
  getValue: (row: Handover) => (row.id * 7 + h * 13) % 17,
  editable: false,
  filterType: 'number' as const,
}))
export const wide = new URLSearchParams(location.search).get('wide') === '1'
export const columns: GridColumn<Handover>[] = wide ? [...baseColumns.slice(0, 6), ...hourColumns, ...baseColumns.slice(6)] : baseColumns
