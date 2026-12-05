'use client';

// コンテキストメニュー(enableContextMenu / getContextMenuItems)のデモ:
// セル/行NO の右クリックに、行複製・行削除などの独自メニューを出す。
// ライブラリは既定項目を持たない完全カスタム設計。
import { useState } from 'react';
import {
  SpreadsheetGrid,
  type GridColumn,
} from '@ishibashi0112/spreadsheet-grid';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';
import '@ishibashi0112/spreadsheet-grid/style.css';
import { trDeep } from '@/lib/demo-text';
import { useT } from '@/lib/use-lang';

type Row = { id: number; name: string; qty: number };

const columns: GridColumn<Row>[] = [
  { key: 'name', title: '品目', width: 200, editable: true },
  {
    key: 'qty',
    title: '数量',
    width: 110,
    align: 'right',
    editable: true,
    editor: { type: 'number', min: 0 },
  },
];

const initialRows: Row[] = [
  { id: 1, name: 'ボルト M6', qty: 120 },
  { id: 2, name: 'ナット M6', qty: 80 },
  { id: 3, name: 'ワッシャー', qty: 300 },
  { id: 4, name: 'アングル材', qty: 12 },
];

// 追加(英語版): このデモの言葉の英語。英語のページでは行と列定義を trDeep で英語にする。
const EN_WORDS: Record<string, string> = {
  '品目': 'Item',
  '数量': 'Qty',
  'ボルト M6': 'Bolt M6',
  'ナット M6': 'Nut M6',
  'ワッシャー': 'Washer',
  'アングル材': 'Angle bar',
};

export function ContextMenuDemo() {
  const { lang, t } = useT();
  const [rows, setRows] = useState<Row[]>(() => trDeep(lang, initialRows, EN_WORDS));
  const [nextId, setNextId] = useState(initialRows.length + 1);

  return (
    <div className="flex flex-col gap-1.5">
      <SpreadsheetGrid
        rows={rows}
        columns={trDeep(lang, columns, EN_WORDS)}
        localeText={lang === 'en' ? localeTextEn : undefined}
        onRowsChange={setRows}
        rowKeyGetter={(row) => row.id}
        height={230}
        theme="class"
        enableContextMenu
        getContextMenuItems={({ target }) => {
          if (target.type !== 'cell' && target.type !== 'rowHeader') return [];
          const row = target.row;
          return [
            { kind: 'label', label: lang === 'en' ? `Actions for "${row.name}"` : `「${row.name}」の操作` },
            {
              label: t('行を複製', 'Duplicate row'),
              icon: <span aria-hidden>⧉</span>,
              onSelect: () => {
                const index = rows.findIndex((r) => r.id === row.id);
                const copy = { ...row, id: nextId, name: `${row.name} (${t('コピー', 'copy')})` };
                setNextId((n) => n + 1);
                setRows([
                  ...rows.slice(0, index + 1),
                  copy,
                  ...rows.slice(index + 1),
                ]);
              },
            },
            {
              label: t('数量を 0 にする', 'Set the quantity to 0'),
              icon: <span aria-hidden>0</span>,
              onSelect: () =>
                setRows(rows.map((r) => (r.id === row.id ? { ...r, qty: 0 } : r))),
            },
            { kind: 'separator' },
            {
              label: t('行を削除', 'Delete row'),
              icon: <span aria-hidden>🗑</span>,
              danger: true,
              onSelect: () => setRows(rows.filter((r) => r.id !== row.id)),
            },
          ];
        }}
      />
      <p className="text-xs text-fd-muted-foreground">
        {t('セルまたは行番号を右クリックしてください', 'Right-click a cell or a row number')}
      </p>
    </div>
  );
}