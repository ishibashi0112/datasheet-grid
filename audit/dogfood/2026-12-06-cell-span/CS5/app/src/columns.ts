import type { GridColumn } from '@ishibashi0112/spreadsheet-grid-solid'
import { STORES, SLOTS, KINDS, formatDate, type Shift } from './data'

const params = new URLSearchParams(location.search)
// ?dateSpan=true で日付の列を spanRows: true にする(店舗をまたいで同じ日付を結ぶか見る)
const DATE_SPAN_TRUE = params.get('dateSpan') === 'true'

export const columns: GridColumn<Shift>[] = [
  {
    key: 'store',
    title: '店舗',
    width: 100,
    pinned: 'left',
    spanRows: true,
    editor: { type: 'select', options: STORES.map((s) => ({ value: s, label: s })) },
    filterType: 'set',
  },
  {
    key: 'date',
    title: '日付',
    width: 100,
    pinned: 'left',
    // 同じ店舗の同じ日だけ結ぶ
    spanRows: DATE_SPAN_TRUE ? true : ({ rowA, rowB }) => rowA.store === rowB.store && rowA.date === rowB.date,
    editor: { type: 'date' },
    valueFormatter: ({ value }) => formatDate(value),
    filterType: 'date',
  },
  {
    key: 'slot',
    title: '時間帯',
    width: 90,
    // 同じ店舗・同じ日の同じ時間帯を結ぶ
    spanRows: ({ rowA, rowB }) => rowA.store === rowB.store && rowA.date === rowB.date && rowA.slot === rowB.slot,
    // 休業日の行は 時間帯〜区分 を 1 つに
    colSpan: ({ row }) => (row.closed ? 3 : 1),
    editor: { type: 'select', options: SLOTS.map((s) => ({ value: s, label: s })) },
    filterType: 'set',
  },
  { key: 'staff', title: '担当', width: 130, filterType: 'text' },
  {
    key: 'kind',
    title: '区分',
    width: 80,
    editor: { type: 'select', options: KINDS.map((k) => ({ value: k, label: k })) },
    filterType: 'set',
  },
  {
    key: 'note',
    title: '備考',
    width: 180,
    // 休業日の行は右端まで(右の固定列の手前で止まるはず)
    colSpan: ({ row }) => (row.closed ? 99 : 1),
  },
  { key: 'confirmed', title: '確認', width: 60, editor: { type: 'checkbox' }, align: 'center', spanRows: params.get('confirmSpan') === '1' },
  { key: 'phone', title: '連絡先', width: 140 },
  { key: 'updatedBy', title: '更新者', width: 90, pinned: 'right', readOnly: true },
]
