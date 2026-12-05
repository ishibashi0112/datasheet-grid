'use client';

// カスタムバー(renderTopBar / renderBottomBar)のデモ:
// slotContext(グローバルフィルター操作・派生 summary・選択統計)を使って
// トップ/ボトムバーを React で丸ごと差し替える。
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

type Row = { id: number; name: string; category: string; qty: number; price: number };

const columns: GridColumn<Row>[] = [
  { key: 'name', title: '商品名', width: 170, filterType: 'text', editable: true },
  { key: 'category', title: 'カテゴリ', width: 120, filterType: 'set' },
  {
    key: 'qty',
    title: '数量',
    width: 100,
    align: 'right',
    filterType: 'number',
    editable: true,
    editor: { type: 'number', min: 0 },
  },
  {
    key: 'price',
    title: '単価',
    width: 120,
    align: 'right',
    filterType: 'number',
    valueFormatter: numberFormatter(),
  },
];

const initialRows: Row[] = [
  { id: 1, name: 'りんご', category: '果物', qty: 30, price: 120 },
  { id: 2, name: 'バナナ', category: '果物', qty: 50, price: 80 },
  { id: 3, name: '緑茶', category: '飲料', qty: 24, price: 150 },
  { id: 4, name: 'コーヒー', category: '飲料', qty: 36, price: 300 },
  { id: 5, name: '洗剤', category: '日用品', qty: 12, price: 280 },
  { id: 6, name: 'タオル', category: '日用品', qty: 40, price: 500 },
];

// 追加(英語版): このデモの言葉の英語。英語のページでは行と列定義を trDeep で英語にする。
const EN_WORDS: Record<string, string> = {
  '商品名': 'Product',
  'カテゴリ': 'Category',
  '数量': 'Qty',
  '単価': 'Unit price',
  'りんご': 'Apple',
  '果物': 'Fruit',
  'バナナ': 'Banana',
  '緑茶': 'Green tea',
  '飲料': 'Drinks',
  'コーヒー': 'Coffee',
  '洗剤': 'Detergent',
  '日用品': 'Household',
  'タオル': 'Towel',
};

export function CustomBarsDemo() {
  const { lang, t } = useT();
  const [rows, setRows] = useState<Row[]>(() => trDeep(lang, initialRows, EN_WORDS));
  const gridRef = useRef<SpreadsheetGridHandle<Row>>(null);

  return (
    <SpreadsheetGrid
      rows={rows}
      columns={trDeep(lang, columns, EN_WORDS)}
      localeText={lang === 'en' ? localeTextEn : undefined}
      onRowsChange={setRows}
      rowKeyGetter={(row) => row.id}
      height={300}
      theme="class"
      ref={gridRef}
      renderTopBar={(ctx) => (
        <div className="flex flex-wrap items-center gap-3 border-b border-fd-border px-3 py-2 text-sm">
          <span className="font-semibold text-emerald-600 dark:text-emerald-400">
            {t('🍀 マイ在庫一覧', '🍀 My inventory')}
          </span>
          <input
            className="w-52 rounded-md border border-fd-border bg-transparent px-2 py-1 text-sm"
            placeholder={t('検索(グローバルフィルター)', 'Search (global filter)')}
            value={ctx.globalFilterText}
            onChange={(e) => ctx.setGlobalFilterText(e.target.value)}
          />
          <span className="text-fd-muted-foreground">
            {ctx.filteredRows.length} / {ctx.rows.length} {t('件', 'rows')}
          </span>
          <button
            type="button"
            className="ml-auto rounded-md border px-2 py-1 hover:bg-fd-accent"
            onClick={() => gridRef.current?.downloadCsv('inventory.csv')}
          >
            CSV
          </button>
        </div>
      )}
      renderBottomBar={(ctx) => (
        <div className="flex flex-wrap items-center gap-4 border-t border-fd-border px-3 py-1.5 text-xs text-fd-muted-foreground">
          <span>{ctx.derivedSummary.rowSummaryText}</span>
          <span>{ctx.derivedSummary.filterSummaryText}</span>
          <span>{ctx.derivedSummary.selectionStatsText}</span>
          {/* 選択範囲の集計(2 セル以上を選んだとき。数値が無ければ sum / average は undefined)。 */}
          <span className="ml-auto">
            {ctx.selectionAggregates?.status === 'ready' && ctx.selectionAggregates.sum !== undefined
              ? `${t('合計', 'Sum')} ${ctx.selectionAggregates.sum.toLocaleString()} / ${t('平均', 'Average')} ${(
                  ctx.selectionAggregates.average ?? 0
                ).toLocaleString(undefined, { maximumFractionDigits: 2 })}`
              : t('数値のセル範囲を選択すると合計 / 平均が出ます', 'Select a range of numbers to see the sum / average')}
          </span>
        </div>
      )}
    />
  );
}