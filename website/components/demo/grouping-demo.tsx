'use client';

// 行グルーピング + 集計のデモ: 地域 > 担当 の 2 階層グルーピングと sum 集計、開閉の命令的 API、
// グルーピング中の CSV(グループ元の列が先頭に入る / includeGroupRows で小計の行)、
// グループ元の列の絞り込み(上部バーの「絞り込み」→「+ フィルターを追加…」の「地域(グループ化中)」)、
// 列メニューの「この列でグループ化」/「グループ化を外す」(列定義を onColumnsChange で受け取る)、集計のある列の並べ替えでグループも集計値の順。
import { useRef, useState } from 'react';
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

type Row = {
  id: number;
  region: string;
  rep: string;
  product: string;
  qty: number;
  amount: number;
};

const initialColumns: GridColumn<Row>[] = [
  { key: 'region', title: '地域', width: 100, rowGroup: true, filterType: 'set' },
  { key: 'rep', title: '担当', width: 100, rowGroup: true, filterType: 'set' },
  { key: 'product', title: '商品', width: 170 },
  { key: 'qty', title: '数量', width: 100, align: 'right', aggFunc: 'sum' },
  {
    key: 'amount',
    title: '金額',
    width: 140,
    align: 'right',
    aggFunc: 'sum',
    valueFormatter: numberFormatter(),
  },
];

const initialRows: Row[] = [
  { id: 1, region: '東京', rep: '佐藤', product: 'ノート PC', qty: 12, amount: 1_560_000 },
  { id: 2, region: '東京', rep: '佐藤', product: 'モニター', qty: 20, amount: 640_000 },
  { id: 3, region: '東京', rep: '鈴木', product: 'キーボード', qty: 50, amount: 400_000 },
  { id: 4, region: '東京', rep: '鈴木', product: 'マウス', qty: 60, amount: 240_000 },
  { id: 5, region: '大阪', rep: '高橋', product: 'ノート PC', qty: 8, amount: 1_040_000 },
  { id: 6, region: '大阪', rep: '高橋', product: 'ドッキングステーション', qty: 15, amount: 450_000 },
  { id: 7, region: '大阪', rep: '田中', product: 'モニター', qty: 10, amount: 320_000 },
  { id: 8, region: '福岡', rep: '伊藤', product: 'ノート PC', qty: 5, amount: 650_000 },
  { id: 9, region: '福岡', rep: '伊藤', product: 'マウス', qty: 25, amount: 100_000 },
];

// 追加(英語版): このデモの言葉の英語。英語のページでは行と列定義を trDeep で英語にする。
const EN_WORDS: Record<string, string> = {
  '地域': 'Region',
  '担当': 'Rep',
  '商品': 'Product',
  '数量': 'Qty',
  '金額': 'Amount',
  '東京': 'Tokyo',
  '大阪': 'Osaka',
  '福岡': 'Fukuoka',
  '佐藤': 'Sato',
  '鈴木': 'Suzuki',
  '高橋': 'Takahashi',
  '田中': 'Tanaka',
  '伊藤': 'Ito',
  'ノート PC': 'Laptop',
  'モニター': 'Monitor',
  'キーボード': 'Keyboard',
  'マウス': 'Mouse',
  'ドッキングステーション': 'Docking station',
};

export function GroupingDemo() {
  const { lang, t } = useT();
  const [rows, setRows] = useState<Row[]>(() => trDeep(lang, initialRows, EN_WORDS));
  const [columns, setColumns] = useState<GridColumn<Row>[]>(() => trDeep(lang, initialColumns, EN_WORDS));
  const gridRef = useRef<SpreadsheetGridHandle<Row>>(null);
  // CSV の中身を表の下に見せる(null は閉じている)。
  const [csv, setCsv] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <button
          type="button"
          className="rounded-md border px-2 py-1 hover:bg-fd-accent"
          onClick={() => gridRef.current?.expandAllGroups()}
        >
          {t('すべて展開', 'Expand all')}
        </button>
        <button
          type="button"
          className="rounded-md border px-2 py-1 hover:bg-fd-accent"
          onClick={() => gridRef.current?.collapseAllGroups()}
        >
          {t('すべて折りたたむ', 'Collapse all')}
        </button>
        <button
          type="button"
          className="rounded-md border px-2 py-1 hover:bg-fd-accent"
          onClick={() => setCsv(gridRef.current?.exportCsv() ?? '')}
        >
          {t('CSV を見る', 'Show the CSV')}
        </button>
        <button
          type="button"
          className="rounded-md border px-2 py-1 hover:bg-fd-accent"
          onClick={() => setCsv(gridRef.current?.exportCsv({ includeGroupRows: true }) ?? '')}
        >
          {t('CSV を見る(小計の行つき)', 'Show the CSV (with subtotal rows)')}
        </button>
      </div>
      <SpreadsheetGrid
        rows={rows}
        columns={columns}
        localeText={lang === 'en' ? localeTextEn : undefined}
        onColumnsChange={setColumns}
        onRowsChange={setRows}
        rowKeyGetter={(row) => row.id}
        height={380}
        theme="class"
        ref={gridRef}
      />
      {csv !== null ? (
        <pre className="max-h-60 overflow-auto rounded-md border p-2 text-xs">{csv.replace(/\r\n/g, '\n')}</pre>
      ) : null}
    </div>
  );
}