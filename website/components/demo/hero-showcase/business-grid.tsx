'use client';

// トップページの最初のタブ「業務アプリ」: 在庫管理の表に機能を多く入れたもの。最初に見えるので
//   ふつうに import してサーバーでも描く(ほかのタブは開いたときに読む)。
import { useEffect, useRef, useState } from 'react';
import {
  SpreadsheetGrid,
  numberFormatter,
  type GridColumn,
  type GridColumnGroup,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid';
import { getItems100k, ITEM_CATEGORIES, ITEM_STATUSES, type Item } from './data';
import { gridLocaleText, HERO_GRID_HEIGHT, percent, type HeroGridProps } from './shared';
import { tr, trKeys, trOptions } from '@/lib/demo-text';
import type { Lang } from '@/lib/i18n';

// 列幅は、表を横いっぱい(max-w-6xl の内側 = 1,104px)に置いたときに横スクロールが出ない幅。
//   在庫金額の合計は 11 桁あるので 140 より狭くすると切れる。幅を変えたら 1,104px で見直す。
const businessColumns = (lang: Lang): GridColumn<Item>[] => [
  { key: 'code', title: tr(lang, '品番'), width: 104, pinned: 'left', readOnly: true },
  { key: 'name', title: tr(lang, '品名'), width: 172, filterType: 'text' },
  { key: 'category', title: tr(lang, 'カテゴリ'), width: 100, filterType: 'set', editor: { type: 'select', options: trOptions(lang, ITEM_CATEGORIES) } },
  {
    key: 'qty',
    title: tr(lang, '在庫数'),
    width: 116,
    align: 'right',
    filterType: 'number',
    editor: { type: 'number', min: 0, integer: true },
    valueFormatter: numberFormatter(),
    aggFunc: 'sum',
    conditionalFormat: { dataBar: {} },
  },
  { key: 'price', title: tr(lang, '単価'), width: 88, align: 'right', filterType: 'number', editor: { type: 'number', min: 0 }, valueFormatter: numberFormatter() },
  {
    key: 'amount',
    title: tr(lang, '在庫金額'),
    width: 140,
    align: 'right',
    editable: false,
    getValue: (row) => row.qty * row.price,
    valueFormatter: numberFormatter(),
    aggFunc: 'sum',
  },
  {
    key: 'delta',
    title: tr(lang, '前月比'),
    width: 80,
    align: 'right',
    filterType: 'number',
    editor: { type: 'number' },
    valueFormatter: percent,
    conditionalFormat: { colorScale: { type: 'diverging', min: -30, mid: 0, max: 30 } },
  },
  { key: 'arrival', title: tr(lang, '入荷日'), width: 108, filterType: 'date', editor: { type: 'date', picker: 'calendar' } },
  {
    key: 'status',
    title: tr(lang, '状態'),
    width: 118,
    pinned: 'right',
    filterType: 'set',
    editor: { type: 'select', options: trOptions(lang, ITEM_STATUSES) },
    conditionalFormat: { chips: trKeys(lang, { 販売中: 'good', 在庫僅少: 'warning', 入荷待ち: 'info', 販売終了: 'neutral' } as const) },
  },
];
const businessGroups = (lang: Lang): GridColumnGroup[] => [
  { key: 'item', title: tr(lang, '商品'), children: ['name', 'category'] },
  { key: 'stock', title: tr(lang, '在庫'), children: ['qty', 'price', 'amount', 'delta'] },
];

export function BusinessGrid({ lang }: HeroGridProps) {
  const [rows, setRows] = useState(() => getItems100k(lang));
  const [columns, setColumns] = useState(() => businessColumns(lang));
  const [groups] = useState(() => businessGroups(lang));
  const gridRef = useRef<SpreadsheetGridHandle<Item>>(null);
  // 最初から「直したセルには未保存の印」が見えるように、2 つのセルをグリッドの上で書き換えておく
  //   (下のバーに「未保存 2 行・2 セル」)。開発時の StrictMode で effect が 2 回走っても 1 回だけ書く。
  const seeded = useRef(false);
  useEffect(() => {
    if (seeded.current) return;
    seeded.current = true;
    gridRef.current?.setCellValues([
      { rowKey: 3, columnKey: 'qty', value: 1800 },
      { rowKey: 6, columnKey: 'price', value: 1280 },
    ]);
  }, []);
  return (
    <SpreadsheetGrid
      ref={gridRef}
      rows={rows}
      onRowsChange={setRows}
      columns={columns}
      onColumnsChange={setColumns}
      rowKeyGetter={(row) => row.id}
      height={HERO_GRID_HEIGHT}
      theme="class"
      columnGroups={groups}
      localeText={gridLocaleText(lang)}
      totalRow
      fillHandle
      find
      trackChanges
      imeDirectInput
      excelShortcuts
      copyFormat="rich"
      scrollHint={{ hintColumn: 'name' }}
    />
  );
}