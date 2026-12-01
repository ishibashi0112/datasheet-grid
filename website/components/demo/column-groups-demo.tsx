'use client';

// 列のグループ(多段の列見出し)のデモ: 倉庫ごと・月ごとの出荷数。
//   - 「商品」(左に固定)/「東京倉庫」「大阪倉庫」「福岡倉庫」の下に「月別」(4〜6 月)と「計」。「計」は浅いので上まで伸びる。
//   - 倉庫は開閉できる(collapsible の keep で「計」だけ残す)。開閉は onColumnGroupOpenChange で下に書く。
//   - 列は onColumnsChange で受けるので、グループの中で列を動かせ、グループの掴み手でグループごと動かせる。
//   - 月の数字を編集すると「計」を作り直す(rows を写すときに足し直す)。
import { useMemo, useRef, useState } from 'react';
import {
  SpreadsheetGrid,
  numberFormatter,
  type GridColumn,
  type GridColumnGroup,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid';
import '@ishibashi0112/spreadsheet-grid/style.css';

const WAREHOUSES = [
  { key: 'tokyo', title: '東京倉庫' },
  { key: 'osaka', title: '大阪倉庫' },
  { key: 'fukuoka', title: '福岡倉庫' },
] as const;
const MONTHS = [
  { key: 'apr', title: '4月' },
  { key: 'may', title: '5月' },
  { key: 'jun', title: '6月' },
] as const;

type Row = { id: string; code: string; name: string; category: string } & Record<string, string | number>;

const ITEMS: Array<[string, string]> = [
  ['ボールペン(黒)', '文具'], ['ノート A5', '文具'], ['付箋 75mm', '文具'], ['クリアファイル', '文具'], ['ホチキス', '文具'],
  ['コピー用紙 A4', '用紙'], ['コピー用紙 A3', '用紙'], ['封筒 長形3号', '用紙'], ['ラベル用紙', '用紙'], ['感熱紙', '用紙'],
  ['電池 単3', '消耗品'], ['電池 単4', '消耗品'], ['トナー 黒', '消耗品'], ['インク 4色', '消耗品'], ['ガムテープ', '消耗品'],
  ['段ボール 小', '梱包'], ['段ボール 中', '梱包'], ['緩衝材', '梱包'], ['結束バンド', '梱包'], ['ストレッチフィルム', '梱包'],
];

// 倉庫ごとの「計」を月の数字から足し直す。
const withTotals = (row: Row): Row => {
  const next: Row = { ...row };
  for (const warehouse of WAREHOUSES) {
    next[`${warehouse.key}Total`] = MONTHS.reduce((sum, month) => sum + Number(row[`${warehouse.key}_${month.key}`] ?? 0), 0);
  }
  return next;
};

const initialRows: Row[] = ITEMS.map(([name, category], i) => {
  const row: Row = { id: `p${i + 1}`, code: `P-${String(1001 + i)}`, name, category };
  WAREHOUSES.forEach((warehouse, w) => {
    MONTHS.forEach((month, m) => {
      row[`${warehouse.key}_${month.key}`] = 40 + ((i * 37 + w * 53 + m * 29) % 160);
    });
  });
  return withTotals(row);
});

const count = numberFormatter<Row>({ maximumFractionDigits: 0 });

const initialColumns: GridColumn<Row>[] = [
  { key: 'code', title: 'コード', width: 90, pinned: 'left' },
  { key: 'name', title: '商品名', width: 150, pinned: 'left' },
  { key: 'category', title: '分類', width: 90, filterType: 'set' },
  ...WAREHOUSES.flatMap((warehouse): GridColumn<Row>[] => [
    ...MONTHS.map((month) => ({
      key: `${warehouse.key}_${month.key}`,
      title: month.title,
      width: 76,
      align: 'right' as const,
      editor: { type: 'number' as const, min: 0, integer: true },
      valueFormatter: count,
    })),
    { key: `${warehouse.key}Total`, title: '計', width: 84, align: 'right', editable: false, valueFormatter: count },
  ]),
];

const buildGroups = (center: boolean): GridColumnGroup[] => [
  { key: 'item', title: '商品', children: ['code', 'name'] },
  ...WAREHOUSES.map(
    (warehouse): GridColumnGroup => ({
      key: warehouse.key,
      title: warehouse.title,
      headerAlign: center ? 'center' : 'left',
      // 閉じると「計」だけを見せる。
      collapsible: { keep: [`${warehouse.key}Total`] },
      children: [
        {
          key: `${warehouse.key}Months`,
          title: '月別',
          headerAlign: center ? 'center' : 'left',
          children: MONTHS.map((month) => `${warehouse.key}_${month.key}`),
        },
        `${warehouse.key}Total`,
      ],
    }),
  ),
];

export function ColumnGroupsDemo() {
  const gridRef = useRef<SpreadsheetGridHandle<Row>>(null);
  const [rows, setRows] = useState<Row[]>(initialRows);
  const [columns, setColumns] = useState<GridColumn<Row>[]>(initialColumns);
  const [center, setCenter] = useState(false);
  const [log, setLog] = useState('');
  const [csv, setCsv] = useState('');
  const columnGroups = useMemo(() => buildGroups(center), [center]);

  return (
    <div className="not-prose flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <label className="flex items-center gap-1">
          <input type="checkbox" checked={center} onChange={(event) => setCenter(event.target.checked)} />
          名前を中央に(<code className="text-xs">headerAlign: &apos;center&apos;</code>)
        </label>
        <button type="button" className="rounded border px-2 py-1" onClick={() => gridRef.current?.setColumnGroupOpen('osaka', false)}>
          大阪倉庫を閉じる
        </button>
        <button
          type="button"
          className="rounded border px-2 py-1"
          onClick={() => {
            for (const warehouse of WAREHOUSES) gridRef.current?.setColumnGroupOpen(warehouse.key, true);
          }}
        >
          すべて開く
        </button>
        <button
          type="button"
          className="rounded border px-2 py-1"
          onClick={() => setCsv(gridRef.current?.exportCsv({ includeColumnGroups: true }) ?? '')}
        >
          CSV(グループの段込み)を見る
        </button>
      </div>
      <SpreadsheetGrid
        ref={gridRef}
        rows={rows}
        columns={columns}
        theme="class"
        onColumnsChange={setColumns}
        onRowsChange={(next) => setRows(next.map(withTotals))}
        rowKeyGetter={(row) => row.id}
        columnGroups={columnGroups}
        onColumnGroupOpenChange={({ groupKey, open, closedGroups }) =>
          setLog(`onColumnGroupOpenChange: ${groupKey} を${open ? '開いた' : '閉じた'}(閉じている: ${closedGroups.join(', ') || 'なし'})`)
        }
        height={380}
      />
      <p className="text-xs text-fd-muted-foreground">{log || '倉庫の名前の横のボタンで開閉できます(閉じると「計」だけが残ります)。'}</p>
      {csv !== '' && (
        <pre className="max-h-40 overflow-auto rounded border bg-gray-50 p-2 text-xs dark:bg-gray-900">
          {[...csv.split('\r\n').slice(0, 4), '…'].join('\n')}
        </pre>
      )}
    </div>
  );
}