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
import '@ishibashi0112/spreadsheet-grid/style.css';

type Stock = { code: string; name: string; warehouse: string; qty: number; price: number };

const WAREHOUSES = [
  { value: 'osaka', label: '大阪' },
  { value: 'kobe', label: '神戸' },
  { value: 'kyoto', label: '京都' },
];

const columns: GridColumn<Stock>[] = [
  { key: 'code', title: '品番', width: 90, readOnly: true },
  { key: 'name', title: '品名', width: 170 },
  {
    key: 'warehouse',
    title: '倉庫',
    width: 90,
    editor: { type: 'select', options: WAREHOUSES },
    valueFormatter: ({ value }) => WAREHOUSES.find((option) => option.value === value)?.label ?? '',
  },
  { key: 'qty', title: '在庫', width: 90, align: 'right', editor: { type: 'number' }, valueFormatter: numberFormatter() },
  { key: 'price', title: '単価', width: 100, align: 'right', editor: { type: 'number' }, valueFormatter: numberFormatter() },
];

const NAMES = ['六角ボルト M8', 'ナット M8', '平座金 8', 'ばね座金 8', '蝶ボルト M6', '寸切りボルト', 'アンカー', '丸ピン', 'リベット', '止め輪'];

const november: Stock[] = Array.from({ length: 30 }, (_, i) => ({
  code: `P-${String(i + 1).padStart(3, '0')}`,
  name: `${NAMES[i % NAMES.length]}${i >= NAMES.length ? ` ${Math.floor(i / NAMES.length) + 1}` : ''}`,
  warehouse: WAREHOUSES[i % WAREHOUSES.length]!.value,
  qty: 40 + ((i * 53) % 400),
  price: 30 + ((i * 17) % 180),
}));

// 12 月: 在庫と単価をいくつか変え、3 行を消し(P-004 / P-013 / P-022)、2 行を足した。
const initialDecember = (): Stock[] => {
  const rows = november
    .filter((row) => !['P-004', 'P-013', 'P-022'].includes(row.code))
    .map((row, i) => (i % 5 === 1 ? { ...row, qty: row.qty - 25 } : i % 7 === 3 ? { ...row, price: row.price + 10 } : row));
  rows.splice(8, 0, { code: 'P-031', name: 'ステンレスボルト M8', warehouse: 'kobe', qty: 120, price: 95 });
  rows.push({ code: 'P-032', name: '袋ナット M6', warehouse: 'osaka', qty: 300, price: 22 });
  return rows;
};

export function DiffViewDemo() {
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
          削除の行も出す(showRemoved)
        </label>
        <label className="flex items-center gap-1">
          <input type="checkbox" checked={changedOnly} onChange={(event) => setChangedOnly(event.target.checked)} />
          変更のある行だけ(changedOnly)
        </label>
        <label className="flex items-center gap-1">
          <input type="checkbox" checked={showOriginal} onChange={(event) => setShowOriginal(event.target.checked)} />
          前の値も出す(showOriginal)
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <button type="button" className="rounded-md border px-2 py-1 hover:bg-fd-accent" onClick={() => gridRef.current?.goToPrevChange()}>
          前の変更へ(goToPrevChange)
        </button>
        <button type="button" className="rounded-md border px-2 py-1 hover:bg-fd-accent" onClick={() => gridRef.current?.goToNextChange()}>
          次の変更へ(goToNextChange)
        </button>
        <button type="button" className="rounded-md border px-2 py-1 hover:bg-fd-accent" onClick={() => setBaseline(rows)}>
          12 月を基準にする(baseline を今の行へ)
        </button>
        <button
          type="button"
          className="rounded-md border px-2 py-1 hover:bg-fd-accent"
          onClick={() => {
            setRows(initialDecember());
            setBaseline(november);
          }}
        >
          最初に戻す
        </button>
      </div>
      <SpreadsheetGrid
        ref={gridRef}
        rows={rows}
        onRowsChange={setRows}
        columns={columns}
        rowKeyGetter={(row) => row.code}
        height={380}
        theme="class"
        enableUndoRedo
        trackChanges={{ baseline, showRemoved, changedOnly, showOriginal }}
      />
      <p className="text-sm text-fd-muted-foreground">
        セルを直すと黄色になり、11 月の値へ打ち直すと消えます。黄色のセルにポインタを乗せると 11 月の値が出ます。下のバーの ▲ ▼ でも変更を順に回れます。
      </p>
    </div>
  );
}
