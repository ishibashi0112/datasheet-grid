import { useCallback, useRef, useState } from 'react';
import {
  createSpreadsheetGrid,
  cellSpanFeature,
  paginationFeature,
  exportFeature,
  type GridColumn,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid/lite';
import { makeSlots, type Slot } from './schedule';

// モジュールの先頭で 1 回だけ作る
const withExport = new URLSearchParams(location.search).has('export');
const Grid = withExport
  ? createSpreadsheetGrid({ features: { cellSpan: cellSpanFeature, pagination: paginationFeature, export: exportFeature } })
  : createSpreadsheetGrid({ features: { cellSpan: cellSpanFeature, pagination: paginationFeature } });

const STAFF_OPTIONS = ['佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺'].map((s) => ({ value: s, label: s }));

export const columns: GridColumn<Slot>[] = [
  { key: 'date', title: '日付', width: 110, spanRows: true, pinned: 'left', editor: { type: 'date' } },
  {
    key: 'warehouse',
    title: '倉庫',
    width: 130,
    // 日付が同じときだけ倉庫を結ぶ
    spanRows: ({ rowA, rowB }) => rowA.date === rowB.date && rowA.warehouse === rowB.warehouse,
  },
  {
    key: 'time',
    title: '時間帯',
    width: 120,
    // 休業の行は時間帯のセルから備考まで 1 つに
    colSpan: ({ row }) => (row.kind === 'closed' ? 5 : 1),
    valueFormatter: ({ row, value }) => (row?.kind === 'closed' ? row.note : String(value ?? '')),
  },
  { key: 'item', title: '品名', width: 160 },
  { key: 'qty', title: '数量', width: 80, align: 'right', editor: { type: 'number', min: 0 } },
  { key: 'staff', title: '担当', width: 100, editor: { type: 'select', options: STAFF_OPTIONS } },
  { key: 'note', title: '備考', width: 200 },
];

declare global {
  interface Window {
    __grid: unknown;
    __log: { name: string; data: unknown }[];
  }
}
window.__log = [];

const rowKeyGetter = (row: Slot) => row.id;

export function App() {
  const gridRef = useRef<SpreadsheetGridHandle<Slot>>(null);
  const [rows, setRows] = useState(makeSlots);
  const [out, setOut] = useState('');
  const rowsRef = useRef(rows);
  const onRowsChange = useCallback((next: Slot[]) => {
    const prev = rowsRef.current;
    const changed = next.filter((r, i) => r !== prev[i]).map((r) => ({ id: r.id, date: r.date, warehouse: r.warehouse, time: r.time, item: r.item, qty: r.qty, staff: r.staff, note: r.note }));
    window.__log.push({ name: 'onRowsChange', data: { length: next.length, changed } });
    rowsRef.current = next;
    setRows(next);
  }, []);
  return (
    <main style={{ padding: 16, fontFamily: 'system-ui, sans-serif' }}>
      <h1 style={{ fontSize: 18 }}>入出庫の予定</h1>
      <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
        <button
          type="button"
          id="btn-export-page"
          onClick={() => {
            const data = gridRef.current?.getExportData({ scope: 'page', includeCellSpans: true, includeRowKeys: true });
            setOut(JSON.stringify({ rowKeys: data?.rowKeys, cellSpans: data?.cellSpans }, null, 0));
          }}
        >
          このページを書き出す
        </button>
        <button
          type="button"
          id="btn-export-view"
          onClick={() => {
            const data = gridRef.current?.getExportData({ includeCellSpans: true });
            setOut(JSON.stringify({ rows: data?.rows.length, cellSpans: data?.cellSpans }, null, 0));
          }}
        >
          すべて書き出す
        </button>
      </div>
      <div style={{ height: 520 }}>
        <Grid
          ref={(h) => {
            gridRef.current = h;
            window.__grid = h;
          }}
          ariaLabel="入出庫の予定"
          rows={rows}
          onRowsChange={onRowsChange}
          columns={columns}
          rowKeyGetter={rowKeyGetter}
          height="100%"
          pagination={{ pageSize: 10, pageSizeOptions: [10, 20, 50] }}
          onPageChange={(info) => window.__log.push({ name: 'onPageChange', data: info })}
          onActiveCellChange={(c) => window.__log.push({ name: 'onActiveCellChange', data: c && { rowIndex: c.rowIndex, rowKey: c.rowKey, columnKey: c.columnKey } })}
          onPasteSkipped={(p) => window.__log.push({ name: 'onPasteSkipped', data: p.cells.map((c) => ({ rowKey: c.rowKey, columnKey: c.columnKey, reason: c.reason })) })}
        />
      </div>
      <pre id="out" style={{ fontSize: 11, whiteSpace: 'pre-wrap' }}>{out}</pre>
    </main>
  );
}
