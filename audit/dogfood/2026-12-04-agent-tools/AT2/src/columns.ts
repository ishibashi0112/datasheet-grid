import { numberFormatter, type GridColumn } from '@ishibashi0112/spreadsheet-grid/lite'
import { REPS, STATUSES, type Order } from './fakeServer'

const repLabel = new Map(REPS.map((o) => [o.value, o.label]))
const statusLabel = new Map<string, string>(STATUSES.map((o) => [o.value, o.label]))

export const initialColumns: GridColumn<Order>[] = [
  { key: 'orderNo', title: 'Order No.', width: 120, pinned: 'left', readOnly: true, filterType: 'text' },
  { key: 'customer', title: 'Customer', width: 180, filterType: 'text' },
  {
    key: 'rep',
    title: 'Rep',
    width: 130,
    editor: { type: 'select', options: REPS },
    valueFormatter: ({ value }) => repLabel.get(String(value)) ?? String(value ?? ''),
    filterType: 'set',
    filterOptions: REPS,
  },
  {
    key: 'amount',
    title: 'Amount',
    width: 130,
    align: 'right',
    editor: { type: 'number', min: 0, step: 1 },
    valueFormatter: numberFormatter(),
    filterType: 'number',
    validate: ({ value }) =>
      typeof value === 'number' && value > 10_000_000 ? 'Amount must be 10,000,000 or less' : true,
    validationMode: 'reject',
  },
  {
    key: 'status',
    title: 'Status',
    width: 120,
    editor: { type: 'select', options: STATUSES },
    valueFormatter: ({ value }) => statusLabel.get(String(value)) ?? String(value ?? ''),
    filterType: 'set',
    filterOptions: STATUSES,
  },
  { key: 'memo', title: 'Memo', width: 240, flex: 1, filterType: 'text' },
]
