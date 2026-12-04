'use client';
// 最小の再現: 全部入りの SpreadsheetGrid + 英語 + baseline + 範囲の飾り + showOriginal
import { useState } from 'react';
import { SpreadsheetGrid, type GridColumn } from '@ishibashi0112/spreadsheet-grid';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';
import '@ishibashi0112/spreadsheet-grid/style.css';

type Row = { id: number; qty: number; date: string };
const base: Row[] = Array.from({ length: 100 }, (_, i) => ({ id: i, qty: i, date: '2026-11-10' }));
const cur: Row[] = base.filter((r) => r.id % 7 !== 3).map((r) => (r.id % 3 === 0 ? { ...r, qty: r.qty + 100, date: '2026-12-02' } : r));
for (let k = 0; k < 15; k++) cur.push({ id: 1000 + k, qty: 1, date: '2026-12-01' });
const columns: GridColumn<Row>[] = [
  { key: 'id', title: 'ID', width: 80 },
  { key: 'qty', title: 'Qty', width: 80, align: 'right', editor: { type: 'number' } },
  { key: 'date', title: 'Date', width: 112, editor: { type: 'date' } },
];

export default function Page() {
  const [rows, setRows] = useState(cur);
  return (
    <div style={{ padding: 12, height: '100dvh', display: 'flex', flexDirection: 'column' }}>
      <div style={{ flex: 1, minHeight: 0 }}>
        <SpreadsheetGrid
          rows={rows}
          onRowsChange={setRows}
          columns={columns}
          rowKeyGetter={(r) => r.id}
          height="100%"
          localeText={localeTextEn}
          trackChanges={{ baseline: base, showRemoved: true, showOriginal: true }}
          rangeDecorations={[{ id: 'r', rowKeys: [51], columnKeys: ['qty'], label: 'Recount', color: '#dc2626', lineStyle: 'dashed' }]}
        />
      </div>
    </div>
  );
}
