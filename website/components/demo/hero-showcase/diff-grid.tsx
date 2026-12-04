'use client';

// トップページの「差分」のタブ: 11 月の在庫と比べて、12 月の表の変わったセル・増えた行・消えた行を色で出す。
import { useState } from 'react';
import { SpreadsheetGrid, numberFormatter, type GridColumn } from '@ishibashi0112/spreadsheet-grid';
import { december, NOVEMBER, WAREHOUSES, type Stock } from './data';
import { HERO_GRID_HEIGHT } from './shared';

const stockColumns: GridColumn<Stock>[] = [
  { key: 'code', title: '品番', width: 90, readOnly: true },
  { key: 'name', title: '品名', width: 200, flex: 1, minWidth: 180 },
  {
    key: 'warehouse',
    title: '倉庫',
    width: 100,
    editor: { type: 'select', options: WAREHOUSES },
    valueFormatter: ({ value }) => WAREHOUSES.find((option) => option.value === value)?.label ?? '',
  },
  { key: 'qty', title: '在庫', width: 110, align: 'right', editor: { type: 'number' }, valueFormatter: numberFormatter() },
  { key: 'price', title: '単価', width: 110, align: 'right', editor: { type: 'number' }, valueFormatter: numberFormatter() },
];

export function DiffGrid() {
  const [rows, setRows] = useState(december);
  return (
    <SpreadsheetGrid
      rows={rows}
      onRowsChange={setRows}
      columns={stockColumns}
      rowKeyGetter={(row) => row.code}
      height={HERO_GRID_HEIGHT}
      theme="class"
      trackChanges={{ baseline: NOVEMBER, showRemoved: true }}
    />
  );
}