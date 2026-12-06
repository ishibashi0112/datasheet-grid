'use client';

import { createSpreadsheetGrid, standardFeatures, paginationFeature } from '@ishibashi0112/spreadsheet-grid/lite';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';

const Grid = createSpreadsheetGrid({ features: { ...standardFeatures, pagination: paginationFeature } });
const rows = Array.from({ length: 100 }, (_, i) => ({ id: i, name: `Item ${i}` }));
const columns = [
  { key: 'id', title: 'ID', width: 80 },
  { key: 'name', title: 'Name', width: 200 },
];

export function SizeGrid() {
  return <Grid rows={rows} columns={columns} rowKeyGetter={(r) => r.id} height={300} pagination localeText={localeTextEn} />;
}
