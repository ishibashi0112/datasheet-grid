import { forwardRef } from 'react';
import {
  SpreadsheetGrid,
  type GridColumn,
  type SpreadsheetGridHandle,
  type SpreadsheetGridProps,
} from '@ishibashi0112/spreadsheet-grid';
import { CATEGORIES, categoryLabel, type Term } from './data';

const STATUS_OPTIONS = [
  { value: '公開', label: '公開' },
  { value: '下書き', label: '下書き' },
  { value: '廃止', label: '廃止' },
];

export const columns: GridColumn<Term>[] = [
  { key: 'id', title: '用語ID', width: 90, readOnly: true, pinned: 'left' },
  {
    key: 'term',
    title: '用語',
    width: 170,
    filterType: 'text',
    validate: ({ value }) => (String(value ?? '').trim() !== '' ? true : '用語を入力してください'),
    validationMode: 'reject',
  },
  {
    key: 'reading',
    title: '読み',
    width: 180,
    filterType: 'text',
    // 読みはひらがなだけ(断る)
    validate: ({ value }) => (/^[ぁ-んー]*$/.test(String(value ?? '')) ? true : 'ひらがなで入力してください'),
    validationMode: 'reject',
  },
  {
    key: 'category',
    title: '分類',
    width: 130,
    editor: { type: 'select', options: CATEGORIES, clipboard: 'label' },
    valueFormatter: ({ value }) => categoryLabel.get(value as Term['category']) ?? String(value ?? ''),
    filterType: 'select',
    filterOptions: CATEGORIES,
  },
  {
    key: 'description',
    title: '説明',
    width: 380,
    editor: { type: 'text', multiline: true },
    filterType: 'text',
  },
  { key: 'english', title: '英語', width: 220, filterType: 'text' },
  {
    key: 'status',
    title: '状態',
    width: 110,
    editor: { type: 'select', options: STATUS_OPTIONS },
    conditionalFormat: { chips: { 公開: 'good', 下書き: 'warning', 廃止: 'critical' } },
    filterType: 'select',
  },
  { key: 'updatedAt', title: '更新日', width: 130, editor: { type: 'date' }, filterType: 'date' },
];

export type GlossaryGridProps = Omit<SpreadsheetGridProps<Term>, 'columns' | 'ref' | 'rowKeyGetter'>;

// React 18 では包む側を forwardRef にする(ドキュメント「React で気をつけること」)
export const GlossaryGrid = forwardRef<SpreadsheetGridHandle<Term>, GlossaryGridProps>(function GlossaryGrid(props, ref) {
  return (
    <SpreadsheetGrid<Term>
      ref={ref}
      columns={columns}
      rowKeyGetter={(row) => row.id}
      find={{ replace: true }}
      copyFormat="rich"
      copyHeaders
      imeDirectInput
      enableUndoRedo
      trackChanges
      enableColumnFilter
      {...props}
    />
  );
});
