'use client';

// 見出しのフィルター欄と 2 つの条件のデモ: headerFilters(列見出しの下の欄)・operators(条件のボタン)・
//   filterConditions={2}(フィルター画面で 2 つ目の条件)(1.17.0)。部品の在庫表で、欄に打った文字・式が列フィルターの
//   記述子になる様子を onFiltersChange で下に出す。「単価に 2 つの条件を入れる」は applyState で 2 つ目の条件を入れ、欄が要約に
//   なるのを見せる。
import { useMemo, useRef, useState } from 'react';
import {
  SpreadsheetGrid,
  numberFormatter,
  type ColumnFilterValue,
  type GridColumn,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';
import '@ishibashi0112/spreadsheet-grid/style.css';
import { trDeep } from '@/lib/demo-text';
import { useT } from '@/lib/use-lang';
import type { Lang } from '@/lib/i18n';

type Part = {
  id: number;
  code: string;
  name: string;
  category: string;
  price: number;
  stock: number | null;
  arrival: string;
  status: string;
};

const ITEMS: [string, string, string, number][] = [
  ['BT', '六角ボルト', '締結部品', 18],
  ['NT', 'ナット', '締結部品', 6],
  ['WS', '平座金', '締結部品', 4],
  ['BR', 'ベアリング', '機械部品', 1280],
  ['SP', 'スプロケット', '機械部品', 3600],
  ['RL', 'ローラー', '機械部品', 2450],
  ['CH', 'チェーン', '機械部品', 5200],
  ['RY', 'リレー', '電子部品', 980],
  ['TB', '端子台', '電材', 640],
  ['PS', '電源ユニット', '電子部品', 18500],
  ['SN', '近接センサー', '電子部品', 7400],
  ['CB', 'ケーブル', '電材', 320],
  ['CT', '結束バンド', '電材', 12],
  ['BX', '梱包箱', '梱包材', 85],
  ['CU', '緩衝材', '梱包材', 40],
];
const STATUSES = ['販売中', '販売中', '販売中', '在庫僅少', '入荷待ち', '販売終了'];

const EN_WORDS: Record<string, string> = {
  六角ボルト: 'Hex bolt',
  平座金: 'Flat washer',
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

const buildRows = (lang: Lang): Part[] => {
  const rand = mulberry32(17);
  const rows = Array.from({ length: 60 }, (_, i): Part => {
    const [prefix, name, category, basePrice] = ITEMS[i % ITEMS.length]!;
    const size = 1 + Math.floor(i / ITEMS.length);
    const month = 10 + Math.floor(rand() * 3);
    const day = 1 + Math.floor(rand() * 28);
    return {
      id: i + 1,
      code: `${prefix}-${String(1000 + i * 7).padStart(4, '0')}`,
      name,
      category,
      price: Math.round(basePrice * (0.8 + size * 0.35)),
      // 在庫数の空白は「空白」の条件を試す用。
      stock: i % 11 === 5 ? null : Math.floor(rand() * 900),
      arrival: `2026-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
      status: STATUSES[Math.floor(rand() * STATUSES.length)]!,
    };
  });
  return trDeep(lang, rows, EN_WORDS);
};

const columnDefs: GridColumn<Part>[] = [
  // 品番だけ、グリッドの operators に関係なく条件のボタンを出す(列ごとの headerFilter)。
  { key: 'code', title: '品番', width: 130, pinned: 'left', filterType: 'textSet', headerFilter: { operators: true } },
  { key: 'name', title: '品名', width: 150, filterType: 'text' },
  { key: 'category', title: 'カテゴリ', width: 120, filterType: 'set' },
  {
    key: 'price',
    title: '単価',
    width: 130,
    align: 'right',
    filterType: 'numberSet',
    valueFormatter: numberFormatter(),
    editor: { type: 'number' },
  },
  { key: 'stock', title: '在庫数', width: 120, align: 'right', filterType: 'number', editor: { type: 'number' } },
  { key: 'arrival', title: '入荷日', width: 140, filterType: 'dateSet', editor: { type: 'date' } },
  // select / set の列は欄ではなく、選んだ値を出すボタン(押すとフィルター画面)。
  { key: 'status', title: '状態', width: 120, filterType: 'select' },
];

// 単価に「100 未満 または 5000 以上」を入れる(2 つ目の条件。欄で表せないので要約になる)。
const PRICE_TWO_CONDITIONS: ColumnFilterValue = {
  kind: 'numberSet',
  condition: { mode: 'comparison', operator: '<', value: 100 },
  set: null,
  second: { join: 'or', condition: { mode: 'comparison', operator: '>=', value: 5000 } },
};

export function HeaderFiltersDemo() {
  const { lang, t } = useT();
  const grid = useRef<SpreadsheetGridHandle<Part>>(null);
  const [rows, setRows] = useState<Part[]>(() => buildRows(lang));
  const [operators, setOperators] = useState(false);
  const [twoConditions, setTwoConditions] = useState(true);
  const [columnFilters, setColumnFilters] = useState<Record<string, ColumnFilterValue>>({});
  const columns = useMemo(() => trDeep(lang, columnDefs, EN_WORDS), [lang]);

  const applyTwoConditions = () => {
    grid.current?.applyState({ filters: { columnFilters: { ...columnFilters, price: PRICE_TWO_CONDITIONS } } });
  };

  const entries = Object.entries(columnFilters);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <label className="flex items-center gap-1">
          <input type="checkbox" checked={operators} onChange={(event) => setOperators(event.target.checked)} />
          {t('条件のボタン(headerFilters={{ operators: true }})', 'Condition buttons (headerFilters={{ operators: true }})')}
        </label>
        <label className="flex items-center gap-1">
          <input type="checkbox" checked={twoConditions} onChange={(event) => setTwoConditions(event.target.checked)} />
          {t('2 つの条件(filterConditions={2})', 'Two conditions (filterConditions={2})')}
        </label>
        <button type="button" className="rounded-md border px-2 py-1 hover:bg-fd-accent" onClick={applyTwoConditions}>
          {t('単価に 2 つの条件を入れる(applyState)', 'Put two conditions on Unit price (applyState)')}
        </button>
      </div>
      <SpreadsheetGrid
        ref={grid}
        rows={rows}
        onRowsChange={setRows}
        columns={columns}
        localeText={lang === 'en' ? localeTextEn : undefined}
        rowKeyGetter={(row) => row.id}
        height={400}
        theme="class"
        headerFilters={operators ? { operators: true } : true}
        filterConditions={twoConditions ? 2 : 1}
        onFiltersChange={(filters) => setColumnFilters(filters.columnFilters)}
      />
      <div className="text-sm text-fd-muted-foreground">
        {entries.length === 0 ? (
          t(
            '単価の欄に >1000 や 500..2000、入荷日の欄に >=11/1 と打つと、打ち終えて少し後に絞り込みます。表の 1 行目で ↑ を押すと欄へ移ります。',
            'Type >1000 or 500..2000 in the Unit price field, or >=11/1 in the Arrival field, and it filters shortly after you stop typing. Press ↑ on the first row of the grid to move to the field.',
          )
        ) : (
          <>
            <span>{t('列フィルターの記述子(onFiltersChange):', 'Column filter descriptors (onFiltersChange):')}</span>
            <pre className="mt-1 max-h-40 overflow-auto rounded-md border bg-fd-muted p-2 text-xs">
              {entries.map(([key, value]) => `${key}: ${JSON.stringify(value)}`).join('\n')}
            </pre>
          </>
        )}
      </div>
    </div>
  );
}