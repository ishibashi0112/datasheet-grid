'use client';

import type { GridColumn } from '@ishibashi0112/spreadsheet-grid/lite';
import { DEPARTMENTS, EMPLOYMENT_TYPES, OFFICES, TITLES, type Employee } from '@/lib/types';

const yen = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'JPY', maximumFractionDigits: 0 });
const TODAY = new Date('2026-12-01T00:00:00Z');

export const columns: GridColumn<Employee>[] = [
  { key: 'id', title: 'Employee ID', width: 110, pinned: 'left', editable: false },
  {
    key: 'name',
    title: 'Name',
    width: 150,
    pinned: 'left',
    validate: ({ value }) => (String(value ?? '').trim() === '' ? 'Name is required' : true),
  },
  { key: 'nameEn', title: 'Name (EN)', width: 160 },
  {
    key: 'email',
    title: 'Email',
    width: 260,
    validate: ({ value }) => (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(value ?? '').trim()) ? true : 'Enter a valid email'),
  },
  {
    key: 'department',
    title: 'Department',
    width: 130,
    editor: { type: 'select', options: DEPARTMENTS.map((d) => ({ value: d, label: d })) },
    filterType: 'set',
  },
  { key: 'title', title: 'Title', width: 150, editor: { type: 'select', options: TITLES.map((t) => ({ value: t, label: t })) } },
  {
    key: 'employmentType',
    title: 'Type',
    width: 110,
    editor: { type: 'select', options: EMPLOYMENT_TYPES, clipboard: 'label' },
    valueFormatter: ({ value }) => EMPLOYMENT_TYPES.find((o) => o.value === value)?.label ?? String(value ?? ''),
    filterType: 'set',
  },
  { key: 'hireDate', title: 'Hire date', width: 120, editor: { type: 'date' } },
  {
    key: 'tenure',
    title: 'Tenure (yrs)',
    width: 100,
    editable: false,
    getValue: (row) => {
      const d = new Date(`${row.hireDate}T00:00:00Z`);
      if (Number.isNaN(d.getTime())) return null;
      return Math.floor((TODAY.getTime() - d.getTime()) / (365.25 * 24 * 3600 * 1000));
    },
  },
  {
    key: 'salary',
    title: 'Monthly salary',
    width: 140,
    editor: { type: 'number', min: 0, integer: true, step: 1000 },
    valueFormatter: ({ value }) => (value == null || value === '' ? '' : yen.format(Number(value))),
    align: 'right',
  },
  { key: 'remote', title: 'Remote', width: 80, editor: { type: 'checkbox' } },
  { key: 'office', title: 'Office', width: 120, editor: { type: 'select', options: OFFICES.map((o) => ({ value: o, label: o })) } },
  { key: 'phone', title: 'Phone', width: 140 },
  { key: 'notes', title: 'Notes', width: 220 },
];
