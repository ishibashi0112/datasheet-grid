'use client';

// トップページの「グループ集計」のタブ: 地域 → 担当でまとめて小計を出す売上の表。
import { useState } from 'react';
import { SpreadsheetGrid, numberFormatter, type GridColumn } from '@ishibashi0112/spreadsheet-grid';
import { buildSales, type Sale } from './data';
import { gridLocaleText, HERO_GRID_HEIGHT, type HeroGridProps } from './shared';
import { tr } from '@/lib/demo-text';
import type { Lang } from '@/lib/i18n';

const salesColumns = (lang: Lang): GridColumn<Sale>[] => [
  { key: 'region', title: tr(lang, '地域'), width: 100, rowGroup: true, filterType: 'set' },
  { key: 'rep', title: tr(lang, '担当'), width: 100, rowGroup: true, filterType: 'set' },
  { key: 'product', title: tr(lang, '商品'), width: 200, flex: 1, minWidth: 180, filterType: 'set' },
  { key: 'month', title: tr(lang, '月'), width: 100, filterType: 'set' },
  { key: 'qty', title: tr(lang, '数量'), width: 100, align: 'right', aggFunc: 'sum', editor: { type: 'number', min: 0, integer: true } },
  { key: 'amount', title: tr(lang, '金額'), width: 150, align: 'right', aggFunc: 'sum', valueFormatter: numberFormatter(), editor: { type: 'number', min: 0 } },
];

export function GroupGrid({ lang }: HeroGridProps) {
  const [rows, setRows] = useState(() => buildSales(lang));
  const [columns, setColumns] = useState(() => salesColumns(lang));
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
      localeText={gridLocaleText(lang)}
    />
  );
}