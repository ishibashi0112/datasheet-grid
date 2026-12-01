'use client';
// 機能の部品なし + search を書かず loadOptions / allowFreeText だけの列
import { useState } from 'react';
import { createSpreadsheetGrid, standardFeatures, type GridColumn } from '@ishibashi0112/spreadsheet-grid/lite';

const Grid = createSpreadsheetGrid({ features: standardFeatures });
type Row = { id: number; a: string; b: string };
const columns: GridColumn<Row>[] = [
  { key: 'a', title: 'A (loadOptions)', width: 160, editable: true, editor: { type: 'select', options: [], loadOptions: async () => [{ value: 'x', label: 'X' }] } },
  { key: 'b', title: 'B (allowFreeText)', width: 160, editable: true, editor: { type: 'select', options: [{ value: 'y', label: 'Y' }], allowFreeText: true } },
];
export default function Min5() {
  const [rows, setRows] = useState<Row[]>([{ id: 1, a: '', b: '' }]);
  return <Grid rows={rows} onRowsChange={setRows} columns={columns} rowKeyGetter={(r) => r.id} height={150} />;
}
