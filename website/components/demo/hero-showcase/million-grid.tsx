'use client';

// トップページの「100 万行」のタブ: タブを開いてから 1,000,000 行を作る(作った行はモジュールに残し、2 回目は作り直さない)。
import { useEffect, useState } from 'react';
import { SpreadsheetGrid, numberFormatter, type GridColumn } from '@ishibashi0112/spreadsheet-grid';
import { buildLightItems, type LightItem } from './data';
import { gridLocaleText, HERO_GRID_HEIGHT, Placeholder, type HeroGridProps } from './shared';
import { tr, trKeys } from '@/lib/demo-text';
import { pick, type Lang } from '@/lib/i18n';

const millionColumns = (lang: Lang): GridColumn<LightItem>[] => [
  // 品番は行に持たず、行の ID から作る(100 万行ぶんの文字列を作らない。7 桁にそろえて並べ替えも ID の順)。
  { key: 'code', title: tr(lang, '品番'), width: 110, pinned: 'left', editable: false, getValue: (row) => `P-${String(row.id).padStart(7, '0')}` },
  { key: 'name', title: tr(lang, '品名'), width: 200, flex: 1, minWidth: 200, filterType: 'text' },
  { key: 'category', title: tr(lang, 'カテゴリ'), width: 110, filterType: 'set' },
  { key: 'qty', title: tr(lang, '在庫数'), width: 124, align: 'right', filterType: 'number', valueFormatter: numberFormatter(), conditionalFormat: { dataBar: { min: 0, max: 2400 } } },
  { key: 'price', title: tr(lang, '単価'), width: 96, align: 'right', filterType: 'number', valueFormatter: numberFormatter() },
  { key: 'amount', title: tr(lang, '在庫金額'), width: 128, align: 'right', editable: false, getValue: (row) => row.qty * row.price, valueFormatter: numberFormatter() },
  {
    key: 'status',
    title: tr(lang, '状態'),
    width: pick(lang, 118, 140),
    pinned: 'right',
    filterType: 'set',
    conditionalFormat: { chips: trKeys(lang, { 販売中: 'good', 在庫僅少: 'warning', 入荷待ち: 'info', 販売終了: 'neutral' } as const) },
  },
];

// 作った行は言語ごとに残す(英語と日本語を行き来しても作り直さない。ふつうはどちらか 1 つ)。
const millionCache: Partial<Record<Lang, LightItem[]>> = {};

export function MillionGrid({ lang }: HeroGridProps) {
  const [rows, setRows] = useState<LightItem[] | null>(millionCache[lang] ?? null);
  const [columns] = useState(() => millionColumns(lang));
  useEffect(() => {
    if (rows) return;
    // 先に「作っています」を描いてから 100 万行を作る(作る間は画面が止まるため)。
    const timer = setTimeout(() => {
      const built = buildLightItems(1_000_000, 7, lang);
      millionCache[lang] = built;
      setRows(built);
    }, 60);
    return () => clearTimeout(timer);
  }, [rows, lang]);
  if (!rows) return <Placeholder>{lang === 'en' ? 'Building 1,000,000 rows…' : '1,000,000 行を作っています…'}</Placeholder>;
  return (
    <SpreadsheetGrid
      rows={rows}
      onRowsChange={setRows}
      columns={columns}
      rowKeyGetter={(row) => row.id}
      height={HERO_GRID_HEIGHT}
      theme="class"
      find
      localeText={gridLocaleText(lang)}
      scrollHint={{ hintColumn: 'name' }}
    />
  );
}