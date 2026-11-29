import { numberFormatter, type GridColumn } from '@ishibashi0112/spreadsheet-grid/lite';
type Row = { id: number; a: string; n: number };
export const columns: GridColumn<Row>[] = [
  { key: 'id', title: 'ID', width: 80, pinned: 'left' },
  { key: 'a', title: 'A', width: 150 },
  { key: 'n', title: 'N', width: 120, valueFormatter: numberFormatter({ maximumFractionDigits: 1 }) },
];
