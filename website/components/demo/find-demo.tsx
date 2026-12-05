'use client';

// セル内検索のデモ: グリッドをクリックしてから Ctrl/Cmd+F、またはボタン(openFind)で右上の検索バーを開く。
//   onFindChange の通知(件数 / 現在位置)を下に出す。
import { useMemo, useRef, useState } from 'react';
import {
  SpreadsheetGrid,
  numberFormatter,
  type FindChangeParams,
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
  name: string;
  maker: string;
  location: string;
  qty: number;
};

const NAMES = ['六角ボルト', 'ナイロンナット', '平座金', 'ばね座金', '止め輪', 'ピン', 'ブッシュ', 'ベアリング'];
const SIZES = ['M3', 'M4', 'M5', 'M6', 'M8', 'M10'];
const MAKERS = ['東邦精工', '北辰工業', '南海金属', '西部製作所'];
const LOCATIONS = ['A棚', 'B棚', 'C棚', '倉庫2F'];

const columns: GridColumn<Part>[] = [
  { key: 'id', title: 'No.', width: 70, align: 'right', readOnly: true },
  { key: 'name', title: '品名', width: 200 },
  { key: 'maker', title: 'メーカー', width: 130 },
  { key: 'location', title: '保管場所', width: 100 },
  { key: 'qty', title: '在庫数', width: 100, align: 'right', valueFormatter: numberFormatter() },
];

// 追加(英語版): このデモの言葉の英語。英語のページでは行と列定義を trDeep で英語にする。
const EN_WORDS: Record<string, string> = {
  '六角ボルト': 'Hex bolt',
  'ナイロンナット': 'Nylon nut',
  '平座金': 'Flat washer',
  'ばね座金': 'Spring washer',
  '止め輪': 'Retaining ring',
  'ピン': 'Pin',
  'ブッシュ': 'Bushing',
  'ベアリング': 'Bearing',
  '東邦精工': 'Toho Seiko',
  '北辰工業': 'Hokushin Kogyo',
  '南海金属': 'Nankai Kinzoku',
  '西部製作所': 'Seibu Works',
  'A棚': 'Shelf A',
  'B棚': 'Shelf B',
  'C棚': 'Shelf C',
  '倉庫2F': 'Warehouse 2F',
  '品名': 'Item',
  'メーカー': 'Maker',
  '保管場所': 'Location',
  '在庫数': 'Stock',
};

function buildParts(count: number, lang: Lang): Part[] {
  const w = (text: string | undefined) => trDeep(lang, text ?? '', EN_WORDS);
  const parts: Part[] = [];
  for (let i = 0; i < count; i++) {
    parts.push({
      id: i + 1,
      name: `${w(NAMES[i % NAMES.length])} ${SIZES[(i * 7) % SIZES.length]}`,
      maker: w(MAKERS[(i * 3) % MAKERS.length]),
      location: w(LOCATIONS[(i * 5) % LOCATIONS.length]),
      qty: (i * 37) % 900,
    });
  }
  return parts;
}

export function FindDemo() {
  const { lang, t } = useT();
  const gridRef = useRef<SpreadsheetGridHandle<Part>>(null);
  const initialParts = useMemo(() => buildParts(2_000, lang), [lang]);
  const [parts, setParts] = useState<Part[]>(initialParts);
  const [status, setStatus] = useState<FindChangeParams | null>(null);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <button
          type="button"
          className="rounded-md border px-2 py-1 hover:bg-fd-accent"
          onClick={() => gridRef.current?.openFind('M8')}
        >
          {t('「M8」で検索を開く(openFind)', 'Open find with "M8" (openFind)')}
        </button>
        <button
          type="button"
          className="rounded-md border px-2 py-1 hover:bg-fd-accent"
          onClick={() => gridRef.current?.findPrev()}
        >
          {t('前へ(findPrev)', 'Previous (findPrev)')}
        </button>
        <button
          type="button"
          className="rounded-md border px-2 py-1 hover:bg-fd-accent"
          onClick={() => gridRef.current?.findNext()}
        >
          {t('次へ(findNext)', 'Next (findNext)')}
        </button>
        <button
          type="button"
          className="rounded-md border px-2 py-1 hover:bg-fd-accent"
          onClick={() => gridRef.current?.closeFind()}
        >
          {t('閉じる(closeFind)', 'Close (closeFind)')}
        </button>
      </div>
      <SpreadsheetGrid
        ref={gridRef}
        rows={parts}
        onRowsChange={setParts}
        columns={trDeep(lang, columns, EN_WORDS)}
        localeText={lang === 'en' ? localeTextEn : undefined}
        rowKeyGetter={(row) => row.id}
        height={380}
        theme="class"
        find
        onFindChange={setStatus}
      />
      <p className="text-sm text-fd-muted-foreground min-h-5">
        {status && status.open
          ? lang === 'en'
            ? `onFindChange: "${status.query}" ${status.matchCount} matches${
                status.currentIndex === null ? '' : ` (#${status.currentIndex + 1})`
              }`
            : `onFindChange: 「${status.query}」 ${status.matchCount} 件${
                status.currentIndex === null ? '' : `(${status.currentIndex + 1} 件目)`
              }`
          : t('グリッドのセルをクリックしてから Ctrl/Cmd+F でも開けます(2,000 行)', 'You can also click a grid cell and press Ctrl/Cmd+F (2,000 rows)')}
      </p>
    </div>
  );
}
