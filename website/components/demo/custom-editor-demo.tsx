'use client';

// カスタムエディタ({ type: 'custom', render })のデモ:
// 星評価ピッカーを編集オーバーレイに描画し、ctx.commit(値) で確定する。
// 非 string を commit するとパーサをバイパスしてドメイン値がそのまま書き込まれる。
import { useState } from 'react';
import {
  SpreadsheetGrid,
  type GridColumn,
} from '@ishibashi0112/spreadsheet-grid';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';
import '@ishibashi0112/spreadsheet-grid/style.css';
import { trDeep } from '@/lib/demo-text';
import { useT } from '@/lib/use-lang';
import { pick, type Lang } from '@/lib/i18n';

type Row = { id: number; name: string; rating: number; note: string };

// 追加(英語版): このデモの言葉の英語。英語のページでは行と列定義を trDeep で英語にする。
const EN_WORDS: Record<string, string> = {
  'レストラン': 'Restaurant',
  '評価(custom editor)': 'Rating (custom editor)',
  'メモ': 'Note',
  '洋食キッチン こばやし': 'Kobayashi Western Kitchen',
  'オムライスが名物': 'Famous for omurice',
  '麺屋 いしばし': 'Ishibashi Noodles',
  '朝ラーメンあり': 'Ramen for breakfast',
  'カフェ みどり': 'Cafe Midori',
  '電源席が多い': 'Lots of outlets',
  '寿司処 やまと': 'Sushi Yamato',
  '未訪問': 'Not visited yet',
};

const makeColumns = (lang: Lang): GridColumn<Row>[] => trDeep(lang, [
  { key: 'name', title: 'レストラン', width: 180, editable: true },
  {
    key: 'rating',
    title: '評価(custom editor)',
    width: 180,
    editable: true,
    // 表示: 星
    renderCell: ({ value }) => {
      const n = Math.max(0, Math.min(5, Number(value) || 0));
      return (
        <span className="text-amber-500" aria-label={`${pick(lang, '評価', 'Rating')} ${n} / 5`}>
          {'★'.repeat(n)}
          <span className="text-black/20 dark:text-white/20">
            {'★'.repeat(5 - n)}
          </span>
        </span>
      );
    },
    // 編集: 星ピッカー(クリックで即確定 / Escape 相当は ✕ ボタン)
    editor: {
      type: 'custom',
      render: (ctx) => (
        <span className="inline-flex items-center gap-1 rounded-md border border-fd-border bg-fd-background px-2 py-1 shadow-sm">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              className="text-lg leading-none text-amber-500 hover:scale-125 transition-transform"
              onClick={() => ctx.commit(n)}
              title={pick(lang, `${n} に設定`, `Set to ${n}`)}
            >
              {n <= (Number(ctx.value) || 0) ? '★' : '☆'}
            </button>
          ))}
          <button
            type="button"
            className="ml-1 text-xs text-fd-muted-foreground hover:text-fd-foreground"
            onClick={() => ctx.cancel()}
            title={pick(lang, 'キャンセル', 'Cancel')}
          >
            ✕
          </button>
        </span>
      ),
    },
  },
  { key: 'note', title: 'メモ', width: 220, editable: true },
] satisfies GridColumn<Row>[], EN_WORDS);

const initialRows: Row[] = [
  { id: 1, name: '洋食キッチン こばやし', rating: 4, note: 'オムライスが名物' },
  { id: 2, name: '麺屋 いしばし', rating: 5, note: '朝ラーメンあり' },
  { id: 3, name: 'カフェ みどり', rating: 3, note: '電源席が多い' },
  { id: 4, name: '寿司処 やまと', rating: 0, note: '未訪問' },
];

const COLUMNS = { ja: makeColumns('ja'), en: makeColumns('en') };

export function CustomEditorDemo() {
  const { lang } = useT();
  const [rows, setRows] = useState<Row[]>(() => trDeep(lang, initialRows, EN_WORDS));

  return (
    <SpreadsheetGrid
      rows={rows}
      columns={COLUMNS[lang]}
      localeText={lang === 'en' ? localeTextEn : undefined}
      onRowsChange={setRows}
      rowKeyGetter={(row) => row.id}
      height={230}
      theme="class"
    />
  );
}