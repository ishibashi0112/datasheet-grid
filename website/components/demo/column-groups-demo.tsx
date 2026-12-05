'use client';

// 列のグループ(多段の列見出し)のデモ: 倉庫ごと・月ごとの出荷数。
//   - 「商品」(左に固定)/「東京倉庫」「大阪倉庫」「福岡倉庫」の下に「月別」(4〜6 月)と「計」。「計」は浅いので上まで伸びる。
//   - 倉庫は開閉できる(collapsible の keep で「計」だけ残す)。開閉は onColumnGroupOpenChange で下に書く。
//   - 列は onColumnsChange で受けるので、グループの中で列を動かせ、グループの掴み手でグループごと動かせる。
//   - 月の数字を編集すると「計」を作り直す(rows を写すときに足し直す)。
import { useMemo, useRef, useState } from 'react';
import {
  SpreadsheetGrid,
  numberFormatter,
  type GridColumn,
  type GridColumnGroup,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';
import '@ishibashi0112/spreadsheet-grid/style.css';
import { trDeep } from '@/lib/demo-text';
import { useT } from '@/lib/use-lang';

const WAREHOUSES = [
  { key: 'tokyo', title: '東京倉庫' },
  { key: 'osaka', title: '大阪倉庫' },
  { key: 'fukuoka', title: '福岡倉庫' },
] as const;
const MONTHS = [
  { key: 'apr', title: '4月' },
  { key: 'may', title: '5月' },
  { key: 'jun', title: '6月' },
] as const;

type Row = { id: string; code: string; name: string; category: string } & Record<string, string | number>;

const ITEMS: Array<[string, string]> = [
  ['ボールペン(黒)', '文具'], ['ノート A5', '文具'], ['付箋 75mm', '文具'], ['クリアファイル', '文具'], ['ホチキス', '文具'],
  ['コピー用紙 A4', '用紙'], ['コピー用紙 A3', '用紙'], ['封筒 長形3号', '用紙'], ['ラベル用紙', '用紙'], ['感熱紙', '用紙'],
  ['電池 単3', '消耗品'], ['電池 単4', '消耗品'], ['トナー 黒', '消耗品'], ['インク 4色', '消耗品'], ['ガムテープ', '消耗品'],
  ['段ボール 小', '梱包'], ['段ボール 中', '梱包'], ['緩衝材', '梱包'], ['結束バンド', '梱包'], ['ストレッチフィルム', '梱包'],
];

// 倉庫ごとの「計」を月の数字から足し直す。
const withTotals = (row: Row): Row => {
  const next: Row = { ...row };
  for (const warehouse of WAREHOUSES) {
    next[`${warehouse.key}Total`] = MONTHS.reduce((sum, month) => sum + Number(row[`${warehouse.key}_${month.key}`] ?? 0), 0);
  }
  return next;
};

const initialRows: Row[] = ITEMS.map(([name, category], i) => {
  const row: Row = { id: `p${i + 1}`, code: `P-${String(1001 + i)}`, name, category };
  WAREHOUSES.forEach((warehouse, w) => {
    MONTHS.forEach((month, m) => {
      row[`${warehouse.key}_${month.key}`] = 40 + ((i * 37 + w * 53 + m * 29) % 160);
    });
  });
  return withTotals(row);
});

const count = numberFormatter<Row>({ maximumFractionDigits: 0 });

const initialColumns: GridColumn<Row>[] = [
  { key: 'code', title: 'コード', width: 90, pinned: 'left' },
  { key: 'name', title: '商品名', width: 150, pinned: 'left' },
  { key: 'category', title: '分類', width: 90, filterType: 'set' },
  ...WAREHOUSES.flatMap((warehouse): GridColumn<Row>[] => [
    ...MONTHS.map((month) => ({
      key: `${warehouse.key}_${month.key}`,
      title: month.title,
      width: 76,
      align: 'right' as const,
      editor: { type: 'number' as const, min: 0, integer: true },
      valueFormatter: count,
    })),
    { key: `${warehouse.key}Total`, title: '計', width: 84, align: 'right', editable: false, valueFormatter: count },
  ]),
];

const buildGroups = (center: boolean): GridColumnGroup[] => [
  { key: 'item', title: '商品', children: ['code', 'name'] },
  ...WAREHOUSES.map(
    (warehouse): GridColumnGroup => ({
      key: warehouse.key,
      title: warehouse.title,
      headerAlign: center ? 'center' : 'left',
      // 閉じると「計」だけを見せる。
      collapsible: { keep: [`${warehouse.key}Total`] },
      children: [
        {
          key: `${warehouse.key}Months`,
          title: '月別',
          headerAlign: center ? 'center' : 'left',
          children: MONTHS.map((month) => `${warehouse.key}_${month.key}`),
        },
        `${warehouse.key}Total`,
      ],
    }),
  ),
];

// 追加(英語版): このデモの言葉の英語。英語のページでは行と列定義を trDeep で英語にする。
const EN_WORDS: Record<string, string> = {
  '東京倉庫': 'Tokyo warehouse',
  '大阪倉庫': 'Osaka warehouse',
  '福岡倉庫': 'Fukuoka warehouse',
  '4月': 'Apr',
  '5月': 'May',
  '6月': 'Jun',
  'ボールペン(黒)': 'Ballpoint pen (black)',
  '文具': 'Stationery',
  'ノート A5': 'Notebook A5',
  '付箋 75mm': 'Sticky notes 75mm',
  'クリアファイル': 'Clear folder',
  'ホチキス': 'Stapler',
  'コピー用紙 A4': 'Copy paper A4',
  '用紙': 'Paper',
  'コピー用紙 A3': 'Copy paper A3',
  '封筒 長形3号': 'Envelope DL',
  'ラベル用紙': 'Label sheets',
  '感熱紙': 'Thermal paper',
  '電池 単3': 'AA batteries',
  '消耗品': 'Supplies',
  '電池 単4': 'AAA batteries',
  'トナー 黒': 'Toner black',
  'インク 4色': 'Ink 4 colors',
  'ガムテープ': 'Packing tape',
  '段ボール 小': 'Carton S',
  '梱包': 'Packing',
  '段ボール 中': 'Carton M',
  '緩衝材': 'Cushioning',
  '結束バンド': 'Cable ties',
  'ストレッチフィルム': 'Stretch film',
  'コード': 'Code',
  '商品名': 'Product',
  '分類': 'Category',
  '計': 'Total',
  '商品': 'Product',
  '月別': 'Monthly',
};

export function ColumnGroupsDemo() {
  const { lang, t } = useT();
  const gridRef = useRef<SpreadsheetGridHandle<Row>>(null);
  const [rows, setRows] = useState<Row[]>(() => trDeep(lang, initialRows, EN_WORDS));
  const [columns, setColumns] = useState<GridColumn<Row>[]>(() => trDeep(lang, initialColumns, EN_WORDS));
  const [center, setCenter] = useState(false);
  const [log, setLog] = useState('');
  const [csv, setCsv] = useState('');
  const columnGroups = useMemo(() => trDeep(lang, buildGroups(center), EN_WORDS), [center, lang]);

  return (
    <div className="not-prose flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <label className="flex items-center gap-1">
          <input type="checkbox" checked={center} onChange={(event) => setCenter(event.target.checked)} />
          {t('名前を中央に', 'Center the names')}(<code className="text-xs">headerAlign: &apos;center&apos;</code>)
        </label>
        <button type="button" className="rounded border px-2 py-1" onClick={() => gridRef.current?.setColumnGroupOpen('osaka', false)}>
          {t('大阪倉庫を閉じる', 'Close the Osaka warehouse')}
        </button>
        <button
          type="button"
          className="rounded border px-2 py-1"
          onClick={() => {
            for (const warehouse of WAREHOUSES) gridRef.current?.setColumnGroupOpen(warehouse.key, true);
          }}
        >
          {t('すべて開く', 'Open all')}
        </button>
        <button
          type="button"
          className="rounded border px-2 py-1"
          onClick={() => setCsv(gridRef.current?.exportCsv({ includeColumnGroups: true }) ?? '')}
        >
          {t('CSV(グループの段込み)を見る', 'Show the CSV (with group rows)')}
        </button>
      </div>
      <SpreadsheetGrid
        ref={gridRef}
        rows={rows}
        columns={columns}
        theme="class"
        onColumnsChange={setColumns}
        onRowsChange={(next) => setRows(next.map(withTotals))}
        rowKeyGetter={(row) => row.id}
        columnGroups={columnGroups}
        localeText={lang === 'en' ? localeTextEn : undefined}
        onColumnGroupOpenChange={({ groupKey, open, closedGroups }) =>
          setLog(
            lang === 'en'
              ? `onColumnGroupOpenChange: ${open ? 'opened' : 'closed'} ${groupKey} (closed: ${closedGroups.join(', ') || 'none'})`
              : `onColumnGroupOpenChange: ${groupKey} を${open ? '開いた' : '閉じた'}(閉じている: ${closedGroups.join(', ') || 'なし'})`,
          )
        }
        height={380}
      />
      <p className="text-xs text-fd-muted-foreground">{log || t('倉庫の名前の横のボタンで開閉できます(閉じると「計」だけが残ります)。', 'Use the button next to a warehouse name to open or close it (closed, only "Total" stays).')}</p>
      {csv !== '' && (
        <pre className="max-h-40 overflow-auto rounded border bg-gray-50 p-2 text-xs dark:bg-gray-900">
          {[...csv.split('\r\n').slice(0, 4), '…'].join('\n')}
        </pre>
      )}
    </div>
  );
}