import type { GridColumn } from '@ishibashi0112/spreadsheet-grid/lite';

export type SizeRow = { id: string; name: string; qty: number };
export const sizeRows: SizeRow[] = Array.from({ length: 50 }, (_, i) => ({ id: `r${i}`, name: `Item ${i}`, qty: i }));
export const sizeColumns: GridColumn<SizeRow>[] = [
  { key: 'id', title: 'ID', width: 80 },
  { key: 'name', title: 'Name', width: 160 },
  { key: 'qty', title: 'Qty', width: 80 },
];
