'use client';
// 最小再現 3: allowFreeText で ↓ でハイライトしてからフォーカスが外れたとき
import { useState } from 'react';
import { SpreadsheetGrid, type GridColumn } from '@ishibashi0112/spreadsheet-grid';
import '@ishibashi0112/spreadsheet-grid/style.css';

type Row = { id: number; title: string };
const TITLES = ['Senior Engineer', 'Senior Designer', 'Engineer'].map((t) => ({ value: t, label: t }));
const columns: GridColumn<Row>[] = [
  { key: 'title', title: 'Title', width: 200, editable: true, editor: { type: 'select', options: TITLES, allowFreeText: true } },
];

export default function Min3() {
  const [rows, setRows] = useState<Row[]>([{ id: 1, title: '' }, { id: 2, title: '' }]);
  return (
    <>
      <input data-testid="outside" placeholder="outside" />
      <pre data-testid="json">{JSON.stringify(rows)}</pre>
      <SpreadsheetGrid rows={rows} onRowsChange={setRows} columns={columns} rowKeyGetter={(r) => r.id} height={200} />
    </>
  );
}
