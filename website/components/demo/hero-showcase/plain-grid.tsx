'use client';

// トップページの「標準」のタブ: rows / columns / onRowsChange / rowKeyGetter だけの表(これだけで動くことを見せる。
//   props を増やさない)。
import { useState } from 'react';
import { SpreadsheetGrid, numberFormatter, type GridColumn } from '@ishibashi0112/spreadsheet-grid';
import { getItems100k, type Item } from './data';
import { HERO_GRID_HEIGHT } from './shared';

const plainColumns: GridColumn<Item>[] = [
  { key: 'id', title: 'ID', width: 80, align: 'right', pinned: 'left' },
  { key: 'name', title: '品目名', width: 200, flex: 1, minWidth: 200, filterType: 'text' },
  { key: 'category', title: 'カテゴリ', width: 110, filterType: 'set' },
  { key: 'qty', title: '在庫数', width: 110, align: 'right', filterType: 'number', editor: { type: 'number', min: 0 }, valueFormatter: numberFormatter() },
  { key: 'price', title: '単価', width: 110, align: 'right', filterType: 'number', editor: { type: 'number', min: 0 }, valueFormatter: numberFormatter() },
  { key: 'status', title: '状態', width: 100, filterType: 'set', pinned: 'right' },
];

export function PlainGrid() {
  const [rows, setRows] = useState(getItems100k);
  return <SpreadsheetGrid rows={rows} onRowsChange={setRows} columns={plainColumns} rowKeyGetter={(row) => row.id} height={HERO_GRID_HEIGHT} theme="class" />;
}