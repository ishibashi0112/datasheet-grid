'use client';
import { useState } from 'react';
import { createSpreadsheetGrid, standardFeatures, findFeature, findReplaceFeature, richCopyFeature } from '@ishibashi0112/spreadsheet-grid/lite';
import { sizeColumns, sizeRows } from '../sample';

const Grid = createSpreadsheetGrid({ features: { ...standardFeatures, find: findFeature, findReplace: findReplaceFeature, richCopy: richCopyFeature } });

export function SizeGrid() {
  const [rows, setRows] = useState(sizeRows);
  return <Grid rows={rows} onRowsChange={setRows} columns={sizeColumns} rowKeyGetter={(r) => r.id} height={400} find={{ replace: true }} copyFormat="rich" copyHeaders />;
}
