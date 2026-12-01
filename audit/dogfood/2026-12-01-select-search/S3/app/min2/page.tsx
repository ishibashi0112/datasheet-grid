'use client';
// 最小再現 2: ガイドの loadOptions + fillRow + valueFormatter({ row }) の形で、貼り付け / Delete の後に名前が古いまま
import { useState } from 'react';
import { SpreadsheetGrid, type GridColumn } from '@ishibashi0112/spreadsheet-grid';
import '@ishibashi0112/spreadsheet-grid/style.css';

type Row = { id: number; warehouse: string | null; warehouseName: string };
const WAREHOUSES = [{ id: 'W1', name: 'Tokyo DC' }, { id: 'W2', name: 'Osaka DC' }, { id: 'W3', name: 'Fukuoka DC' }];

const columns: GridColumn<Row>[] = [
  {
    key: 'warehouse',
    title: 'Warehouse',
    width: 160,
    editable: true,
    editor: {
      type: 'select',
      options: [],
      loadOptions: async ({ query }) =>
        WAREHOUSES.filter((w) => w.name.toLowerCase().includes(query.toLowerCase())).map((w) => ({ value: w.id, label: w.name })),
      fillRow: (option) => ({ warehouseName: option.label }),
    },
    valueFormatter: ({ row }) => row?.warehouseName ?? '',
  },
  { key: 'warehouseName', title: 'warehouseName (raw)', width: 160, readOnly: true },
];

export default function Min2() {
  const [rows, setRows] = useState<Row[]>([
    { id: 1, warehouse: 'W1', warehouseName: 'Tokyo DC' },
    { id: 2, warehouse: 'W2', warehouseName: 'Osaka DC' },
    { id: 3, warehouse: 'W3', warehouseName: 'Fukuoka DC' },
  ]);
  return (
    <>
      <pre data-testid="json">{JSON.stringify(rows)}</pre>
      <SpreadsheetGrid rows={rows} onRowsChange={setRows} columns={columns} rowKeyGetter={(r) => r.id} height={300} />
    </>
  );
}
