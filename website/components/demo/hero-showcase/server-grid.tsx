'use client';

// トップページの「サーバー連携」のタブ: 50,000 行の受注をサイトの擬似サーバー(/api/ssrm)から 100 行ずつ取る表
//   (サーバーサイド行モデル)。並べ替えとフィルターはサーバーで行い、直したセルは /api/ssrm/update へ書き戻す
//   (擬似サーバーは保存しないので、取り直すと元の値に戻る)。ガイドのデモ(ssrm-demo.tsx)を、遅延や失敗の切り替えを
//   外して短くしたもの。
import { useMemo, useState } from 'react';
import { SpreadsheetGrid, numberFormatter, type GridColumn, type ServerSideDataSource } from '@ishibashi0112/spreadsheet-grid';
import type { OrderRow } from '@/lib/ssrm-data';
import { gridLocaleText, HERO_GRID_HEIGHT, type HeroGridProps } from './shared';
import { tr, trKeys, trOptions } from '@/lib/demo-text';
import type { Lang } from '@/lib/i18n';

// 取るたびに少し待つ(サーバーから取っていることが見えるように)。
const LATENCY_MS = 300;

const serverColumns = (lang: Lang): GridColumn<OrderRow>[] => {
  const categoryOptions = trOptions(lang, ['家電', '食品', '衣料', '書籍', '雑貨']);
  const statusOptions = trOptions(lang, ['受注', '出荷準備', '出荷済', 'キャンセル']);
  return [
    { key: 'code', title: tr(lang, '受注番号'), width: 140, pinned: 'left', readOnly: true, filterType: 'text' },
    { key: 'customer', title: tr(lang, '取引先'), width: 180, flex: 1, minWidth: 160, filterType: 'text' },
    // サーバーサイド行モデルではブラウザが全部の行を持たないので、set の候補は列に書いておく。
    { key: 'category', title: tr(lang, 'カテゴリ'), width: 110, filterType: 'set', filterOptions: categoryOptions, readOnly: true },
    {
      key: 'status',
      title: tr(lang, '状態'),
      width: 124,
      filterType: 'set',
      filterOptions: statusOptions,
      editor: { type: 'select', options: statusOptions },
      conditionalFormat: { chips: trKeys(lang, { 受注: 'info', 出荷準備: 'warning', 出荷済: 'good', キャンセル: 'neutral' } as const) },
    },
    { key: 'qty', title: tr(lang, '数量'), width: 100, align: 'right', filterType: 'number', editor: { type: 'number', min: 0, integer: true } },
    { key: 'price', title: tr(lang, '単価'), width: 120, align: 'right', filterType: 'number', valueFormatter: numberFormatter(), editor: { type: 'number', min: 0 } },
    { key: 'orderedAt', title: tr(lang, '受注日'), width: 120, filterType: 'date', readOnly: true },
  ];
};

export function ServerGrid({ lang }: HeroGridProps) {
  const [columns] = useState(() => serverColumns(lang));
  const dataSource = useMemo<ServerSideDataSource<OrderRow>>(
    () => ({
      getRows: async ({ startIndex, endIndex, query, signal }) => {
        const res = await fetch('/api/ssrm', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ startIndex, endIndex, query, latencyMs: LATENCY_MS, lang }),
          signal,
        });
        if (!res.ok) throw new Error(lang === 'en' ? `Could not load rows (HTTP ${res.status})` : `取得に失敗しました(HTTP ${res.status})`);
        return res.json();
      },
      updateRows: async ({ updates }) => {
        const res = await fetch('/api/ssrm/update', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ updates, latencyMs: LATENCY_MS, lang }),
        });
        if (!res.ok) throw new Error(lang === 'en' ? `Could not save (HTTP ${res.status})` : `保存に失敗しました(HTTP ${res.status})`);
      },
      initialRowCount: 50_000,
      blockSize: 100,
    }),
    [lang],
  );
  return (
    <SpreadsheetGrid
      dataSource={dataSource}
      columns={columns}
      rowKeyGetter={(row) => row.id}
      height={HERO_GRID_HEIGHT}
      theme="class"
      serverSideRefetch="keep"
      localeText={gridLocaleText(lang)}
    />
  );
}