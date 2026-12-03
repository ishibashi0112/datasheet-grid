// 列の定義。React 版の比較用アプリ(../react-cmp)でも import 元だけ替えて同じものを使う。
import type { GridColumn, GridColumnGroup } from '@ishibashi0112/spreadsheet-grid-solid'
import { DEPTS, STATUSES, type Lending } from './data'

const deptLabel = new Map<string, string>(DEPTS.map((d) => [d.value, d.label]))

export const columns: GridColumn<Lending>[] = [
  { key: 'lendNo', title: '貸出番号', width: 100, pinned: 'left', editable: false, filterType: 'text' },
  { key: 'item', title: '備品', width: 190, editable: true, filterType: 'text' },
  { key: 'assetNo', title: '備品番号', width: 100, editable: false, filterType: 'text' },
  { key: 'borrower', title: '貸出先', width: 120, editable: true, filterType: 'text' },
  {
    key: 'dept',
    title: '部署',
    width: 100,
    editable: true,
    editor: { type: 'select', options: DEPTS.map((d) => ({ value: d.value, label: d.label })), clipboard: 'label' },
    // 値はコード、画面は部署名(ガイド「値と表示名が別の列」のとおり)
    valueFormatter: ({ value }) => deptLabel.get(String(value)) ?? String(value ?? ''),
    filterType: 'set',
    filterOptions: DEPTS.map((d) => ({ value: d.value, label: d.label })),
  },
  {
    key: 'status',
    title: '状態',
    width: 100,
    editable: true,
    editor: { type: 'select', options: STATUSES.map((s) => ({ value: s, label: s })) },
    filterType: 'set',
    conditionalFormat: { chips: { 貸出中: 'info', 延滞: 'critical', 返却済: 'good', 予約: 'warning' } },
  },
  { key: 'lentAt', title: '貸出日', width: 120, editable: true, editor: { type: 'date' }, filterType: 'dateSet' },
  { key: 'dueAt', title: '返却予定', width: 120, editable: true, editor: { type: 'date' }, filterType: 'dateSet' },
  {
    key: 'extensions',
    title: '延長',
    width: 70,
    align: 'right',
    editable: true,
    editor: { type: 'number', min: 0, step: 1 },
    filterType: 'number',
  },
  { key: 'memo', title: 'メモ', width: 240, minWidth: 160, flex: 1, editable: true, filterType: 'text' },
]

export const columnGroups: GridColumnGroup[] = [
  { key: 'equipment', title: '備品', children: ['item', 'assetNo'] },
  { key: 'borrowerGroup', title: '貸出先', children: ['borrower', 'dept'] },
  { key: 'period', title: '期間', children: ['lentAt', 'dueAt', 'extensions'] },
]
