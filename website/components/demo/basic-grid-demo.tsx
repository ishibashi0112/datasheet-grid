'use client';

// はじめにと React のクイックスタートのデモ(果物の 4 行)。英語のページでは言葉とグリッドの文言を英語にする。
import { useMemo, useState } from 'react';
import {
  SpreadsheetGrid,
  type GridColumn,
} from '@ishibashi0112/spreadsheet-grid';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';
import '@ishibashi0112/spreadsheet-grid/style.css';
import type { Lang } from '@/lib/i18n';
import { tr } from '@/lib/demo-text';
import { useLang } from '@/lib/use-lang';

type Row = { id: number; name: string; qty: number; price: number };

const buildColumns = (lang: Lang): GridColumn<Row>[] => [
  { key: 'name', title: tr(lang, '商品名'), width: 200, editable: true, filterType: 'text' },
  {
    key: 'qty',
    title: tr(lang, '数量'),
    width: 120,
    align: 'right',
    editable: true,
    editor: { type: 'number', min: 0, step: 1 },
    filterType: 'number',
  },
  {
    key: 'price',
    title: tr(lang, '単価'),
    width: 140,
    align: 'right',
    editable: true,
    editor: { type: 'number', min: 0 },
    filterType: 'number',
  },
];

const buildRows = (lang: Lang): Row[] => [
  { id: 1, name: tr(lang, 'りんご'), qty: 3, price: 120 },
  { id: 2, name: tr(lang, 'バナナ'), qty: 5, price: 80 },
  { id: 3, name: tr(lang, 'みかん'), qty: 8, price: 60 },
  { id: 4, name: tr(lang, 'ぶどう'), qty: 2, price: 480 },
];

export function BasicGridDemo() {
  const lang = useLang();
  const columns = useMemo(() => buildColumns(lang), [lang]);
  const [rows, setRows] = useState<Row[]>(() => buildRows(lang));

  return (
    <SpreadsheetGrid
      rows={rows}
      columns={columns}
      localeText={lang === 'en' ? localeTextEn : undefined}
      onRowsChange={setRows}
      rowKeyGetter={(row) => row.id}
      height={280}
      theme="class"
    />
  );
}