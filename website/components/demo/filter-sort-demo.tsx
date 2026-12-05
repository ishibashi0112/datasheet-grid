'use client';

// ソート / フィルターのデモ: 列ごとのフィルター種別(text / number / date / select / set)と
// グローバルフィルター、フィルター管理パネルを体験できる。
import { useMemo, useState } from 'react';
import {
  SpreadsheetGrid,
  numberFormatter,
  type GridColumn,
} from '@ishibashi0112/spreadsheet-grid';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';
import '@ishibashi0112/spreadsheet-grid/style.css';
import { trDeep } from '@/lib/demo-text';
import { useT } from '@/lib/use-lang';
import type { Lang } from '@/lib/i18n';

type Row = {
  id: number;
  name: string;
  category: string;
  status: string;
  qty: number;
  price: number;
  registered: string;
};

const columns: GridColumn<Row>[] = [
  // 変更(filter-ext C): 商品名は textSet(テキスト条件 AND 選択の複合)のデモです。
  { key: 'name', title: '商品名', width: 180, filterType: 'textSet' },
  {
    key: 'category',
    title: 'カテゴリ',
    width: 130,
    filterType: 'select',
  },
  {
    key: 'status',
    title: 'ステータス',
    width: 130,
    filterType: 'set',
  },
  {
    key: 'qty',
    title: '数量',
    width: 110,
    align: 'right',
    // 変更(filter-ext B): 条件 AND 選択の複合フィルター(numberSet)のデモです
    //   (単価は従来の number のままにし、両 UI を確認できます)。
    filterType: 'numberSet',
  },
  {
    key: 'price',
    title: '単価',
    width: 130,
    align: 'right',
    // 変更(filter-ext E): 単価は filterType: 'auto' のデモです(値が全て数値のため
    //   popover を開くと numberSet として解決されます)。
    filterType: 'auto',
    valueFormatter: numberFormatter(),
  },
  // 変更(filter-ext D): 登録日は dateSet(日付条件 + 年月日ツリー + 相対プリセット)のデモです。
  { key: 'registered', title: '登録日', width: 140, filterType: 'dateSet' },
];

const CATEGORIES = ['食品', '飲料', '日用品', '文具'];
const STATUSES = ['在庫あり', '残りわずか', '欠品', '取り寄せ'];
const NAMES = [
  'りんご', 'バナナ', 'みかん', '緑茶', 'コーヒー', '炭酸水',
  '洗剤', 'スポンジ', 'タオル', 'ノート', 'ボールペン', '付箋',
];

// 追加(英語版): このデモの言葉の英語。英語のページでは行と列定義を trDeep で英語にする。
const EN_WORDS: Record<string, string> = {
  '商品名': 'Product',
  'カテゴリ': 'Category',
  'ステータス': 'Status',
  '数量': 'Qty',
  '単価': 'Unit price',
  '登録日': 'Registered',
  '食品': 'Food',
  '飲料': 'Drinks',
  '日用品': 'Household',
  '文具': 'Stationery',
  '在庫あり': 'In stock',
  '残りわずか': 'Low',
  '欠品': 'Out of stock',
  '取り寄せ': 'Backorder',
  'りんご': 'Apple',
  'バナナ': 'Banana',
  'みかん': 'Orange',
  '緑茶': 'Green tea',
  'コーヒー': 'Coffee',
  '炭酸水': 'Sparkling water',
  '洗剤': 'Detergent',
  'スポンジ': 'Sponge',
  'タオル': 'Towel',
  'ノート': 'Notebook',
  'ボールペン': 'Ballpoint pen',
  '付箋': 'Sticky notes',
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
  const rand = mulberry32(42);
  return Array.from({ length: 40 }, (_, i) => {
    const name = NAMES[i % NAMES.length];
    const day = 1 + Math.floor(rand() * 28);
    return {
      id: i + 1,
      name: `${w(name)} ${Math.floor(i / NAMES.length) + 1}`,
      category: w(CATEGORIES[Math.floor(rand() * CATEGORIES.length)]),
      status: w(STATUSES[Math.floor(rand() * STATUSES.length)]),
      qty: Math.floor(rand() * 500),
      price: (1 + Math.floor(rand() * 50)) * 10,
      registered: `2026-0${1 + Math.floor(rand() * 6)}-${String(day).padStart(2, '0')}`,
    };
  });
}

export function FilterSortDemo() {
  const { lang } = useT();
  const initialRows = useMemo(() => buildRows(lang), [lang]);
  const [rows, setRows] = useState<Row[]>(initialRows);

  return (
    <SpreadsheetGrid
      rows={rows}
      columns={trDeep(lang, columns, EN_WORDS)}
      localeText={lang === 'en' ? localeTextEn : undefined}
      onRowsChange={setRows}
      rowKeyGetter={(row) => row.id}
      height={320}
      theme="class"
      showFilterChipBar
    />
  );
}