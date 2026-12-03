'use client';

// 範囲の飾りのデモ: rangeDecorations。行と列のキーで決めた範囲に枠と名札を描く(見せるだけ。選択・編集・コピーには関わらない)。
//   「確認中」(塗り)・「要承認」(破線)・ほかの人の編集中の場所(名札 = 名前)。ボタンでほかの人の場所を動かすと枠が滑る。
//   並べ替えると離れた行の枠は分かれ、隣り合えば 1 つになる。
import { useState } from 'react';
import { SpreadsheetGrid, numberFormatter, type GridColumn, type GridRangeDecoration } from '@ishibashi0112/spreadsheet-grid';
import '@ishibashi0112/spreadsheet-grid/style.css';

type Budget = { id: number; dept: string; item: string; q1: number; q2: number; q3: number; q4: number };

const columns: GridColumn<Budget>[] = [
  { key: 'dept', title: '部門', width: 90, pinned: 'left' },
  { key: 'item', title: '費目', width: 150 },
  { key: 'q1', title: 'Q1', width: 100, align: 'right', editor: { type: 'number' }, valueFormatter: numberFormatter() },
  { key: 'q2', title: 'Q2', width: 100, align: 'right', editor: { type: 'number' }, valueFormatter: numberFormatter() },
  { key: 'q3', title: 'Q3', width: 100, align: 'right', editor: { type: 'number' }, valueFormatter: numberFormatter() },
  { key: 'q4', title: 'Q4', width: 100, align: 'right', editor: { type: 'number' }, valueFormatter: numberFormatter() },
];

const DEPTS = ['営業', '開発', '総務', '製造'];
const ITEMS = ['人件費', '旅費', '広告費', '消耗品', '外注費'];

const initialRows: Budget[] = Array.from({ length: 20 }, (_, i) => ({
  id: i + 1,
  dept: DEPTS[Math.floor(i / ITEMS.length) % DEPTS.length]!,
  item: ITEMS[i % ITEMS.length]!,
  q1: 100 + ((i * 37) % 400) * 10,
  q2: 120 + ((i * 53) % 400) * 10,
  q3: 90 + ((i * 29) % 400) * 10,
  q4: 110 + ((i * 41) % 400) * 10,
}));

const PEOPLE = [
  { name: '佐藤', color: '#2563eb' },
  { name: '鈴木', color: '#db2777' },
];

export function RangeDecorationsDemo() {
  const [rows, setRows] = useState<Budget[]>(initialRows);
  const [cursor, setCursor] = useState(3);
  const [showReview, setShowReview] = useState(true);

  const decorations: GridRangeDecoration[] = [
    ...(showReview
      ? [
          { id: 'review', rowKeys: [6, 7, 8], columnKeys: ['q2', 'q3'], label: '確認中', color: '#d97706', fill: true },
          { id: 'approval', rowKeys: [12, 13], columnKeys: ['item', 'q1', 'q2', 'q3', 'q4'], label: '要承認', color: '#dc2626', lineStyle: 'dashed' as const },
        ]
      : []),
    { id: 'sato', rowKeys: [cursor], columnKeys: ['q1'], label: PEOPLE[0]!.name, color: PEOPLE[0]!.color },
    { id: 'suzuki', rowKeys: [17], columnKeys: ['dept', 'item'], label: PEOPLE[1]!.name, color: PEOPLE[1]!.color },
  ];

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <button
          type="button"
          className="rounded-md border px-2 py-1 hover:bg-fd-accent"
          onClick={() => setCursor((value) => (value % initialRows.length) + 1)}
        >
          佐藤さんが下の行へ移る(枠が滑る)
        </button>
        <label className="flex items-center gap-1">
          <input type="checkbox" checked={showReview} onChange={(event) => setShowReview(event.target.checked)} />
          「確認中」と「要承認」を出す
        </label>
      </div>
      <SpreadsheetGrid
        rows={rows}
        onRowsChange={setRows}
        columns={columns}
        rowKeyGetter={(row) => row.id}
        height={360}
        theme="class"
        rangeDecorations={decorations}
      />
      <p className="text-sm text-fd-muted-foreground">
        列の見出しで並べ替えると、離れた行の枠は分かれ、隣り合えば 1 つになります。枠はポインタを受けないので、上からセルを選んだり直したりできます。
      </p>
    </div>
  );
}
