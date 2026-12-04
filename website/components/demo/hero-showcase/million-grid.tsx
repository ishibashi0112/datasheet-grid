'use client';

// トップページの「100 万行」のタブ: タブを開いてから 1,000,000 行を作る(作った行はモジュールに残し、2 回目は作り直さない)。
import { useEffect, useState } from 'react';
import { SpreadsheetGrid, numberFormatter, type GridColumn } from '@ishibashi0112/spreadsheet-grid';
import { buildLightItems, type LightItem } from './data';
import { HERO_GRID_HEIGHT, Placeholder } from './shared';

const millionColumns: GridColumn<LightItem>[] = [
  // 品番は行に持たず、行の ID から作る(100 万行ぶんの文字列を作らない。7 桁にそろえて並べ替えも ID の順)。
  { key: 'code', title: '品番', width: 110, pinned: 'left', editable: false, getValue: (row) => `P-${String(row.id).padStart(7, '0')}` },
  { key: 'name', title: '品名', width: 200, flex: 1, minWidth: 200, filterType: 'text' },
  { key: 'category', title: 'カテゴリ', width: 110, filterType: 'set' },
  { key: 'qty', title: '在庫数', width: 124, align: 'right', filterType: 'number', valueFormatter: numberFormatter(), conditionalFormat: { dataBar: { min: 0, max: 2400 } } },
  { key: 'price', title: '単価', width: 96, align: 'right', filterType: 'number', valueFormatter: numberFormatter() },
  { key: 'amount', title: '在庫金額', width: 128, align: 'right', editable: false, getValue: (row) => row.qty * row.price, valueFormatter: numberFormatter() },
  {
    key: 'status',
    title: '状態',
    width: 118,
    pinned: 'right',
    filterType: 'set',
    conditionalFormat: { chips: { 販売中: 'good', 在庫僅少: 'warning', 入荷待ち: 'info', 販売終了: 'neutral' } },
  },
];

let millionCache: LightItem[] | null = null;

export function MillionGrid() {
  const [rows, setRows] = useState<LightItem[] | null>(millionCache);
  useEffect(() => {
    if (rows) return;
    // 先に「作っています」を描いてから 100 万行を作る(作る間は画面が止まるため)。
    const timer = setTimeout(() => {
      millionCache = buildLightItems(1_000_000);
      setRows(millionCache);
    }, 60);
    return () => clearTimeout(timer);
  }, [rows]);
  if (!rows) return <Placeholder>1,000,000 行を作っています…</Placeholder>;
  return (
    <SpreadsheetGrid
      rows={rows}
      onRowsChange={setRows}
      columns={millionColumns}
      rowKeyGetter={(row) => row.id}
      height={HERO_GRID_HEIGHT}
      theme="class"
      find
      scrollHint={{ hintColumn: 'name' }}
    />
  );
}