'use client';

// 複数の範囲のデモ(1.19.0): multiRangeSelection で Ctrl / ⌘ を押しながら範囲を足す。店舗ごとの月の売上の表で、
//   ハンドルの selectRanges(列の範囲 2 つ・セルの範囲 2 つ)と getSelectionRanges、範囲ごとの getExportData(rangeIndex)を見せる。
//   下部バーの「範囲 … ほか N」と和の数・選択範囲の集計はグリッドが出す。
import { useMemo, useRef, useState } from 'react';
import {
  SpreadsheetGrid,
  type GridColumn,
  type GridSelection,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';
import '@ishibashi0112/spreadsheet-grid/style.css';
import { trDeep } from '@/lib/demo-text';
import { useT } from '@/lib/use-lang';
import type { Lang } from '@/lib/i18n';

type Sales = { id: number; store: string; apr: number; may: number; jun: number; jul: number; aug: number; sep: number };

const STORES = ['札幌', '仙台', '東京', '横浜', '名古屋', '大阪', '京都', '神戸', '広島', '福岡'];
const MONTHS = ['apr', 'may', 'jun', 'jul', 'aug', 'sep'] as const;
const MONTH_TITLES = ['4 月', '5 月', '6 月', '7 月', '8 月', '9 月'];

const EN_WORDS: Record<string, string> = {
  札幌: 'Sapporo',
  仙台: 'Sendai',
  東京: 'Tokyo',
  横浜: 'Yokohama',
  名古屋: 'Nagoya',
  大阪: 'Osaka',
  京都: 'Kyoto',
  神戸: 'Kobe',
  広島: 'Hiroshima',
  福岡: 'Fukuoka',
  店舗: 'Store',
  '4 月': 'Apr',
  '5 月': 'May',
  '6 月': 'Jun',
  '7 月': 'Jul',
  '8 月': 'Aug',
  '9 月': 'Sep',
};

// 値は店舗と月から決める(開くたびに変わらないように)。単位は万円。
const buildRows = (lang: Lang): Sales[] =>
  trDeep(
    lang,
    STORES.map((store, i) => {
      const base = 120 + ((i * 37) % 90);
      const row = { id: i + 1, store } as Sales;
      MONTHS.forEach((month, m) => {
        row[month] = base + ((i * 13 + m * 29) % 60) - 20;
      });
      return row;
    }),
    EN_WORDS,
  );

const buildColumns = (lang: Lang): GridColumn<Sales>[] =>
  trDeep(
    lang,
    [
      { key: 'store', title: '店舗', width: 110, editor: { type: 'text' } },
      ...MONTHS.map(
        (month, m): GridColumn<Sales> => ({
          key: month,
          title: MONTH_TITLES[m] ?? month,
          width: 88,
          align: 'right',
          editor: { type: 'number' },
        }),
      ),
    ],
    EN_WORDS,
  );

const describeRange = (range: NonNullable<GridSelection>, lang: Lang): string => {
  if (range.type === 'row') return lang === 'en' ? `rows ${range.startRow + 1}–${range.endRow + 1}` : `${range.startRow + 1}〜${range.endRow + 1} 行目`;
  if (range.type === 'col') return lang === 'en' ? `columns ${range.startCol + 1}–${range.endCol + 1}` : `${range.startCol + 1}〜${range.endCol + 1} 列目`;
  const { start, end } = range.range;
  const rows = Math.abs(end.row - start.row) + 1;
  const cols = Math.abs(end.col - start.col) + 1;
  return lang === 'en' ? `${rows} rows × ${cols} columns` : `${rows} 行 × ${cols} 列`;
};

export function MultiRangeSelectionDemo() {
  const { lang, t } = useT();
  const grid = useRef<SpreadsheetGridHandle<Sales>>(null);
  const [rows, setRows] = useState<Sales[]>(() => buildRows(lang));
  const columns = useMemo(() => buildColumns(lang), [lang]);
  const [multiRange, setMultiRange] = useState(true);
  const [readout, setReadout] = useState<string | null>(null);

  // 4 月と 6 月の列(列の範囲 2 つ。列の番号は表の並びで 0 始まり = 店舗が 0)。
  const selectMonths = () => {
    grid.current?.selectRanges([
      { type: 'col', startCol: 1, endCol: 1 },
      { type: 'col', startCol: 3, endCol: 3 },
    ]);
    grid.current?.focus();
  };
  // 東京と大阪の 4〜6 月(セルの範囲 2 つ。列がそろうのでコピーで 1 つの表になる)。
  const selectStores = () => {
    grid.current?.selectRanges([
      { type: 'cell', range: { start: { row: 2, col: 1 }, end: { row: 2, col: 3 } } },
      { type: 'cell', range: { start: { row: 5, col: 1 }, end: { row: 5, col: 3 } } },
    ]);
    grid.current?.focus();
  };
  // すべての範囲を読み、範囲ごとに getExportData の rangeIndex で中身を出す。
  const readRanges = () => {
    const ranges = grid.current?.getSelectionRanges() ?? [];
    if (ranges.length === 0) {
      setReadout(t('範囲がありません', 'No ranges'));
      return;
    }
    const lines = ranges.map((range, index) => {
      const data = grid.current?.getExportData({ scope: 'selection', rangeIndex: index });
      const body = (data?.rows ?? []).map((cells) => cells.map((cell) => cell.text).join('\t')).join('\n');
      return `${t('範囲', 'Range')} ${index + 1}(${describeRange(range, lang)})\n${data?.columns.map((column) => column.title).join('\t') ?? ''}\n${body}`;
    });
    setReadout(lines.join('\n\n'));
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <label className="flex items-center gap-1">
          <input type="checkbox" checked={multiRange} onChange={(event) => setMultiRange(event.target.checked)} />
          {t('複数の範囲(multiRangeSelection)', 'Multiple ranges (multiRangeSelection)')}
        </label>
        <button type="button" className="rounded-md border px-2 py-1 hover:bg-fd-accent" onClick={selectMonths}>
          {t('4 月と 6 月の列を選ぶ', 'Select Apr and Jun')}
        </button>
        <button type="button" className="rounded-md border px-2 py-1 hover:bg-fd-accent" onClick={selectStores}>
          {t('東京と大阪の 4〜6 月を選ぶ', 'Select Tokyo and Osaka, Apr–Jun')}
        </button>
        <button type="button" className="rounded-md border px-2 py-1 hover:bg-fd-accent" onClick={readRanges}>
          {t('範囲を読む(getSelectionRanges)', 'Read the ranges (getSelectionRanges)')}
        </button>
      </div>
      <SpreadsheetGrid
        ref={grid}
        rows={rows}
        onRowsChange={setRows}
        columns={columns}
        localeText={lang === 'en' ? localeTextEn : undefined}
        rowKeyGetter={(row) => row.id}
        height={340}
        theme="class"
        multiRangeSelection={multiRange}
        excelShortcuts
      />
      <div className="text-sm text-fd-muted-foreground">
        {readout === null ? (
          t(
            'Ctrl(Mac は ⌘)を押しながらセル・行番号・列見出しを押す(引く)と範囲を足せます。下のバーに範囲と合計が出ます。',
            'Hold Ctrl (⌘ on Mac) and click (or drag) cells, row numbers or column headers to add ranges. The bar below shows the ranges and the sum.',
          )
        ) : (
          <pre className="mt-1 max-h-48 overflow-auto rounded-md border bg-fd-muted p-2 text-xs">{readout}</pre>
        )}
      </div>
    </div>
  );
}