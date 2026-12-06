import type { GridColumn, GridColumnGroup } from '@ishibashi0112/spreadsheet-grid';
import { CATEGORIES, TAGS, categoryLabel, type Item } from './data';

const yenFormat = new Intl.NumberFormat('ja-JP');
export const yen = ({ value }: { value: unknown }) => (typeof value === 'number' ? `¥${yenFormat.format(value)}` : '');

export const itemColumns: GridColumn<Item>[] = [
  { key: 'code', title: '品番', width: 110, pinned: 'left', readOnly: true },
  { key: 'name', title: '品名', width: 180, editable: true, filterType: 'text' },
  {
    key: 'category',
    title: '分類',
    width: 120,
    editable: true,
    editor: { type: 'select', options: CATEGORIES, search: true, clipboard: 'label' },
    valueFormatter: ({ value }) => categoryLabel(value),
    filterType: 'set',
  },
  { key: 'tags', title: 'タグ', width: 150, editable: true, filterType: 'set', editor: { type: 'select', multiple: true, options: TAGS } },
  {
    key: 'qty',
    title: '数量',
    width: 90,
    align: 'right',
    editable: true,
    editor: { type: 'number', min: 0, integer: true },
    aggFunc: 'sum',
    filterType: 'number',
    conditionalFormat: { dataBar: {} },
  },
  { key: 'price', title: '単価', width: 100, align: 'right', editable: true, editor: { type: 'number', min: 0 }, valueFormatter: yen, aggFunc: 'avg' },
  {
    key: 'amount',
    title: '金額',
    width: 120,
    align: 'right',
    readOnly: true,
    getValue: (row) => (row.qty == null || row.price == null ? null : row.qty * row.price),
    valueFormatter: yen,
    aggFunc: 'sum',
  },
  { key: 'arrival', title: '入荷日', width: 120, editable: true, editor: { type: 'date' }, filterType: 'dateSet' },
  { key: 'receivedAt', title: '受付', width: 80, editable: true, editor: { type: 'time' } },
  { key: 'active', title: '取扱', width: 64, editable: true, editor: { type: 'checkbox' } },
  { key: 'supplier', title: '仕入れ先', width: 120, editable: true, filterType: 'set' },
  {
    key: 'memo',
    title: 'メモ',
    width: 260,
    editable: true,
    validate: ({ value }) => (typeof value === 'string' && value.length > 80 ? '80 文字までにしてください' : true),
  },
];

export const itemColumnGroups: GridColumnGroup[] = [
  { key: 'basic', title: '基本', children: ['name', 'category', 'tags'] },
  { key: 'money', title: '数量と金額', collapsible: { keep: ['amount'] }, children: ['qty', 'price', 'amount'] },
  { key: 'receive', title: '入荷', children: ['arrival', 'receivedAt'] },
];
