'use client';

// 差分の表示のデモ: trackChanges={{ baseline }}。11 月の在庫表(baseline)と 12 月の在庫表(今の rows)を比べ、変更のセル(黄)・
//   追加の行(緑)・削除の行(赤 + 取り消し線。showRemoved)を色で出す。下部バーの件数と ▲ ▼、ハンドルの goToNextChange /
//   goToPrevChange、changedOnly / showOriginal の切り替え、「12 月を基準にする」(baseline を今の行へ)。
import { useRef, useState } from 'react';
import {
  SpreadsheetGrid,
  numberFormatter,
  type GridColumn,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';
import '@ishibashi0112/spreadsheet-grid/style.css';
import { useT } from '@/lib/use-lang';
import type { Lang } from '@/lib/i18n';

type Stock = { code: string; name: string; warehouse: string; qty: number; price: number };

// 言語ごとの言葉(英語版 2026-12-05)。
const WORDS = {
  ja: {
    warehouses: ['大阪', '神戸', '京都'],
    titles: ['品番', '品名', '倉庫', '在庫', '単価'],
    names: ['六角ボルト M8', 'ナット M8', '平座金 8', 'ばね座金 8', '蝶ボルト M6', '寸切りボルト', 'アンカー', '丸ピン', 'リベット', '止め輪'],
    added: ['ステンレスボルト M8', '袋ナット M6'],
  },
  en: {
    warehouses: ['Osaka', 'Kobe', 'Kyoto'],
    titles: ['Code', 'Item', 'Warehouse', 'Stock', 'Unit price'],
    names: ['Hex bolt M8', 'Nut M8', 'Flat washer 8', 'Spring washer 8', 'Wing bolt M6', 'Threaded rod', 'Anchor', 'Dowel pin', 'Rivet', 'Retaining ring'],
    added: ['Stainless bolt M8', 'Cap nut M6'],
  },
};

const makeData = (lang: Lang) => {
  const words = WORDS[lang];
  const warehouses = ['osaka', 'kobe', 'kyoto'].map((value, i) => ({ value, label: words.warehouses[i]! }));
  const [codeTitle, nameTitle, warehouseTitle, qtyTitle, priceTitle] = words.titles;
  const columns: GridColumn<Stock>[] = [
    { key: 'code', title: codeTitle!, width: 90, readOnly: true },
    { key: 'name', title: nameTitle!, width: 170 },
    {
      key: 'warehouse',
      title: warehouseTitle!,
      width: 90,
      editor: { type: 'select', options: warehouses },
      valueFormatter: ({ value }) => warehouses.find((option) => option.value === value)?.label ?? '',
    },
    { key: 'qty', title: qtyTitle!, width: 90, align: 'right', editor: { type: 'number' }, valueFormatter: numberFormatter() },
    { key: 'price', title: priceTitle!, width: 100, align: 'right', editor: { type: 'number' }, valueFormatter: numberFormatter() },
  ];
  const names = words.names;
  const november: Stock[] = Array.from({ length: 30 }, (_, i) => ({
    code: `P-${String(i + 1).padStart(3, '0')}`,
    name: `${names[i % names.length]}${i >= names.length ? ` ${Math.floor(i / names.length) + 1}` : ''}`,
    warehouse: warehouses[i % warehouses.length]!.value,
    qty: 40 + ((i * 53) % 400),
    price: 30 + ((i * 17) % 180),
  }));
  // 12 月: 在庫と単価をいくつか変え、3 行を消し(P-004 / P-013 / P-022)、2 行を足した。
  const initialDecember = (): Stock[] => {
    const rows = november
      .filter((row) => !['P-004', 'P-013', 'P-022'].includes(row.code))
      .map((row, i) => (i % 5 === 1 ? { ...row, qty: row.qty - 25 } : i % 7 === 3 ? { ...row, price: row.price + 10 } : row));
    rows.splice(8, 0, { code: 'P-031', name: words.added[0]!, warehouse: 'kobe', qty: 120, price: 95 });
    rows.push({ code: 'P-032', name: words.added[1]!, warehouse: 'osaka', qty: 300, price: 22 });
    return rows;
  };
  return { columns, november, initialDecember };
};
const DATA = { ja: makeData('ja'), en: makeData('en') };

export function DiffViewDemo() {
  const { lang, t } = useT();
  const { columns, november, initialDecember } = DATA[lang];
  const gridRef = useRef<SpreadsheetGridHandle<Stock>>(null);
  const [rows, setRows] = useState<Stock[]>(initialDecember);
  const [baseline, setBaseline] = useState<Stock[]>(november);
  const [showRemoved, setShowRemoved] = useState(true);
  const [changedOnly, setChangedOnly] = useState(false);
  const [showOriginal, setShowOriginal] = useState(false);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <label className="flex items-center gap-1">
          <input type="checkbox" checked={showRemoved} onChange={(event) => setShowRemoved(event.target.checked)} />
          {t('削除の行も出す(showRemoved)', 'Show removed rows too (showRemoved)')}
        </label>
        <label className="flex items-center gap-1">
          <input type="checkbox" checked={changedOnly} onChange={(event) => setChangedOnly(event.target.checked)} />
          {t('変更のある行だけ(changedOnly)', 'Changed rows only (changedOnly)')}
        </label>
        <label className="flex items-center gap-1">
          <input type="checkbox" checked={showOriginal} onChange={(event) => setShowOriginal(event.target.checked)} />
          {t('前の値も出す(showOriginal)', 'Show the previous values too (showOriginal)')}
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <button type="button" className="rounded-md border px-2 py-1 hover:bg-fd-accent" onClick={() => gridRef.current?.goToPrevChange()}>
          {t('前の変更へ(goToPrevChange)', 'Previous change (goToPrevChange)')}
        </button>
        <button type="button" className="rounded-md border px-2 py-1 hover:bg-fd-accent" onClick={() => gridRef.current?.goToNextChange()}>
          {t('次の変更へ(goToNextChange)', 'Next change (goToNextChange)')}
        </button>
        <button type="button" className="rounded-md border px-2 py-1 hover:bg-fd-accent" onClick={() => setBaseline(rows)}>
          {t('12 月を基準にする(baseline を今の行へ)', 'Use December as the baseline (baseline = current rows)')}
        </button>
        <button
          type="button"
          className="rounded-md border px-2 py-1 hover:bg-fd-accent"
          onClick={() => {
            setRows(initialDecember());
            setBaseline(november);
          }}
        >
          {t('最初に戻す', 'Start over')}
        </button>
      </div>
      <SpreadsheetGrid
        ref={gridRef}
        rows={rows}
        onRowsChange={setRows}
        columns={columns}
        localeText={lang === 'en' ? localeTextEn : undefined}
        rowKeyGetter={(row) => row.code}
        height={380}
        theme="class"
        enableUndoRedo
        trackChanges={{ baseline, showRemoved, changedOnly, showOriginal }}
      />
      <p className="text-sm text-fd-muted-foreground">
        {t('セルを直すと黄色になり、11 月の値へ打ち直すと消えます。黄色のセルにポインタを乗せると 11 月の値が出ます。下のバーの ▲ ▼ でも変更を順に回れます。', 'Edit a cell and it turns yellow; type the November value back and it clears. Hover a yellow cell to see the November value. The ▲ ▼ in the bar below also step through the changes.')}
      </p>
    </div>
  );
}
