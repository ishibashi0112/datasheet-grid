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
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';
import '@ishibashi0112/spreadsheet-grid/style.css';
import { useT } from '@/lib/use-lang';
import type { Lang } from '@/lib/i18n';

type Item = { id: number; name: string; origin: string; client: string; memo: string; price: number };

// 言語ごとの言葉(英語版 2026-12-05。英語のページは英語の表で「Osaka」→「Kobe」を試す)。
const WORDS = {
  ja: {
    origins: ['大阪倉庫', '神戸倉庫', '京都倉庫'],
    titles: ['品名', '出荷元', '取引先(読み取り専用)', 'メモ', '単価'],
    names: ['たこ焼き', 'お好み焼きソース', '串カツ', '豚まん', 'きつねうどん', 'ミックスジュース'],
    clients: ['大阪商事', '関西食品', '東京物産', '大阪フーズ'],
    memos: ['大阪の本店から', '冷蔵で大阪へ', '', '大阪・京都の 2 店舗', '午前着', ''],
    osaka: '大阪',
  },
  en: {
    origins: ['Osaka warehouse', 'Kobe warehouse', 'Kyoto warehouse'],
    titles: ['Item', 'Ships from', 'Customer (read-only)', 'Note', 'Unit price'],
    names: ['Takoyaki', 'Okonomiyaki sauce', 'Kushikatsu', 'Pork buns', 'Kitsune udon', 'Mixed juice'],
    clients: ['Osaka Shoji', 'Kansai Foods', 'Tokyo Bussan', 'Osaka Foods'],
    memos: ['From the Osaka main store', 'Chilled, to Osaka', '', '2 stores in Osaka and Kyoto', 'Morning delivery', ''],
    osaka: 'Osaka',
  },
};

const makeData = (lang: Lang) => {
  const words = WORDS[lang];
  const origins = ['osaka', 'kobe', 'kyoto'].map((value, i) => ({ value, label: words.origins[i]! }));
  const [nameTitle, originTitle, clientTitle, memoTitle, priceTitle] = words.titles;
  const columns: GridColumn<Item>[] = [
    { key: 'id', title: 'No.', width: 64, align: 'right', readOnly: true },
    { key: 'name', title: nameTitle!, width: 190 },
    {
      key: 'origin',
      title: originTitle!,
      width: 120,
      editor: { type: 'select', options: origins },
      valueFormatter: ({ value }) => origins.find((option) => option.value === value)?.label ?? '',
    },
    { key: 'client', title: clientTitle!, width: 170, readOnly: true },
    { key: 'memo', title: memoTitle!, width: 200 },
    { key: 'price', title: priceTitle!, width: 90, align: 'right', editor: { type: 'number' }, valueFormatter: numberFormatter() },
  ];
  const items: Item[] = Array.from({ length: 60 }, (_, i) => ({
    id: i + 1,
    name: `${i % 3 === 0 ? `${words.osaka} ` : ''}${words.names[i % words.names.length]}`,
    origin: origins[i % origins.length]!.value,
    client: words.clients[(i * 3) % words.clients.length]!,
    memo: words.memos[i % words.memos.length]!,
    price: 120 + ((i * 37) % 900),
  }));
  return { columns, items };
};
const DATA = { ja: makeData('ja'), en: makeData('en') };

export function FindReplaceDemo() {
  const { lang, t } = useT();
  const gridRef = useRef<SpreadsheetGridHandle<Item>>(null);
  const [items, setItems] = useState<Item[]>(DATA[lang].items);
  const osaka = t('大阪', 'Osaka');
  const [result, setResult] = useState<GridFindReplaceResult | null>(null);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <button
          type="button"
          className="rounded-md border px-2 py-1 hover:bg-fd-accent"
          onClick={() => gridRef.current?.openFind({ query: osaka, replace: true })}
        >
          {t('「大阪」で置換を開く(openFind)', 'Open replace with "Osaka" (openFind)')}
        </button>
        <button
          type="button"
          className="rounded-md border px-2 py-1 hover:bg-fd-accent"
          onClick={() => {
            gridRef.current?.openFind({ query: osaka, replace: true });
            void gridRef.current?.replaceAll(t('神戸', 'Kobe')).then(setResult);
          }}
        >
          {t('「大阪」→「神戸」をすべて置換(replaceAll)', 'Replace all "Osaka" with "Kobe" (replaceAll)')}
        </button>
        <button
          type="button"
          className="rounded-md border px-2 py-1 hover:bg-fd-accent"
          onClick={() => gridRef.current?.undo()}
        >
          {t('元に戻す(undo)', 'Undo (undo)')}
        </button>
      </div>
      <SpreadsheetGrid
        ref={gridRef}
        rows={items}
        onRowsChange={setItems}
        columns={DATA[lang].columns}
        localeText={lang === 'en' ? localeTextEn : undefined}
        rowKeyGetter={(row) => row.id}
        height={360}
        theme="class"
        enableUndoRedo
        trackChanges
        find={{ replace: true }}
      />
      <p className="text-sm text-fd-muted-foreground min-h-5">
        {result
          ? lang === 'en'
            ? `replaceAll: replaced ${result.replaced}, skipped ${result.skipped} that can't be replaced (Customer is read-only; "Kobe warehouse" in Ships from is an option, so it is replaced)`
            : `replaceAll: ${result.replaced} 件を置換、${result.skipped} 件は置換できないため飛ばしました(取引先は読み取り専用、出荷元の「神戸倉庫」は候補にあるので置き換わる)`
          : t(
              'セルをクリックしてから Ctrl+H でも開けます。▸ で置換の段を開け閉めし、「選んだ範囲だけ」は先に 2 つ以上のセルを選んでから',
              'You can also click a cell and press Ctrl+H. ▸ opens and closes the replace row; for "Selection only", select two or more cells first',
            )}
      </p>
    </div>
  );
}