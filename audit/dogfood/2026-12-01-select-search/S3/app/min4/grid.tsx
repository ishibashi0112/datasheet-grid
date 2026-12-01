'use client';
import { useState } from 'react';
import { SpreadsheetGrid, type GridColumn } from '@ishibashi0112/spreadsheet-grid';
import '@ishibashi0112/spreadsheet-grid/style.css';
import type { ManagerSearchItem } from '@/lib/types';

type Row = { id: number; manager: string | null; managerName: string };

export function ActionGrid({ search }: { search: (q: string) => Promise<ManagerSearchItem[]> }) {
  const [rows, setRows] = useState<Row[]>(() => Array.from({ length: 5 }, (_, i) => ({ id: i + 1, manager: null, managerName: '' })));
  const [columns] = useState<GridColumn<Row>[]>(() => [
    {
      key: 'manager',
      title: 'Manager',
      width: 200,
      editable: true,
      editor: {
        type: 'select',
        options: [],
        loadOptions: async ({ query }) => {
          const t0 = performance.now();
          const items = await search(query);
          (window as unknown as { __calls: unknown[] }).__calls ??= [];
          (window as unknown as { __calls: unknown[] }).__calls.push({ query, ms: Math.round(performance.now() - t0) });
          return items.map((m) => ({ value: m.id, label: m.name, description: m.id }));
        },
        fillRow: (o) => ({ managerName: o.label }),
      },
      valueFormatter: ({ row }) => row?.managerName ?? '',
    },
  ]);
  return <SpreadsheetGrid rows={rows} onRowsChange={setRows} columns={columns} rowKeyGetter={(r) => r.id} height={250} />;
}
