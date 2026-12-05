'use client';

// テーマ / 密度のデモ: theme(class / light / dark / auto。class はサイトのライト / ダークに付いてくる)と density(standard / compact / comfortable)を
// その場で切り替えられる。
import { useState } from 'react';
import {
  SpreadsheetGrid,
  type GridColumn,
  type GridDensity,
  type GridTheme,
} from '@ishibashi0112/spreadsheet-grid';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';
import '@ishibashi0112/spreadsheet-grid/style.css';
import { trDeep } from '@/lib/demo-text';
import { useT } from '@/lib/use-lang';

type Row = { id: number; name: string; qty: number; status: string };

const columns: GridColumn<Row>[] = [
  { key: 'name', title: '品目', width: 180, filterType: 'text' },
  { key: 'qty', title: '数量', width: 110, align: 'right', editable: true, editor: { type: 'number' } },
  { key: 'status', title: '状態', width: 120, filterType: 'set' },
];

const initialRows: Row[] = [
  { id: 1, name: 'ボルト M6', qty: 120, status: '有効' },
  { id: 2, name: 'ナット M6', qty: 80, status: '有効' },
  { id: 3, name: 'ワッシャー', qty: 300, status: '停止' },
  { id: 4, name: 'アングル材', qty: 12, status: '有効' },
  { id: 5, name: 'リベット', qty: 500, status: '廃番' },
];

// 追加(英語版): このデモの言葉の英語。英語のページでは行と列定義を trDeep で英語にする。
const EN_WORDS: Record<string, string> = {
  '品目': 'Item',
  '数量': 'Qty',
  '状態': 'Status',
  'ボルト M6': 'Bolt M6',
  'ナット M6': 'Nut M6',
  'ワッシャー': 'Washer',
  'アングル材': 'Angle bar',
  'リベット': 'Rivet',
  '有効': 'Active',
  '停止': 'Paused',
  '廃番': 'Discontinued',
};

const selectClass =
  'rounded-md border bg-transparent px-2 py-1 text-sm';

export function ThemingDemo() {
  const { lang } = useT();
  const [rows, setRows] = useState<Row[]>(() => trDeep(lang, initialRows, EN_WORDS));
  const [theme, setTheme] = useState<GridTheme>('class');
  const [density, setDensity] = useState<GridDensity>('standard');

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <label className="flex items-center gap-1">
          theme:
          <select
            className={selectClass}
            value={theme}
            onChange={(e) => setTheme(e.target.value as GridTheme)}
          >
            <option value="class">class</option>
            <option value="auto">auto</option>
            <option value="light">light</option>
            <option value="dark">dark</option>
          </select>
        </label>
        <label className="flex items-center gap-1">
          density:
          <select
            className={selectClass}
            value={density}
            onChange={(e) => setDensity(e.target.value as GridDensity)}
          >
            <option value="standard">standard</option>
            <option value="compact">compact</option>
            <option value="comfortable">comfortable</option>
          </select>
        </label>
      </div>
      <SpreadsheetGrid
        rows={rows}
        columns={trDeep(lang, columns, EN_WORDS)}
        localeText={lang === 'en' ? localeTextEn : undefined}
        onRowsChange={setRows}
        rowKeyGetter={(row) => row.id}
        height={300}
        theme={theme}
        density={density}
      />
    </div>
  );
}