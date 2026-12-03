'use client';
// strict の時刻・日時の印と英語の文言、getInvalidCells
import { useRef, useState } from 'react';
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';

type Row = { id: number; t: string | null; at: string | null; d: string | null };
const columns: GridColumn<Row>[] = [
  { key: 't', title: 'Time', width: 100, editable: true, editor: { type: 'time', strict: true } },
  { key: 'at', title: 'At', width: 180, editable: true, editor: { type: 'datetime', strict: true } },
  { key: 'd', title: 'Day', width: 140, editable: true, editor: { type: 'date', picker: 'calendar', strict: true } },
];

export default function Page() {
  const [rows, setRows] = useState<Row[]>([
    { id: 1, t: '09:00', at: '2026-12-05T09:30', d: '2026-12-05' },
    { id: 2, t: null, at: null, d: null },
  ]);
  const ref = useRef<SpreadsheetGridHandle<Row>>(null);
  (globalThis as { __g?: unknown }).__g = ref;
  (globalThis as { __r?: unknown }).__r = rows;
  return (
    <div style={{ padding: 16, height: 300 }}>
      <SpreadsheetGrid ref={ref} rows={rows} onRowsChange={setRows} rowKeyGetter={(r) => r.id} columns={columns} localeText={localeTextEn} height="100%" />
    </div>
  );
}
