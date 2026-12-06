'use client';

import { numberFormatter, type GridColumn } from '@ishibashi0112/spreadsheet-grid/lite';
import { WAREHOUSES, type StockItem } from '@/lib/types';

const warehouseLabel = new Map(WAREHOUSES.map((w) => [w.value as string, w.label]));

export const stockColumns: GridColumn<StockItem>[] = [
  { key: 'id', title: 'SKU', width: 120, pinned: 'left', readOnly: true },
  { key: 'name', title: 'Item', width: 240, editor: { type: 'text' } },
  {
    key: 'warehouse',
    title: 'Warehouse',
    width: 130,
    editor: { type: 'select', options: WAREHOUSES, clipboard: 'label' },
    valueFormatter: ({ value }) => warehouseLabel.get(String(value)) ?? String(value ?? ''),
    filterType: 'select',
  },
  {
    key: 'qty',
    title: 'Qty',
    width: 90,
    align: 'right',
    editor: { type: 'number', min: 0, integer: true },
    valueFormatter: numberFormatter({ locale: 'en-US' }),
    filterType: 'number',
  },
  {
    key: 'unitPrice',
    title: 'Unit price',
    width: 110,
    align: 'right',
    editor: { type: 'number', min: 0 },
    valueFormatter: ({ value }) => (value == null || value === '' ? '' : `¥${Number(value).toLocaleString('en-US')}`),
    filterType: 'number',
  },
  { key: 'updatedAt', title: 'Updated', width: 120, readOnly: true, filterType: 'date' },
];

export const stockRowKey = (row: StockItem) => row.id;
