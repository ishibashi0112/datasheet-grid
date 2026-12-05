'use client';

// 入力の検査のデモ: 入力中は印を出さず(showValidationMarks={false})、「送信」で getInvalidCells() を呼んで
//   通らないセルがあれば印を出し、最初のセルへ移ってメッセージを並べる。行番号は getRowNumber(rowKey) で
//   画面の行番号の列と同じ番号にする。数量は number エディタの min / integer(validate なしの検査)。
import { useRef, useState } from 'react';
import {
  SpreadsheetGrid,
  type GridColumn,
  type GridInvalidCell,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';
import '@ishibashi0112/spreadsheet-grid/style.css';
import { trDeep } from '@/lib/demo-text';
import { useT } from '@/lib/use-lang';

type Order = {
  id: string;
  code: string;
  name: string;
  qty: number | null;
  due: string | null;
};

const toDateText = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

const addDays = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return toDateText(date);
};

const columns: GridColumn<Order>[] = [
  {
    key: 'code',
    title: '品番(必須)',
    width: 120,
    validate: ({ value }) => String(value ?? '').trim() !== '' || '品番は必須です',
  },
  { key: 'name', title: '品名', width: 180 },
  {
    key: 'qty',
    title: '数量(1 以上の整数)',
    width: 150,
    align: 'right',
    editor: { type: 'number', min: 1, integer: true },
  },
  {
    key: 'due',
    title: '納期(今日より後)',
    width: 150,
    editor: { type: 'date' },
    validate: ({ value }) =>
      (typeof value === 'string' && value > toDateText(new Date())) || '納期は今日より後の日付にしてください',
  },
];

const createInitialOrders = (): Order[] => [
  { id: 'O-1', code: 'A-1001', name: 'ボールペン(黒)', qty: 120, due: addDays(7) },
  { id: 'O-2', code: '', name: 'A4 コピー用紙', qty: 30, due: addDays(3) },
  { id: 'O-3', code: 'B-2002', name: 'クリアファイル', qty: 0, due: addDays(10) },
  { id: 'O-4', code: 'C-3001', name: 'ホチキス針', qty: 2.5, due: addDays(-1) },
  { id: 'O-5', code: 'C-3002', name: '付箋', qty: 50, due: addDays(14) },
];

// 追加(英語版): このデモの言葉の英語。英語のページでは行と列定義を trDeep で英語にする。
const EN_WORDS: Record<string, string> = {
  '品番(必須)': 'Code (required)',
  '品名': 'Item',
  '数量(1 以上の整数)': 'Qty (integer ≥ 1)',
  '納期(今日より後)': 'Due (after today)',
  'ボールペン(黒)': 'Ballpoint pen (black)',
  'A4 コピー用紙': 'A4 copy paper',
  'クリアファイル': 'Clear folder',
  'ホチキス針': 'Staples',
  '付箋': 'Sticky notes',
};

// 英語の列定義(trDeep は関数をそのまま残すので、検査のメッセージを出す列だけ英語のものにする)。
const columnsEn: GridColumn<Order>[] = trDeep('en', columns, EN_WORDS).map((column) => {
  if (column.key === 'code') return { ...column, validate: ({ value }) => String(value ?? '').trim() !== '' || 'Code is required' };
  if (column.key === 'due') {
    return {
      ...column,
      validate: ({ value }) => (typeof value === 'string' && value > toDateText(new Date())) || 'Due must be a date after today',
    };
  }
  return column;
});

export function ValidationDemo() {
  const { lang, t } = useT();
  const gridColumns = lang === 'en' ? columnsEn : columns;
  const gridRef = useRef<SpreadsheetGridHandle<Order>>(null);
  const [orders, setOrders] = useState<Order[]>(() => trDeep(lang, createInitialOrders(), EN_WORDS));
  const [showErrors, setShowErrors] = useState(false);
  const [liveMarks, setLiveMarks] = useState(false);
  const [result, setResult] = useState<string[]>([]);

  const describe = (cell: GridInvalidCell) => {
    const number = gridRef.current?.getRowNumber(cell.rowKey);
    const title = gridColumns.find((column) => column.key === cell.columnKey)?.title ?? cell.columnKey;
    return lang === 'en' ? `Row ${number ?? '-'}, "${title}": ${cell.message}` : `${number ?? '-'} 行目の「${title}」: ${cell.message}`;
  };

  const submit = () => {
    const grid = gridRef.current;
    if (!grid) return;
    const invalid = grid.getInvalidCells();
    if (invalid.length === 0) {
      setShowErrors(false);
      setResult([t('送信しました(デモなので保存はしません)', 'Sent (this is a demo, so nothing is saved)')]);
      return;
    }
    setShowErrors(true);
    setResult(invalid.map(describe));
    const first = invalid.find((cell) => grid.getViewRowIndex(cell.rowKey) >= 0);
    if (first) {
      const row = grid.getViewRowIndex(first.rowKey);
      const col = grid.getColIndex(first.columnKey);
      if (col >= 0) {
        grid.selectCell(row, col, { scrollIntoView: true });
        grid.focus();
      }
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <button type="button" className="rounded-md border px-3 py-1" onClick={submit}>
          {t('送信', 'Submit')}
        </button>
        <button
          type="button"
          className="rounded-md border px-3 py-1"
          onClick={() => {
            setOrders(trDeep(lang, createInitialOrders(), EN_WORDS));
            setShowErrors(false);
            setResult([]);
          }}
        >
          {t('最初の値に戻す', 'Reset to the first values')}
        </button>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={liveMarks} onChange={(event) => setLiveMarks(event.target.checked)} />
          {t('入力中も印を出す', 'Show marks while typing too')}
        </label>
      </div>
      <SpreadsheetGrid
        ref={gridRef}
        rows={orders}
        onRowsChange={setOrders}
        columns={gridColumns}
        localeText={lang === 'en' ? localeTextEn : undefined}
        rowKeyGetter={(row) => row.id}
        showValidationMarks={liveMarks || showErrors}
        height={240}
        theme="class"
        showTopBar={false}
      />
      <div className="min-h-[5rem] rounded-md border p-3 text-sm">
        {result.length === 0 ? (
          <p className="m-0 text-fd-muted-foreground">{t('(「送信」を押すと、通らないセルがここに並びます)', '(Press Submit and the cells that fail show up here)')}</p>
        ) : (
          result.map((line) => (
            <p key={line} className="m-0">
              {line}
            </p>
          ))
        )}
      </div>
    </div>
  );
}