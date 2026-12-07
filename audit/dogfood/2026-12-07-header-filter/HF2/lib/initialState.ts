import type { GridStatePatch } from '@ishibashi0112/spreadsheet-grid/lite';

// Built on the server and passed down as plain data (no functions).
export const ordersInitialState: Omit<GridStatePatch, 'columns'> = {
  filters: {
    globalText: '',
    columnFilters: {
      // "under $100 or $5,000 and over" — the field cannot show two conditions, so it becomes a summary
      amount: {
        kind: 'number',
        raw: '<100',
        parsed: { mode: 'comparison', operator: '<', value: 100 },
        second: { join: 'or', condition: { mode: 'comparison', operator: '>=', value: 5000 } },
      },
      orderedAt: {
        kind: 'dateSet',
        condition: { mode: 'onOrAfter', value: '2026-01-01' },
        set: null,
      },
    },
  },
  sort: [{ columnKey: 'orderedAt', direction: 'desc' }],
};
