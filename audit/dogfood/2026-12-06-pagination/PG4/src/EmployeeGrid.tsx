import { forwardRef } from 'react';
import {
  SpreadsheetGrid,
  type GridColumn,
  type SpreadsheetGridHandle,
  type SpreadsheetGridProps,
} from '@ishibashi0112/spreadsheet-grid';
import { DEPARTMENTS, type Employee } from './fakeServer';

export const employeeColumns: GridColumn<Employee>[] = [
  { key: 'id', title: '社員番号', width: 100, editable: false, pinned: 'left', filterType: 'text' },
  {
    key: 'name',
    title: '氏名',
    width: 150,
    filterType: 'text',
    validate: ({ value }) => String(value ?? '').trim() !== '' || '氏名を入力してください',
  },
  {
    key: 'dept',
    title: '部署',
    width: 140,
    filterType: 'set',
    editor: { type: 'select', options: DEPARTMENTS.map((d) => ({ value: d, label: d })) },
  },
  { key: 'joinDate', title: '入社日', width: 130, filterType: 'date', editor: { type: 'date' } },
  {
    key: 'ext',
    title: '内線',
    width: 90,
    filterType: 'text',
    validate: ({ value }) => /^\d{4}$/.test(String(value ?? '')) || '内線は 4 桁の数字で入力してください',
  },
  { key: 'memo', title: 'メモ', width: 240, filterType: 'text' },
];

type Props = Omit<SpreadsheetGridProps<Employee>, 'columns' | 'rowKeyGetter'>;

// React 18 では包む側を forwardRef にする(ドキュメント「React で気をつけること」)
export const EmployeeGrid = forwardRef<SpreadsheetGridHandle<Employee>, Props>(function EmployeeGrid(props, ref) {
  return (
    <SpreadsheetGrid<Employee>
      ref={ref}
      columns={employeeColumns}
      rowKeyGetter={(row) => row.id}
      {...props}
    />
  );
});
