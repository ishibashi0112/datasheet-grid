'use client';
import { useState } from 'react';
import { createSpreadsheetGrid, standardFeatures } from '@ishibashi0112/spreadsheet-grid/lite';
import { sizeColumns, sizeRows } from '../sample';

const Grid = createSpreadsheetGrid({ features: standardFeatures });

export function SizeGrid() {
  const [rows, setRows] = useState(sizeRows);
  return <Grid rows={rows} onRowsChange={setRows} columns={sizeColumns} rowKeyGetter={(r) => r.id} height={400}  />;
}
