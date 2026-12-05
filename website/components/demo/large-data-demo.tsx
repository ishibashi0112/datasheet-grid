'use client';

// 大量データ(100,000 行)+ 3 ペイン固定列のデモ。仮想化により可視域ぶんだけ DOM 化される。
import { useMemo, useRef, useState } from 'react';
import {
  SpreadsheetGrid,
  numberFormatter,
  type GridColumn,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';
import '@ishibashi0112/spreadsheet-grid/style.css';
import { trDeep } from '@/lib/demo-text';
import { useT } from '@/lib/use-lang';
import type { Lang } from '@/lib/i18n';

type Row = {
  id: number;
  code: string;
  name: string;
  category: string;
  qty: number;
  price: number;
  status: string;
};

const ROW_COUNT = 100_000;
const CATEGORIES = ['電子部品', '機械部品', '化成品', '梱包材', '工具'];
const STATUSES = ['有効', '停止', '廃番'];

const columns: GridColumn<Row>[] = [
  { key: 'id', title: 'ID', width: 90, align: 'right', pinned: 'left' },
  { key: 'code', title: '品目コード', width: 140, filterType: 'text' },
  { key: 'name', title: '品目名', width: 220, filterType: 'text' },
  { key: 'category', title: 'カテゴリ', width: 130, filterType: 'set' },
  {
    key: 'qty',
    title: '在庫数',
    width: 120,
    align: 'right',
    filterType: 'number',
    valueFormatter: numberFormatter(),
  },
  {
    key: 'price',
    title: '単価',
    width: 120,
    align: 'right',
    filterType: 'number',
    valueFormatter: numberFormatter(),
  },
  {
    key: 'amount',
    title: '在庫金額',
    width: 150,
    align: 'right',
    getValue: (row) => row.qty * row.price,
    valueFormatter: numberFormatter(),
  },
  { key: 'status', title: '状態', width: 100, filterType: 'set', pinned: 'right' },
];

// 追加(英語版): このデモの言葉の英語。英語のページでは行と列定義を trDeep で英語にする。
const EN_WORDS: Record<string, string> = {
  '電子部品': 'Electronics',
  '機械部品': 'Mechanical parts',
  '化成品': 'Chemicals',
  '梱包材': 'Packaging',
  '工具': 'Tools',
  '有効': 'Active',
  '停止': 'Paused',
  '廃番': 'Discontinued',
  '品目コード': 'Item code',
  '品目名': 'Item',
  'カテゴリ': 'Category',
  '在庫数': 'Stock',
  '単価': 'Unit price',
  '在庫金額': 'Stock value',
  '状態': 'Status',
};

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildRows(lang: Lang): Row[] {
  const w = (text: string | undefined) => trDeep(lang, text ?? '', EN_WORDS);
  const rand = mulberry32(7);
  const rows: Row[] = new Array(ROW_COUNT);
  for (let i = 0; i < ROW_COUNT; i++) {
    const category = w(CATEGORIES[Math.floor(rand() * CATEGORIES.length)]);
    rows[i] = {
      id: i + 1,
      code: `P-${String(100000 + i)}`,
      name: lang === 'en' ? `${category} sample item ${i + 1}` : `${category} サンプル品目 ${i + 1}`,
      category,
      qty: Math.floor(rand() * 10_000),
      price: (1 + Math.floor(rand() * 500)) * 10,
      status: w(STATUSES[Math.floor(rand() * STATUSES.length)]),
    };
  }
  return rows;
}

export function LargeDataDemo() {
  const { lang, t } = useT();
  const initialRows = useMemo(() => buildRows(lang), [lang]);
  const [rows, setRows] = useState<Row[]>(initialRows);
  const gridRef = useRef<SpreadsheetGridHandle<Row>>(null);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-fd-muted-foreground">
          {ROW_COUNT.toLocaleString()} {t('行(クライアント生成)', 'rows (generated in the browser)')}
        </span>
        <button
          type="button"
          className="rounded-md border px-2 py-1 hover:bg-fd-accent"
          onClick={() => gridRef.current?.scrollToTop()}
        >
          {t('先頭へ', 'To the top')}
        </button>
        <button
          type="button"
          className="rounded-md border px-2 py-1 hover:bg-fd-accent"
          onClick={() => gridRef.current?.scrollToRow(49_999, { align: 'center' })}
        >
          {t('50,000 行目へ', 'To row 50,000')}
        </button>
        <button
          type="button"
          className="rounded-md border px-2 py-1 hover:bg-fd-accent"
          onClick={() => gridRef.current?.scrollToBottom()}
        >
          {t('末尾へ', 'To the bottom')}
        </button>
      </div>
      <SpreadsheetGrid
        rows={rows}
        columns={trDeep(lang, columns, EN_WORDS)}
        localeText={lang === 'en' ? localeTextEn : undefined}
        onRowsChange={setRows}
        rowKeyGetter={(row) => row.id}
        height={380}
        theme="class"
        ref={gridRef}
      />
    </div>
  );
}