'use client';

// 時刻・日時・カレンダーの日付のエディタのデモ: 現場のシフト表。日付はカレンダー(picker: 'calendar')、始業・終業は打つ時刻
//   (930 / 9時30分 / 3pm も読む)、休憩は 30 分ごとの時刻の一覧(picker: 'list')、確認は日時(timeInput でカレンダーの下に
//   時刻の入力欄)。下に確定した値(onRowsChange で受けた行の値)を出す。
import { useState } from 'react';
import { SpreadsheetGrid, type GridColumn } from '@ishibashi0112/spreadsheet-grid';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';
import '@ishibashi0112/spreadsheet-grid/style.css';
import { trDeep } from '@/lib/demo-text';
import { useT } from '@/lib/use-lang';

type Row = {
  id: number;
  name: string;
  day: string | null;
  start: string | null;
  end: string | null;
  rest: string | null;
  checkedAt: string | null;
};

const initialRows: Row[] = [
  { id: 1, name: '佐藤', day: '2026-12-07', start: '09:00', end: '18:00', rest: '12:00', checkedAt: '2026-12-04T17:30' },
  { id: 2, name: '鈴木', day: '2026-12-07', start: '13:00', end: '22:00', rest: '17:30', checkedAt: null },
  { id: 3, name: '高橋', day: '2026-12-08', start: '08:30', end: '17:30', rest: '12:00', checkedAt: '2026-12-05T09:00' },
  { id: 4, name: '田中', day: null, start: null, end: null, rest: null, checkedAt: null },
  { id: 5, name: '伊藤', day: '2026-12-09', start: '10:00', end: '19:00', rest: '13:00', checkedAt: null },
];

const columns: GridColumn<Row>[] = [
  { key: 'name', title: '名前', width: 90, editable: true },
  { key: 'day', title: '勤務日', width: 120, editable: true, editor: { type: 'date', picker: 'calendar' } },
  { key: 'start', title: '始業', width: 80, editable: true, editor: { type: 'time' } },
  { key: 'end', title: '終業', width: 80, editable: true, editor: { type: 'time', strict: true } },
  { key: 'rest', title: '休憩', width: 80, editable: true, editor: { type: 'time', picker: 'list', step: 30 } },
  {
    key: 'checkedAt',
    title: '確認日時',
    width: 160,
    editable: true,
    editor: { type: 'datetime', defaultTime: '09:00', timeInput: true, step: 30 },
  },
];

// 追加(英語版): このデモの言葉の英語。英語のページでは行と列定義を trDeep で英語にする。
const EN_WORDS: Record<string, string> = {
  '佐藤': 'Sato',
  '鈴木': 'Suzuki',
  '高橋': 'Takahashi',
  '田中': 'Tanaka',
  '伊藤': 'Ito',
  '名前': 'Name',
  '勤務日': 'Work day',
  '始業': 'Start',
  '終業': 'End',
  '休憩': 'Break',
  '確認日時': 'Checked at',
};

export function DateTimeEditorsDemo() {
  const { lang, t } = useT();
  const [rows, setRows] = useState<Row[]>(() => trDeep(lang, initialRows, EN_WORDS));
  const [last, setLast] = useState<string | null>(null);

  return (
    <div className="not-prose flex flex-col gap-2">
      <SpreadsheetGrid
        rows={rows}
        columns={trDeep(lang, columns, EN_WORDS)}
        theme="class"
        localeText={lang === 'en' ? localeTextEn : undefined}
        onRowsChange={(next) => {
          const changed = next.find((row, index) => row !== rows[index]);
          if (changed) {
            const { day, start, end, rest, checkedAt } = changed;
            setLast(`${changed.name}: ${JSON.stringify({ day, start, end, rest, checkedAt })}`);
          }
          setRows(next);
        }}
        rowKeyGetter={(row) => row.id}
        height={250}
      />
      <div className="min-h-[2.5rem] rounded-lg border border-fd-border p-3 font-mono text-xs text-fd-muted-foreground">
        {last ?? t('(セルを直すと、行の値がここに出ます)', '(Edit a cell and the row values show up here)')}
      </div>
    </div>
  );
}