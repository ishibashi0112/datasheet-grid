'use client';

// ダイアログの中のグリッド(popupContainer)のデモ: 素の <dialog> を showModal() で開き、その中のグリッドで列メニュー /
// 列フィルター / select の候補 / 右クリックメニューを使う。'body' にすると、ポップアップがダイアログ(トップレイヤー)の
// 後ろに隠れて見えない(1.0.2 までの動き)。
import { useRef, useState } from 'react';
import {
  SpreadsheetGrid,
  type GridColumn,
  type GridPopupContainer,
} from '@ishibashi0112/spreadsheet-grid';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';
import '@ishibashi0112/spreadsheet-grid/style.css';
import { useT } from '@/lib/use-lang';
import type { Lang } from '@/lib/i18n';

type Row = { id: number; customer: string; region: string; amount: number };

const REGIONS = ['east', 'west', 'north', 'south'];
// 言語ごとの言葉(英語版 2026-12-05)。
const WORDS = {
  ja: { regions: { east: '東日本', west: '西日本', north: '北海道', south: '九州' } as Record<string, string>, titles: ['顧客', '地域', '取引額'], customer: '顧客' },
  en: { regions: { east: 'East', west: 'West', north: 'Hokkaido', south: 'Kyushu' } as Record<string, string>, titles: ['Customer', 'Region', 'Amount'], customer: 'Customer' },
};

const makeData = (lang: Lang) => {
  const { regions: REGION_LABELS, titles, customer } = WORDS[lang];
  const columns: GridColumn<Row>[] = [
  { key: 'customer', title: titles[0]!, width: 180, editable: true, filterType: 'text' },
  {
    key: 'region',
    title: titles[1]!,
    width: 120,
    editable: true,
    editor: { type: 'select', options: REGIONS.map((value) => ({ value, label: REGION_LABELS[value] ?? value })) },
    valueFormatter: ({ value }) => REGION_LABELS[String(value)] ?? String(value ?? ''),
    filterType: 'set',
  },
  {
    key: 'amount',
    title: titles[2]!,
    width: 130,
    align: 'right',
    editable: true,
    editor: { type: 'number', min: 0 },
    filterType: 'number',
  },
];
  const initialRows: Row[] = Array.from({ length: 40 }, (_, index) => ({
    id: index + 1,
    customer: `${customer} ${String(index + 1).padStart(3, '0')}`,
    region: REGIONS[index % REGIONS.length] ?? 'east',
    amount: ((index * 7919) % 90 + 10) * 1000,
  }));
  return { columns, initialRows };
};
const DATA = { ja: makeData('ja'), en: makeData('en') };

export function DialogDemo() {
  const { lang, t } = useT();
  const { columns, initialRows } = DATA[lang];
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [rows, setRows] = useState<Row[]>(initialRows);
  const [container, setContainer] = useState<GridPopupContainer>('auto');
  const [picked, setPicked] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <button
          type="button"
          className="rounded-md border border-fd-border bg-fd-secondary px-3 py-1.5 font-medium hover:bg-fd-accent"
          onClick={() => dialogRef.current?.showModal()}
        >
          {t('ダイアログで開く', 'Open in a dialog')}
        </button>
        <fieldset className="flex items-center gap-3">
          <legend className="sr-only">popupContainer</legend>
          {(['auto', 'body'] as const).map((value) => (
            <label key={value} className="flex items-center gap-1">
              <input type="radio" name="dialog-demo-container" checked={container === value} onChange={() => setContainer(value)} />
              <code>popupContainer=&quot;{value}&quot;</code>
            </label>
          ))}
        </fieldset>
        {picked ? <span className="text-fd-muted-foreground">{t('選んだ顧客', 'Picked customer')}: {picked}</span> : null}
      </div>
      <dialog
        ref={dialogRef}
        className="w-[min(640px,92vw)] rounded-lg border border-fd-border bg-fd-background p-4 text-fd-foreground shadow-xl backdrop:bg-black/40"
      >
        <div className="mb-3 flex items-center justify-between">
          <strong>{t('顧客を選ぶ', 'Pick a customer')}</strong>
          <button type="button" className="rounded px-2 py-1 text-sm hover:bg-fd-accent" onClick={() => dialogRef.current?.close()}>
            {t('閉じる', 'Close')}
          </button>
        </div>
        <SpreadsheetGrid
          rows={rows}
          columns={columns}
          localeText={lang === 'en' ? localeTextEn : undefined}
          onRowsChange={setRows}
          rowKeyGetter={(row) => row.id}
          height={300}
          theme="class"
          popupContainer={container}
          enableContextMenu
          getContextMenuItems={({ target }) =>
            target.type === 'cell'
              ? [
                  {
                    label: t('この顧客を選ぶ', 'Pick this customer'),
                    onSelect: () => {
                      setPicked(target.row.customer);
                      dialogRef.current?.close();
                    },
                  },
                ]
              : []
          }
        />
        <p className="mt-2 text-xs text-fd-muted-foreground">
          {t('列見出しの ⋮・「地域」のセルのダブルクリック・右クリックで、ポップアップがダイアログの中に出ます。', 'The column header ⋮, a double-click on a Region cell and a right-click all open their popups inside the dialog.')}
        </p>
      </dialog>
    </div>
  );
}