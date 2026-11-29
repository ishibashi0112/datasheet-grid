'use client';
import { useState } from 'react';
import { createSpreadsheetGrid, standardFeatures } from '@ishibashi0112/spreadsheet-grid/lite';
import { columns } from './columns';
const Grid = createSpreadsheetGrid({ features: standardFeatures });
export function G() {
  const [rows, setRows] = useState(() => Array.from({ length: 50 }, (_, i) => ({ id: i, a: 'a' + i, n: i * 1.5 })));
  return <div style={{ height: 400 }}><Grid rows={rows} onRowsChange={setRows} columns={columns} rowKeyGetter={(r) => r.id} height="100%" /></div>;
}
