'use client';

// トップページの「帳票」のタブ: 工程ごとの見出しの行(ラベル行)を混ぜた見積の表。下へスクロールしても今の見出しが上に留まる。
import { useState } from 'react';
import { SpreadsheetGrid, numberFormatter, type GridColumn } from '@ishibashi0112/spreadsheet-grid';
import { buildLines, type Line } from './data';
import { gridLocaleText, HERO_GRID_HEIGHT, type HeroGridProps } from './shared';
import { tr, trKeys, trOptions } from '@/lib/demo-text';
import { pick, type Lang } from '@/lib/i18n';

const lineColumns = (lang: Lang): GridColumn<Line>[] => [
  { key: 'code', title: tr(lang, '品番'), width: 120, pinned: 'left' },
  { key: 'name', title: tr(lang, '品名'), width: 170 },
  { key: 'spec', title: tr(lang, '仕様'), width: 220, flex: 1, minWidth: 200 },
  { key: 'qty', title: tr(lang, '数量'), width: 80, align: 'right', editor: { type: 'number', min: 0 }, aggFunc: 'sum' },
  { key: 'unitPrice', title: tr(lang, '単価'), width: 110, align: 'right', editor: { type: 'number', min: 0 }, valueFormatter: numberFormatter() },
  { key: 'amount', title: tr(lang, '金額'), width: 130, align: 'right', editable: false, getValue: (row) => row.qty * row.unitPrice, valueFormatter: numberFormatter(), aggFunc: 'sum' },
  {
    key: 'status',
    title: tr(lang, '手配'),
    width: pick(lang, 104, 136),
    filterType: 'set',
    editor: { type: 'select', options: trOptions(lang, ['手配済', '確認中', '未手配']) },
    conditionalFormat: { chips: trKeys(lang, { 手配済: 'good', 確認中: 'warning', 未手配: 'neutral' } as const) },
  },
];

export function LedgerGrid({ lang }: HeroGridProps) {
  const [rows, setRows] = useState(() => buildLines(lang));
  const [columns] = useState(() => lineColumns(lang));
  return (
    <SpreadsheetGrid
      rows={rows}
      onRowsChange={setRows}
      columns={columns}
      rowKeyGetter={(row) => row.id}
      height={HERO_GRID_HEIGHT}
      theme="class"
      totalRow
      localeText={gridLocaleText(lang)}
      labelRow={{
        isLabelRow: (row) => row.kind === 'label',
        getLabel: (row) => row.name,
        height: 34,
        sticky: true,
        render: ({ label, sectionRowCount }) => (
          <>
            <span className="rounded bg-blue-600 px-1.5 text-[11px] font-semibold leading-[18px] text-white dark:bg-blue-400 dark:text-[#0b1e3a]">
              {tr(lang, '工程')}
            </span>
            <span className="truncate">{label}</span>
            <span className="text-xs font-normal text-fd-muted-foreground">
              {lang === 'en' ? `${sectionRowCount} ${sectionRowCount === 1 ? 'item' : 'items'}` : `${sectionRowCount} 件`}
            </span>
          </>
        ),
      }}
    />
  );
}