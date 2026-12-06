'use client';
// 最小再現: エディタを開いている間に loading が true になると、確定した値が書かれずに消える
import { useState } from 'react';
import { createSpreadsheetGrid, type GridColumn } from '@ishibashi0112/spreadsheet-grid/lite';

type Row = { id: number; name: string };
const Grid = createSpreadsheetGrid({ features: {} });
const columns: GridColumn<Row>[] = [
  { key: 'id', title: 'ID', width: 80, readOnly: true },
  { key: 'name', title: 'Name', width: 200 },
];

export function Client() {
  const [rows, setRows] = useState<Row[]>(() => Array.from({ length: 20 }, (_, i) => ({ id: i + 1, name: `品目 ${i + 1}` })));
  const [loading, setLoading] = useState(false);
  return (
    <div style={{ padding: 16 }}>
      {/* 自動更新などで、ユーザーが打っている途中に読み込みが始まる */}
      <button data-testid="bg" onMouseDown={(e) => e.preventDefault()} onClick={() => { setLoading(true); setTimeout(() => setLoading(false), 1500); }}>
        background refresh (1.5s, rows unchanged)
      </button>
      <Grid rows={rows} onRowsChange={setRows} columns={columns} rowKeyGetter={(r) => r.id} height={300} loading={loading} />
      <pre data-testid="rows">{rows.slice(0, 3).map((r) => r.name).join('\n')}</pre>
    </div>
  );
}
