import { numberFormatter, type GridColumn } from '@ishibashi0112/spreadsheet-grid/lite';
import { REGIONS, type Order } from './orders';

export const STATUS_OPTIONS = [
  { value: 'pending', label: 'Pending' },
  { value: 'paid', label: 'Paid' },
  { value: 'shipped', label: 'Shipped' },
  { value: 'cancelled', label: 'Cancelled' },
] as const;

const money = numberFormatter({ minimumFractionDigits: 2, maximumFractionDigits: 2, locale: 'en-US' });

export const orderColumns: GridColumn<Order>[] = [
  { key: 'orderNo', title: 'Order no.', width: 110, pinned: 'left', editable: false, filterType: 'text' },
  { key: 'customer', title: 'Customer', width: 200, filterType: 'text', editable: true },
  {
    key: 'region',
    title: 'Region',
    width: 140,
    filterType: 'set',
    filterOptions: REGIONS.map((r) => ({ value: r, label: r })),
    editable: false,
  },
  {
    key: 'amount',
    title: 'Amount',
    width: 120,
    align: 'right',
    filterType: 'number',
    editable: true,
    editor: { type: 'number', min: 0 },
    valueFormatter: (p) => (p.value == null || p.value === '' ? '' : `$${money(p)}`),
  },
  {
    key: 'orderedAt',
    title: 'Ordered at',
    width: 130,
    filterType: 'dateSet',
    editable: true,
    editor: { type: 'date' },
  },
  {
    key: 'status',
    title: 'Status',
    width: 120,
    filterType: 'select',
    editable: true,
    editor: { type: 'select', options: STATUS_OPTIONS },
    filterOptions: STATUS_OPTIONS,
    formatClipboardValue: (v) => STATUS_OPTIONS.find((o) => o.value === v)?.label ?? String(v ?? ''),
    valueFormatter: ({ value }) => STATUS_OPTIONS.find((o) => o.value === value)?.label ?? String(value ?? ''),
  },
  { key: 'note', title: 'Note', width: 200, filterType: 'text', editable: true },
];
