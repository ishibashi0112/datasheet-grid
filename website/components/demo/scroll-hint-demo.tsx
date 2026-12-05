'use client';

// スクロール位置インジケーター(scrollHint)のデモ。100,000 行で「今どの行にいるか」を
// 行番号バブル + 行目盛りルーラー + ジャンプ先プレビューが答える。
// 表示内容(行番号のみ / hintColumn / renderHint)とトリガーをその場で切り替えられる。
import { useMemo, useState } from 'react';
import {
  SpreadsheetGrid,
  numberFormatter,
  type GridColumn,
  type ScrollHintOptions,
  type ScrollHintTrigger,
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
  { key: 'status', title: '状態', width: 100, filterType: 'set' },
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
  const rand = mulberry32(11);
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

type HintMode = 'row' | 'column' | 'custom';

const selectClass =
  'rounded-md border border-fd-border bg-transparent px-2 py-1 text-sm';

export function ScrollHintDemo() {
  const { lang, t } = useT();
  const initialRows = useMemo(() => buildRows(lang), [lang]);
  const [rows, setRows] = useState<Row[]>(initialRows);
  const [enabled, setEnabled] = useState(true);
  const [hintMode, setHintMode] = useState<HintMode>('column');
  const [trigger, setTrigger] = useState<ScrollHintTrigger>('scroll');

  const scrollHint: ScrollHintOptions<Row> | undefined = enabled
    ? {
        trigger,
        ...(hintMode === 'column' ? { hintColumn: 'code' } : {}),
        ...(hintMode === 'custom'
          ? {
              renderHint: ({ rowData }: { rowData: Row | undefined }) =>
                rowData ? `${rowData.code} — ${rowData.name}` : null,
            }
          : {}),
      }
    : undefined;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <label className="flex cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
          />
          scrollHint
        </label>
        <label className="flex items-center gap-2">
          {t('表示内容', 'Content')}
          <select
            className={selectClass}
            value={hintMode}
            onChange={(e) => setHintMode(e.target.value as HintMode)}
            disabled={!enabled}
          >
            <option value="row">{t('行番号のみ', 'Row number only')}</option>
            <option value="column">{t('行番号 + 品目コード(hintColumn)', 'Row number + item code (hintColumn)')}</option>
            <option value="custom">{t('カスタム: コード — 品目名(renderHint)', 'Custom: code — item (renderHint)')}</option>
          </select>
        </label>
        <label className="flex items-center gap-2">
          trigger
          <select
            className={selectClass}
            value={trigger}
            onChange={(e) => setTrigger(e.target.value as ScrollHintTrigger)}
            disabled={!enabled}
          >
            <option value="scroll">{t('scroll(スクロール中のみ)', 'scroll (only while scrolling)')}</option>
            <option value="hover">hover</option>
            <option value="always">always</option>
          </select>
        </label>
        <span className="text-fd-muted-foreground">
          {ROW_COUNT.toLocaleString()} {t('行 — スクロールバーをドラッグ / 右端をホバーしてみてください', 'rows — drag the scrollbar or hover the right edge')}
        </span>
      </div>
      <SpreadsheetGrid
        rows={rows}
        columns={trDeep(lang, columns, EN_WORDS)}
        localeText={lang === 'en' ? localeTextEn : undefined}
        onRowsChange={setRows}
        rowKeyGetter={(row) => row.id}
        height={380}
        theme="class"
        scrollHint={scrollHint}
      />
    </div>
  );
}