'use client';

// トップページの「差分」のタブ: 11 月の在庫と比べて、12 月の表の変わったセル・増えた行・消えた行を色で出す。
import { useState } from 'react';
import { SpreadsheetGrid, numberFormatter, type GridColumn } from '@ishibashi0112/spreadsheet-grid';
import { december, november, warehousesIn, type Stock } from './data';
import { gridLocaleText, HERO_GRID_HEIGHT, type HeroGridProps } from './shared';
import { tr } from '@/lib/demo-text';
import type { Lang } from '@/lib/i18n';

const stockColumns = (lang: Lang): GridColumn<Stock>[] => {
  const warehouses = warehousesIn(lang);
  return [
    { key: 'code', title: tr(lang, '品番'), width: 90, readOnly: true },
    { key: 'name', title: tr(lang, '品名'), width: 200, flex: 1, minWidth: 180 },
    {
      key: 'warehouse',
      title: tr(lang, '倉庫'),
      width: 100,
      editor: { type: 'select', options: warehouses },
      valueFormatter: ({ value }) => warehouses.find((option) => option.value === value)?.label ?? '',
    },
    { key: 'qty', title: tr(lang, '在庫'), width: 110, align: 'right', editor: { type: 'number' }, valueFormatter: numberFormatter() },
    { key: 'price', title: tr(lang, '単価'), width: 110, align: 'right', editor: { type: 'number' }, valueFormatter: numberFormatter() },
  ];
};

export function DiffGrid({ lang }: HeroGridProps) {
  const [rows, setRows] = useState(() => december(lang));
  const [columns] = useState(() => stockColumns(lang));
  return (
    <SpreadsheetGrid
      rows={rows}
      onRowsChange={setRows}
      columns={columns}
      rowKeyGetter={(row) => row.code}
      height={HERO_GRID_HEIGHT}
      theme="class"
      trackChanges={{ baseline: november(lang), showRemoved: true }}
      localeText={gridLocaleText(lang)}
    />
  );
}