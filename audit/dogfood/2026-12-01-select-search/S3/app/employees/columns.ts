// 列定義(関数を含むので 'use client' のファイルからだけ import する)
import type { GridColumn, GridSelectEditorOption } from '@ishibashi0112/spreadsheet-grid/lite';
import type { DepartmentOption, Employee, ManagerSearchItem, Office } from '@/lib/types';
import { OFFICES, TITLES } from '@/lib/static';

// 点検用: 画面の上のチェックで API を失敗させる / 遅くする
export const apiSettings = { fail: false, delay: 350 };

type Probe = {
  loadCalls: { query: string; rowKey: string | number; at: number }[];
  aborts: number;
  fillRowCalls: { column: string; value: string; rowKey: string | number }[];
};

export function probe(): Probe {
  const w = globalThis as unknown as { __s3probe?: Probe };
  if (!w.__s3probe) w.__s3probe = { loadCalls: [], aborts: 0, fillRowCalls: [] };
  return w.__s3probe;
}

const officeOptions: GridSelectEditorOption[] = OFFICES.map((office) => ({
  value: office.id,
  label: office.name,
  description: office.code,
  data: office,
}));

const titleOptions: GridSelectEditorOption[] = TITLES.map((title) => ({ value: title, label: title }));

export function buildColumns(departments: DepartmentOption[]): GridColumn<Employee>[] {
  const departmentLabel = new Map(departments.map((d) => [d.value, d.label]));
  return [
    { key: 'id', title: 'ID', width: 90, pinned: 'left', readOnly: true },
    { key: 'name', title: 'Name', width: 140, pinned: 'left', editable: true, filterType: 'text' },
    { key: 'kana', title: 'Kana', width: 150, editable: true },
    {
      key: 'department',
      title: 'Department',
      width: 220,
      editable: true,
      editor: { type: 'select', options: departments, search: true },
      valueFormatter: ({ value }) => departmentLabel.get(String(value)) ?? String(value ?? ''),
      filterType: 'select',
      filterOptions: departments,
    },
    {
      key: 'managerId',
      title: 'Manager',
      width: 170,
      editable: true,
      editor: {
        type: 'select',
        options: [],
        loadOptions: async ({ query, rowKey, signal }) => {
          probe().loadCalls.push({ query, rowKey, at: performance.now() });
          signal.addEventListener('abort', () => {
            probe().aborts += 1;
          });
          const params = new URLSearchParams({ q: query, delay: String(apiSettings.delay) });
          if (apiSettings.fail) params.set('fail', '1');
          const response = await fetch(`/api/employees?${params}`, { signal });
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          const items: ManagerSearchItem[] = await response.json();
          return items
            .filter((item) => String(item.id) !== String(rowKey))
            .map((item) => ({
              value: item.id,
              label: item.name,
              description: `${item.id} · ${item.title}`,
              searchText: `${item.kana} ${item.romaji}`,
            }));
        },
        fillRow: (option, { rowKey }) => {
          probe().fillRowCalls.push({ column: 'managerId', value: option.value, rowKey });
          return { managerName: option.label };
        },
      },
      valueFormatter: ({ row }) => row?.managerName ?? '',
    },
    {
      key: 'title',
      title: 'Title',
      width: 180,
      editable: true,
      editor: { type: 'select', options: titleOptions, allowFreeText: true },
      filterType: 'textSet',
    },
    {
      key: 'office',
      title: 'Office',
      width: 130,
      editable: true,
      editor: {
        type: 'select',
        options: officeOptions,
        fillRow: (option, { rowKey }) => {
          probe().fillRowCalls.push({ column: 'office', value: option.value, rowKey });
          const office = option.data as Office;
          return { officeCode: office.code, timezone: office.timezone };
        },
      },
      valueFormatter: ({ value }) => OFFICES.find((o) => o.id === value)?.name ?? String(value ?? ''),
      filterType: 'select',
      filterOptions: officeOptions,
    },
    { key: 'officeCode', title: 'Office code', width: 110, editable: false },
    { key: 'timezone', title: 'Time zone', width: 150, editable: false },
    { key: 'hireDate', title: 'Hire date', width: 130, editable: true, editor: { type: 'date' }, filterType: 'dateSet' },
    { key: 'email', title: 'Email', width: 260, editable: true },
    { key: 'active', title: 'Active', width: 80, editable: true, editor: { type: 'checkbox' } },
  ];
}
