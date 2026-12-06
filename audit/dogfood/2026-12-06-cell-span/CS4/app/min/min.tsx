// 最小の再現(?s=revert / replace / colspan / copy1)
import { StrictMode, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid';
import '@ishibashi0112/spreadsheet-grid/style.css';

type Row = { id: number; dept: string; name: string; kind?: 'sub'; b?: string; amount?: number };
const s = new URLSearchParams(location.search).get('s') ?? 'revert';

const initial: Row[] =
  s === 'colspan'
    ? [
        { id: 1, dept: '営業', name: '佐藤', b: 'x', amount: 100 },
        { id: 2, dept: '営業', name: '', kind: 'sub', b: '', amount: 100 },
      ]
    : [
        { id: 1, dept: '営業', name: '佐藤' },
        { id: 2, dept: '営業', name: '鈴木' },
        { id: 3, dept: '営業', name: '高橋' },
        { id: 4, dept: '開発', name: '田中' },
        { id: 5, dept: '営業', name: '伊藤' },
        { id: 6, dept: '営業', name: '渡辺' },
      ];

const columns: GridColumn<Row>[] =
  s === 'colspan'
    ? [
        { key: 'name', title: '名前', width: 120, colSpan: ({ row }) => (row.kind === 'sub' ? 2 : 1), valueFormatter: ({ row, value }) => (row?.kind === 'sub' ? '小計' : String(value ?? '')) },
        { key: 'b', title: 'B', width: 80 },
        { key: 'amount', title: '金額', width: 100 },
      ]
    : [
        { key: 'dept', title: '部署', width: 120, spanRows: true },
        { key: 'name', title: '名前', width: 120 },
      ];

declare global { interface Window { __min: { grid: () => SpreadsheetGridHandle<Row> | null; rows: () => Row[]; calls: number[][] } } }

function App() {
  const ref = useRef<SpreadsheetGridHandle<Row>>(null);
  const [rows, setRows] = useState(initial);
  const [cols, setCols] = useState(columns);
  const rowsRef = useRef(rows);
  rowsRef.current = rows;
  window.__min = window.__min ?? { grid: () => ref.current, rows: () => rowsRef.current, calls: [] };
  window.__min.grid = () => ref.current;
  window.__min.rows = () => rowsRef.current;
  return (
    <div style={{ height: 400, width: 600, padding: 8 }}>
      <SpreadsheetGrid
        ref={ref}
        rows={rows}
        onRowsChange={(next) => {
          window.__min.calls.push(next.filter((r, i) => r !== rowsRef.current[i]).map((r) => r.id));
          setRows(next);
        }}
        columns={cols}
        onColumnsChange={setCols}
        rowKeyGetter={(row) => row.id}
        height="100%"
        trackChanges
        enableContextMenu
        getContextMenuItems={(params) => [...(params.revertItems ?? [])]}
        find={{ replace: true }}
        copyHeaders
      />
    </div>
  );
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
