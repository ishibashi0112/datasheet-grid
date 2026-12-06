'use client';

// ページ送りと読み込み中の表示のデモ: pagination / onPageChange / loading(1.15.0)。
//   受注 1,234 行を 1 ページ 50 行で見せる。「1 ページの行数」・「高さに合わせる(autoPageSize)」・「下部バーを出さない(帯に出す)」を
//   切り替えられる。「読み込み直す」は行を残したまま薄くして線を出し(loading + 行あり)、「最初から読み込む」は行を空にして骨組みの行を
//   出す(loading + 行なし)。どちらも 1.5 秒後に行がそろう。
import { useEffect, useRef, useState } from 'react';
import {
  SpreadsheetGrid,
  numberFormatter,
  type GridColumn,
  type GridPageInfo,
} from '@ishibashi0112/spreadsheet-grid';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';
import '@ishibashi0112/spreadsheet-grid/style.css';
import { trDeep } from '@/lib/demo-text';
import { useT } from '@/lib/use-lang';

type Order = { id: number; no: string; date: string; customer: string; product: string; qty: number; amount: number };

const columns: GridColumn<Order>[] = [
  { key: 'no', title: '受注番号', width: 110, pinned: 'left' },
  { key: 'date', title: '受注日', width: 110, editor: { type: 'date' } },
  { key: 'customer', title: '取引先', width: 150, filterType: 'set' },
  { key: 'product', title: '商品', width: 140, filterType: 'set' },
  { key: 'qty', title: '数量', width: 90, align: 'right', editor: { type: 'number', min: 0, integer: true }, valueFormatter: numberFormatter() },
  { key: 'amount', title: '金額', width: 120, align: 'right', editor: { type: 'number', min: 0 }, valueFormatter: numberFormatter() },
];

const CUSTOMERS = ['北斗商事', '青葉電機', '朝日食品', '港南物産', '白鷺工業', '若葉書房'];
const PRODUCTS = ['ノート', 'ボールペン', 'ファイル', '付箋', 'ホチキス', '電卓'];

const initialRows: Order[] = Array.from({ length: 1234 }, (_, i) => {
  const qty = 1 + ((i * 37) % 48);
  const day = 1 + (i % 28);
  const month = 1 + (Math.floor(i / 28) % 12);
  return {
    id: i + 1,
    no: `J-${String(10001 + i)}`,
    date: `2026-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
    customer: CUSTOMERS[(i * 7) % CUSTOMERS.length]!,
    product: PRODUCTS[(i * 5) % PRODUCTS.length]!,
    qty,
    amount: qty * (120 + ((i * 53) % 30) * 10),
  };
});

// 追加(英語版): このデモの言葉の英語。英語のページでは行と列定義を trDeep で英語にする。
const EN_WORDS: Record<string, string> = {
  受注番号: 'Order no.',
  受注日: 'Ordered',
  取引先: 'Customer',
  商品: 'Product',
  数量: 'Qty',
  金額: 'Amount',
  北斗商事: 'Hokuto Trading',
  青葉電機: 'Aoba Electric',
  朝日食品: 'Asahi Foods',
  港南物産: 'Konan Goods',
  白鷺工業: 'Shirasagi Industries',
  若葉書房: 'Wakaba Books',
  ノート: 'Notebook',
  ボールペン: 'Ballpoint pen',
  ファイル: 'File folder',
  付箋: 'Sticky notes',
  ホチキス: 'Stapler',
  電卓: 'Calculator',
};

const PAGE_SIZES = [20, 50, 100];

export function PaginationDemo() {
  const { lang, t } = useT();
  const [rows, setRows] = useState<Order[]>(() => trDeep(lang, initialRows, EN_WORDS));
  const [pageSize, setPageSize] = useState(50);
  const [autoPageSize, setAutoPageSize] = useState(false);
  const [band, setBand] = useState(false);
  const [loading, setLoading] = useState(false);
  const [info, setInfo] = useState<GridPageInfo | null>(null);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  // 1.5 秒後に行がそろう(擬似の読み込み)。empty = 最初から読み込む(行を空にする)。
  const reload = (empty: boolean) => {
    window.clearTimeout(timer.current);
    if (empty) {
      setRows([]);
    }
    setLoading(true);
    timer.current = window.setTimeout(() => {
      setRows(trDeep(lang, initialRows, EN_WORDS));
      setLoading(false);
    }, 1500);
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <label className="flex items-center gap-1">
          {t('1 ページの行数', 'Rows per page')}
          <select
            className="rounded-md border bg-fd-background px-1 py-0.5"
            value={pageSize}
            disabled={autoPageSize}
            onChange={(event) => setPageSize(Number(event.target.value))}
          >
            {PAGE_SIZES.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-1">
          <input type="checkbox" checked={autoPageSize} onChange={(event) => setAutoPageSize(event.target.checked)} />
          {t('高さに合わせる(autoPageSize)', 'Fit to height (autoPageSize)')}
        </label>
        <label className="flex items-center gap-1">
          <input type="checkbox" checked={band} onChange={(event) => setBand(event.target.checked)} />
          {t('下部バーを出さない(表の下の帯に出す)', 'Hide the bottom bar (band below the table)')}
        </label>
        <button type="button" className="rounded-md border px-2 py-1 hover:bg-fd-accent" onClick={() => reload(false)}>
          {t('読み込み直す(行を残す)', 'Reload (keep rows)')}
        </button>
        <button type="button" className="rounded-md border px-2 py-1 hover:bg-fd-accent" onClick={() => reload(true)}>
          {t('最初から読み込む(行を空に)', 'Load from scratch (empty)')}
        </button>
      </div>
      <SpreadsheetGrid
        rows={rows}
        onRowsChange={setRows}
        columns={trDeep(lang, columns, EN_WORDS)}
        localeText={lang === 'en' ? localeTextEn : undefined}
        rowKeyGetter={(row) => row.id}
        height={420}
        theme="class"
        loading={loading}
        pagination={{ pageSize, pageSizeOptions: PAGE_SIZES, autoPageSize }}
        onPageChange={setInfo}
        showBottomBar={!band}
        find
      />
      <p className="text-sm text-fd-muted-foreground">
        {info
          ? t(
              `onPageChange: ページ ${info.page + 1} / ${info.pageCount}(1 ページ ${info.pageSize} 行、先頭の行の番号 ${info.firstRow})`,
              `onPageChange: page ${info.page + 1} of ${info.pageCount} (${info.pageSize} rows per page, first row ${info.firstRow})`,
            )
          : t(
              '見出しで並べ替える・取引先で絞り込むと 1 ページ目へ戻ります。Ctrl+F の検索はすべてのページを探します。',
              'Sorting by a header or filtering by customer goes back to page 1. Find (Ctrl+F) searches every page.',
            )}
      </p>
    </div>
  );
}