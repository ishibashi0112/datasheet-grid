'use client';

// トップページの「サーバー連携」のタブ: 50,000 行の受注をサイトの擬似サーバー(/api/ssrm)から 100 行ずつ取る表
//   (サーバーサイド行モデル)。並べ替えとフィルターはサーバーで行い、直したセルは /api/ssrm/update へ書き戻す
//   (擬似サーバーは保存しないので、取り直すと元の値に戻る)。ガイドのデモ(ssrm-demo.tsx)を、遅延や失敗の切り替えを
//   外して短くしたもの。
import { useMemo } from 'react';
import { SpreadsheetGrid, numberFormatter, type GridColumn, type ServerSideDataSource } from '@ishibashi0112/spreadsheet-grid';
import type { OrderRow } from '@/lib/ssrm-data';
import { HERO_GRID_HEIGHT, options } from './shared';

const CATEGORY_OPTIONS = options(['家電', '食品', '衣料', '書籍', '雑貨']);
const STATUS_OPTIONS = options(['受注', '出荷準備', '出荷済', 'キャンセル']);
// 取るたびに少し待つ(サーバーから取っていることが見えるように)。
const LATENCY_MS = 300;

const columns: GridColumn<OrderRow>[] = [
  { key: 'code', title: '受注番号', width: 140, pinned: 'left', readOnly: true, filterType: 'text' },
  { key: 'customer', title: '取引先', width: 180, flex: 1, minWidth: 160, filterType: 'text' },
  // サーバーサイド行モデルではブラウザが全部の行を持たないので、set の候補は列に書いておく。
  { key: 'category', title: 'カテゴリ', width: 110, filterType: 'set', filterOptions: CATEGORY_OPTIONS, readOnly: true },
  {
    key: 'status',
    title: '状態',
    width: 124,
    filterType: 'set',
    filterOptions: STATUS_OPTIONS,
    editor: { type: 'select', options: STATUS_OPTIONS },
    conditionalFormat: { chips: { 受注: 'info', 出荷準備: 'warning', 出荷済: 'good', キャンセル: 'neutral' } },
  },
  { key: 'qty', title: '数量', width: 100, align: 'right', filterType: 'number', editor: { type: 'number', min: 0, integer: true } },
  { key: 'price', title: '単価', width: 120, align: 'right', filterType: 'number', valueFormatter: numberFormatter(), editor: { type: 'number', min: 0 } },
  { key: 'orderedAt', title: '受注日', width: 120, filterType: 'date', readOnly: true },
];

export function ServerGrid() {
  const dataSource = useMemo<ServerSideDataSource<OrderRow>>(
    () => ({
      getRows: async ({ startIndex, endIndex, query, signal }) => {
        const res = await fetch('/api/ssrm', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ startIndex, endIndex, query, latencyMs: LATENCY_MS }),
          signal,
        });
        if (!res.ok) throw new Error(`取得に失敗しました(HTTP ${res.status})`);
        return res.json();
      },
      updateRows: async ({ updates }) => {
        const res = await fetch('/api/ssrm/update', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ updates, latencyMs: LATENCY_MS }),
        });
        if (!res.ok) throw new Error(`保存に失敗しました(HTTP ${res.status})`);
      },
      initialRowCount: 50_000,
      blockSize: 100,
    }),
    [],
  );
  return (
    <SpreadsheetGrid
      dataSource={dataSource}
      columns={columns}
      rowKeyGetter={(row) => row.id}
      height={HERO_GRID_HEIGHT}
      theme="class"
      serverSideRefetch="keep"
    />
  );
}