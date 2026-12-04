import { numberFormatter, type GridColumn } from '@ishibashi0112/spreadsheet-grid/lite';
import { WAREHOUSES, type Item } from '@/lib/inventory';

const qtyFormat = numberFormatter();
const yen = (value: unknown) => (value == null || value === '' ? '' : `¥${Number(value).toLocaleString('en-US')}`);

export const rowKey = (row: Item) => row.sku;

export const columns: GridColumn<Item>[] = [
  { key: 'sku', title: 'SKU', width: 104, pinned: 'left', editable: false },
  { key: 'name', title: 'Item', width: 210 },
  { key: 'nameJa', title: 'Name (JA)', width: 160 },
  {
    key: 'warehouse',
    title: 'Warehouse',
    width: 110,
    editor: { type: 'select', options: WAREHOUSES.map((w) => ({ value: w, label: w })) },
    filterType: 'set',
  },
  { key: 'qty', title: 'Qty', width: 84, align: 'right', editor: { type: 'number', min: 0, integer: true }, valueFormatter: qtyFormat, aggFunc: 'sum' },
  {
    key: 'unitPrice',
    title: 'Unit price',
    width: 104,
    align: 'right',
    editor: { type: 'number', min: 0 },
    valueFormatter: ({ value }) => yen(value),
    aggFunc: 'avg',
  },
  {
    key: 'stockValue',
    title: 'Stock value',
    width: 124,
    align: 'right',
    editable: false,
    getValue: (row) => (row.qty ?? 0) * (row.unitPrice ?? 0),
    valueFormatter: ({ value }) => yen(value),
    aggFunc: 'sum',
  },
  { key: 'updatedAt', title: 'Updated', width: 112, editor: { type: 'date' } },
];
