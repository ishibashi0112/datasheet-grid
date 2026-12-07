'use client';

// 右クリックの標準の項目のデモ: enableContextMenu="standard"(切り取り・コピー・貼り付け・行の挿入と削除・内容を消す・メモ・
//   この値で絞り込む・並び替え)(1.18.0)。部品の在庫表で、行の挿入は createRow の行を足す。「自分の項目も出す」は
//   getContextMenuItems で params.defaultItems を広げて「行を複製」を足す。「読み取り専用」は書き換える項目が消えるのを見せる。
import { useMemo, useRef, useState } from 'react';
import {
  SpreadsheetGrid,
  numberFormatter,
  type GridCellNote,
  type GridColumn,
  type GridContextMenuParams,
} from '@ishibashi0112/spreadsheet-grid';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';
import '@ishibashi0112/spreadsheet-grid/style.css';
import { trDeep } from '@/lib/demo-text';
import { useT } from '@/lib/use-lang';
import type { Lang } from '@/lib/i18n';

type Part = { id: number; code: string; name: string; category: string; qty: number | null; price: number | null };

const ITEMS: [string, string, string, number, number][] = [
  ['BT-1020', '六角ボルト', '締結部品', 1200, 18],
  ['NT-1030', 'ナット', '締結部品', 860, 6],
  ['WS-1040', '平座金', '締結部品', 2400, 4],
  ['BR-2010', 'ベアリング', '機械部品', 64, 1280],
  ['SP-2020', 'スプロケット', '機械部品', 18, 3600],
  ['RL-2030', 'ローラー', '機械部品', 40, 2450],
  ['RY-3010', 'リレー', '電子部品', 120, 980],
  ['TB-3020', '端子台', '電材', 300, 640],
  ['PS-3030', '電源ユニット', '電子部品', 12, 18500],
  ['CB-3040', 'ケーブル', '電材', 500, 320],
  ['BX-4010', '梱包箱', '梱包材', 900, 85],
  ['CU-4020', '緩衝材', '梱包材', 1500, 40],
];

const EN_WORDS: Record<string, string> = {
  六角ボルト: 'Hex bolt',
  平座金: 'Flat washer',
  締結部品: 'Fasteners',
  機械部品: 'Machine parts',
  電子部品: 'Electronics',
  電材: 'Electrical',
  梱包材: 'Packing',
};

const buildRows = (lang: Lang): Part[] =>
  trDeep(
    lang,
    ITEMS.map(([code, name, category, qty, price], i) => ({ id: i + 1, code, name, category, qty, price })),
    EN_WORDS,
  );

const columnDefs: GridColumn<Part>[] = [
  { key: 'code', title: '品番', width: 120, filterType: 'text', editor: { type: 'text' } },
  { key: 'name', title: '品名', width: 150, filterType: 'text', editor: { type: 'text' } },
  { key: 'category', title: 'カテゴリ', width: 130, filterType: 'set', editor: { type: 'text' } },
  { key: 'qty', title: '在庫数', width: 110, align: 'right', filterType: 'number', editor: { type: 'number' }, valueFormatter: numberFormatter() },
  { key: 'price', title: '単価', width: 110, align: 'right', filterType: 'number', editor: { type: 'number' }, valueFormatter: numberFormatter() },
];

export function StandardContextMenuDemo() {
  const { lang, t } = useT();
  const [rows, setRows] = useState<Part[]>(() => buildRows(lang));
  const [notes, setNotes] = useState<GridCellNote[]>(() => [
    { rowKey: 4, columnKey: 'qty', text: t('来週 100 個入荷予定', '100 more arriving next week') },
  ]);
  const [ownItems, setOwnItems] = useState(false);
  const [readOnly, setReadOnly] = useState(false);
  const columns = useMemo(() => trDeep(lang, columnDefs, EN_WORDS), [lang]);
  // 次の行の ID(行の挿入は 1 回に何行も作るので、state ではなく ref で数える)。
  const nextId = useRef(ITEMS.length + 1);

  // 足す行(上に / 下に行を挿入)。品番は空のまま、数は 0。
  const createRow = (): Part => ({ id: nextId.current++, code: '', name: '', category: '', qty: 0, price: null });

  const getContextMenuItems = (params: GridContextMenuParams<Part>) => [
    ...(params.defaultItems ?? []),
    'separator' as const,
    {
      label: t('行を複製', 'Duplicate row'),
      onSelect: () => {
        const source = params.target.row;
        const id = nextId.current++;
        setRows((current) => {
          const index = current.findIndex((row) => row.id === source.id);
          return [...current.slice(0, index + 1), { ...source, id }, ...current.slice(index + 1)];
        });
      },
    },
  ];

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <label className="flex items-center gap-1">
          <input type="checkbox" checked={ownItems} onChange={(event) => setOwnItems(event.target.checked)} />
          {t('自分の項目も出す(params.defaultItems を広げる)', 'Show my own item too (spread params.defaultItems)')}
        </label>
        <label className="flex items-center gap-1">
          <input type="checkbox" checked={readOnly} onChange={(event) => setReadOnly(event.target.checked)} />
          {t('読み取り専用(readOnly)', 'Read-only (readOnly)')}
        </label>
      </div>
      <SpreadsheetGrid
        rows={rows}
        onRowsChange={setRows}
        columns={columns}
        localeText={lang === 'en' ? localeTextEn : undefined}
        rowKeyGetter={(row) => row.id}
        createRow={createRow}
        height={360}
        theme="class"
        readOnly={readOnly}
        enableContextMenu="standard"
        getContextMenuItems={ownItems && !readOnly ? getContextMenuItems : undefined}
        cellNotes={notes}
        onCellNotesChange={(next) => setNotes(next)}
      />
      <p className="text-sm text-fd-muted-foreground">
        {t(
          `${rows.length} 行・メモ ${notes.length} 件。セルや行番号を右クリックしてください(キーボードではアクティブセルで Shift+F10)。`,
          `${rows.length} rows, ${notes.length} notes. Right-click a cell or a row number (from the keyboard, Shift+F10 on the active cell).`,
        )}
      </p>
    </div>
  );
}