'use client';

import type { GridColumn, GridSelectEditorOption } from '@ishibashi0112/spreadsheet-grid/lite';
import type { Expense, Person } from '@/lib/types';

export const CATEGORY_OPTIONS: GridSelectEditorOption[] = [
  { value: 'travel', label: 'Travel' },
  { value: 'meals', label: 'Meals' },
  { value: 'lodging', label: 'Lodging' },
  { value: 'supplies', label: 'Supplies' },
  { value: 'software', label: 'Software' },
  { value: 'other', label: 'Other' },
];

export const TAG_OPTIONS: GridSelectEditorOption[] = [
  { value: 'client', label: 'Client' },
  { value: 'internal', label: 'Internal' },
  { value: 'billable', label: 'Billable' },
  { value: 'urgent', label: 'Urgent' },
  { value: 'conference', label: 'Conference' },
  { value: 'reimbursed', label: 'Reimbursed' },
];

const categoryLabel = new Map(CATEGORY_OPTIONS.map((o) => [o.value, o.label]));
const yen = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'JPY' });

export function buildColumns(people: readonly Person[], pinExtra: boolean | string = false): GridColumn<Expense>[] {
  const cols: GridColumn<Expense>[] = [
    {
      key: 'date',
      title: 'Date',
      width: 120,
      pinned: 'left',
      editable: true,
      filterType: 'dateSet',
      editor: { type: 'date', picker: 'calendar' },
    },
    { key: 'time', title: 'Time', width: 80, editable: true, filterType: 'auto', editor: { type: 'time', picker: 'list', step: 15 } },
    {
      key: 'category',
      title: 'Category',
      width: 120,
      editable: true,
      filterType: 'set',
      editor: { type: 'select', options: CATEGORY_OPTIONS, clipboard: 'label' },
      valueFormatter: ({ value }) => categoryLabel.get(value as string) ?? String(value ?? ''),
    },
    {
      key: 'tags',
      title: 'Tags',
      width: 200,
      editable: true,
      filterType: 'set',
      editor: { type: 'select', multiple: true, options: TAG_OPTIONS },
    },
    {
      key: 'attendees',
      title: 'Attendees',
      width: 220,
      editable: true,
      filterType: 'set',
      editor: { type: 'select', multiple: true, search: true, options: people as GridSelectEditorOption[] },
    },
    {
      key: 'amount',
      title: 'Amount',
      width: 110,
      align: 'right',
      editable: true,
      editor: { type: 'number', min: 0, integer: true },
      valueFormatter: ({ value }) => (typeof value === 'number' ? yen.format(value) : String(value ?? '')),
    },
    { key: 'memo', title: 'Memo', width: 220, editable: true },
    {
      key: 'approvedAt',
      title: 'Approved at',
      width: 160,
      editable: true,
      filterType: 'auto',
      editor: { type: 'datetime', timeInput: true, defaultTime: '09:00' },
    },
  ];
  if (!pinExtra) return cols;
  if (typeof pinExtra === 'string') {
    // 'tags:left,memo:right' の形
    const spec = new Map(pinExtra.split(',').map((s) => s.split(':') as [string, 'left' | 'right']));
    return cols.map((c) => (spec.has(c.key) ? { ...c, pinned: spec.get(c.key) } : c));
  }
  // 右に承認日時、左にタグも固定する版(SSR で描かれる列を増やす)
  return cols.map((c) => (c.key === 'approvedAt' ? { ...c, pinned: 'right' } : c.key === 'tags' ? { ...c, pinned: 'left' } : c));
}
