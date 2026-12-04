'use client';

// トップページの「グループ集計」のタブ: 地域 → 担当でまとめて小計を出す売上の表。
import { useState } from 'react';
import { SpreadsheetGrid, numberFormatter, type GridColumn } from '@ishibashi0112/spreadsheet-grid';
import { buildSales, type Sale } from './data';
import { HERO_GRID_HEIGHT } from './shared';

const salesColumns: GridColumn<Sale>[] = [
  { key: 'region', title: '地域', width: 100, rowGroup: true, filterType: 'set' },
  { key: 'rep', title: '担当', width: 100, rowGroup: true, filterType: 'set' },
  { key: 'product', title: '商品', width: 200, flex: 1, minWidth: 180, filterType: 'set' },
  { key: 'month', title: '月', width: 100, filterType: 'set' },
  { key: 'qty', title: '数量', width: 100, align: 'right', aggFunc: 'sum', editor: { type: 'number', min: 0, integer: true } },
  { key: 'amount', title: '金額', width: 150, align: 'right', aggFunc: 'sum', valueFormatter: numberFormatter(), editor: { type: 'number', min: 0 } },
];

export function GroupGrid() {
  const [rows, setRows] = useState(buildSales);
  const [columns, setColumns] = useState(salesColumns);
  return (
    <SpreadsheetGrid
      rows={rows}
      onRowsChange={setRows}
      columns={columns}
      onColumnsChange={setColumns}
      rowKeyGetter={(row) => row.id}
      height={HERO_GRID_HEIGHT}
      theme="class"
      totalRow
    />
  );
}