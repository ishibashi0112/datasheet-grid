'use client';

// トップページの「標準」のタブ: rows / columns / onRowsChange / rowKeyGetter だけの表(これだけで動くことを見せる。
//   props を増やさない)。
import { useState } from 'react';
import { SpreadsheetGrid, numberFormatter, type GridColumn } from '@ishibashi0112/spreadsheet-grid';
import { getItems100k, type Item } from './data';
import { gridLocaleText, HERO_GRID_HEIGHT, type HeroGridProps } from './shared';
import { tr } from '@/lib/demo-text';
import { pick, type Lang } from '@/lib/i18n';

const plainColumns = (lang: Lang): GridColumn<Item>[] => [
  { key: 'id', title: 'ID', width: 80, align: 'right', pinned: 'left' },
  { key: 'name', title: tr(lang, '品目名'), width: 200, flex: 1, minWidth: 200, filterType: 'text' },
  { key: 'category', title: tr(lang, 'カテゴリ'), width: 110, filterType: 'set' },
  { key: 'qty', title: tr(lang, '在庫数'), width: 110, align: 'right', filterType: 'number', editor: { type: 'number', min: 0 }, valueFormatter: numberFormatter() },
  { key: 'price', title: tr(lang, '単価'), width: 110, align: 'right', filterType: 'number', editor: { type: 'number', min: 0 }, valueFormatter: numberFormatter() },
  { key: 'status', title: tr(lang, '状態'), width: pick(lang, 100, 116), filterType: 'set', pinned: 'right' },
];

export function PlainGrid({ lang }: HeroGridProps) {
  const [rows, setRows] = useState(() => getItems100k(lang));
  const [columns] = useState(() => plainColumns(lang));
  return (
    <SpreadsheetGrid
      rows={rows}
      onRowsChange={setRows}
      columns={columns}
      rowKeyGetter={(row) => row.id}
      height={HERO_GRID_HEIGHT}
      theme="class"
      localeText={gridLocaleText(lang)}
    />
  );
}