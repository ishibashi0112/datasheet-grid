// S6 の所見の最小再現(?case=clear | inline | scroll | groupclose | trunc)
import { useState } from 'react';
import { SpreadsheetGrid, type GridColumn, type GridColumnGroup, type GridSelectEditorOption } from '@ishibashi0112/spreadsheet-grid';

const CASE = new URLSearchParams(location.search).get('case') ?? 'clear';
type Row = { id: number; a: string; b: string; txt: string; free: string };

const UNITS: GridSelectEditorOption[] = ['個', 'm', '本'].map((u) => ({ value: u, label: u }));
const ITEMS = Array.from({ length: 50000 }, (_, i) => ({ code: `P-${String(i + 1).padStart(6, '0')}`, name: `部品 ${i + 1}`, spec: `規格 ${i % 97}` }));
const STABLE_OPTIONS: GridSelectEditorOption[] = ITEMS.map((p) => ({ value: p.code, label: p.name, description: p.spec }));
const SMALL: GridSelectEditorOption[] = Array.from({ length: 20 }, (_, i) => ({ value: `v${i}`, label: `候補 ${i}` }));
const LONG: GridSelectEditorOption[] = [
  { value: 'x1', label: '六角穴付きボルト M10×25', description: 'SUS304 三価クロメート' },
  { value: 'x2', label: '六角穴付きボルト M10×40', description: 'SUS304 三価クロメート' },
  { value: 'x3', label: '六角穴付きボルト M12×25', description: 'SUS304 三価クロメート' },
];

declare global { interface Window { __rows?: Row[]; __renders?: number } }

export function App() {
  const [rows, setRows] = useState<Row[]>(() =>
    Array.from({ length: CASE === 'scroll' ? 300 : 6 }, (_, i) => ({ id: i + 1, a: ['m', '本', '袋', '個', 'm', '本'][i % 6]!, b: CASE === 'group' ? (i < 3 ? 'A' : 'B') : CASE === 'duplabel' ? `P-${(i % 3) + 1}` : 'v1', txt: 'もと', free: 'm' })),
  );
  const [tick, setTick] = useState(0);
  window.__rows = rows;
  window.__renders = (window.__renders ?? 0) + 1;

  let columns: GridColumn<Row>[];
  let columnGroups: GridColumnGroup[] | undefined;
  if (CASE === 'clear') {
    columns = [
      { key: 'a', title: '単位(自由入力)', width: 140, editor: { type: 'select', options: UNITS, allowFreeText: true } },
      { key: 'b', title: '検索だけ', width: 140, editor: { type: 'select', options: SMALL, search: true } },
      { key: 'txt', title: '文字', width: 140 },
    ];
  } else if (CASE === 'big') {
    // search の無い select に 50,000 件(1.6.0 と比べる)
    columns = [
      { key: 'a', title: '部品', width: 240, editor: { type: 'select', options: STABLE_OPTIONS } },
      { key: 'txt', title: '文字', width: 140 },
    ];
  } else if (CASE === 'duplabel') {
    // 同じ名前で規格だけ違う部品(description で見分ける)
    const DUP: GridSelectEditorOption[] = [
      { value: 'P-1', label: '六角ボルト M8×20', description: 'SS400' },
      { value: 'P-2', label: '六角ボルト M8×20', description: 'SUS304' },
      { value: 'P-3', label: '六角ボルト M8×20', description: 'SCM435' },
    ];
    columns = [
      { key: 'b', title: '部品', width: 200, editor: { type: 'select', options: DUP, search: true, clipboard: 'label' } as never, valueFormatter: ({ value }) => DUP.find((o) => o.value === value)?.label ?? '' },
      { key: 'txt', title: '文字', width: 140 },
    ];
  } else if (CASE === 'group') {
    columns = [
      { key: 'b', title: '製品', width: 120, rowGroup: true },
      { key: 'txt', title: '文字', width: 140 },
    ];
  } else if (CASE === 'fn' || CASE === 'fnsame') {
    columns = [
      {
        key: 'a',
        title: '部品',
        width: 240,
        editor: {
          type: 'select',
          // 行ごとの候補(fn: 行で絞った新しい配列 / fnsame: いつも同じ配列)
          options: CASE === 'fn' ? (row: Row) => STABLE_OPTIONS.filter((o) => o.description !== `規格 ${row.id}`) : () => STABLE_OPTIONS,
          search: true,
        },
      },
      { key: 'txt', title: '文字', width: 140 },
    ];
  } else if (CASE === 'inline' || CASE === 'stable') {
    columns = [
      {
        key: 'a',
        title: '部品',
        width: 240,
        editor: {
          type: 'select',
          // inline: ガイドの例のように、列の定義の中で map する(描くたびに新しい配列)
          options: CASE === 'inline' ? ITEMS.map((p) => ({ value: p.code, label: p.name, description: p.spec })) : STABLE_OPTIONS,
          search: true,
        },
      },
      { key: 'txt', title: '文字', width: 140 },
    ];
  } else if (CASE === 'scroll') {
    columns = [
      { key: 'b', title: '選択(検索なし)', width: 160, editor: { type: 'select', options: SMALL } },
      { key: 'a', title: '検索', width: 160, editor: { type: 'select', options: SMALL, search: true } as never },
      { key: 'txt', title: '文字', width: 140 },
    ];
  } else if (CASE === 'groupclose') {
    columns = [
      { key: 'b', title: '残る列', width: 120, editor: { type: 'select', options: SMALL } },
      { key: 'txt', title: '文字', width: 140 },
      { key: 'free', title: '自由入力', width: 140, editor: { type: 'select', options: UNITS, allowFreeText: true } as never },
      { key: 'a', title: '外', width: 100 },
    ];
    columnGroups = [{ key: 'g', title: 'グループ', collapsible: { keep: ['b'] }, children: ['b', 'txt', 'free'] }];
  } else {
    columns = [{ key: 'b', title: '部品', width: 200, editor: { type: 'select', options: LONG, search: true } as never, valueFormatter: ({ value }) => LONG.find((o) => o.value === value)?.label ?? '' }];
  }

  return (
    <div style={{ padding: 16, fontFamily: 'sans-serif' }}>
      <div style={{ marginBottom: 8 }}>
        <button data-testid="rerender" onClick={() => setTick(tick + 1)}>再描画 {tick}</button>
        <input data-testid="outside" placeholder="外" />
      </div>
      <SpreadsheetGrid rows={rows} onRowsChange={setRows} columns={columns} columnGroups={columnGroups} rowKeyGetter={(r) => r.id} height={CASE === 'scroll' ? 400 : 300} />
    </div>
  );
}
