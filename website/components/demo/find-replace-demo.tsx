'use client';

// 検索と置換のデモ: find={{ replace: true }}。グリッドをクリックしてから Ctrl+H(置換の段も開く)/ Ctrl+F(閉じた形)、
//   またはボタン(openFind({ replace: true }))。出荷元は選択の列(候補の名前に置き換わるときだけ書く)、取引先は読み取り専用、
//   単価は数値の列(どちらも飛ばす)。replaceAll の結果と元に戻すを下に出す。
import { useRef, useState } from 'react';
import {
  SpreadsheetGrid,
  numberFormatter,
  type GridColumn,
  type GridFindReplaceResult,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid';
import '@ishibashi0112/spreadsheet-grid/style.css';

type Item = { id: number; name: string; origin: string; client: string; memo: string; price: number };

const ORIGINS = [
  { value: 'osaka', label: '大阪倉庫' },
  { value: 'kobe', label: '神戸倉庫' },
  { value: 'kyoto', label: '京都倉庫' },
];

const columns: GridColumn<Item>[] = [
  { key: 'id', title: 'No.', width: 64, align: 'right', readOnly: true },
  { key: 'name', title: '品名', width: 190 },
  {
    key: 'origin',
    title: '出荷元',
    width: 120,
    editor: { type: 'select', options: ORIGINS },
    valueFormatter: ({ value }) => ORIGINS.find((option) => option.value === value)?.label ?? '',
  },
  { key: 'client', title: '取引先(読み取り専用)', width: 170, readOnly: true },
  { key: 'memo', title: 'メモ', width: 200 },
  { key: 'price', title: '単価', width: 90, align: 'right', editor: { type: 'number' }, valueFormatter: numberFormatter() },
];

const NAMES = ['たこ焼き', 'お好み焼きソース', '串カツ', '豚まん', 'きつねうどん', 'ミックスジュース'];
const CLIENTS = ['大阪商事', '関西食品', '東京物産', '大阪フーズ'];
const MEMOS = ['大阪の本店から', '冷蔵で大阪へ', '', '大阪・京都の 2 店舗', '午前着', ''];

const initialItems: Item[] = Array.from({ length: 60 }, (_, i) => ({
  id: i + 1,
  name: `${i % 3 === 0 ? '大阪 ' : ''}${NAMES[i % NAMES.length]}`,
  origin: ORIGINS[i % ORIGINS.length]!.value,
  client: CLIENTS[(i * 3) % CLIENTS.length]!,
  memo: MEMOS[i % MEMOS.length]!,
  price: 120 + ((i * 37) % 900),
}));

export function FindReplaceDemo() {
  const gridRef = useRef<SpreadsheetGridHandle<Item>>(null);
  const [items, setItems] = useState<Item[]>(initialItems);
  const [result, setResult] = useState<GridFindReplaceResult | null>(null);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <button
          type="button"
          className="rounded-md border px-2 py-1 hover:bg-fd-accent"
          onClick={() => gridRef.current?.openFind({ query: '大阪', replace: true })}
        >
          「大阪」で置換を開く(openFind)
        </button>
        <button
          type="button"
          className="rounded-md border px-2 py-1 hover:bg-fd-accent"
          onClick={() => {
            gridRef.current?.openFind({ query: '大阪', replace: true });
            void gridRef.current?.replaceAll('神戸').then(setResult);
          }}
        >
          「大阪」→「神戸」をすべて置換(replaceAll)
        </button>
        <button
          type="button"
          className="rounded-md border px-2 py-1 hover:bg-fd-accent"
          onClick={() => gridRef.current?.undo()}
        >
          元に戻す(undo)
        </button>
      </div>
      <SpreadsheetGrid
        ref={gridRef}
        rows={items}
        onRowsChange={setItems}
        columns={columns}
        rowKeyGetter={(row) => row.id}
        height={360}
        theme="class"
        enableUndoRedo
        trackChanges
        find={{ replace: true }}
      />
      <p className="text-sm text-fd-muted-foreground min-h-5">
        {result
          ? `replaceAll: ${result.replaced} 件を置換、${result.skipped} 件は置換できないため飛ばしました(取引先は読み取り専用、出荷元の「神戸倉庫」は候補にあるので置き換わる)`
          : 'セルをクリックしてから Ctrl+H でも開けます。▸ で置換の段を開け閉めし、「選んだ範囲だけ」は先に 2 つ以上のセルを選んでから'}
      </p>
    </div>
  );
}