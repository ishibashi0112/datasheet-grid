'use client';
import { createSpreadsheetGrid, standardFeatures, cellSpanFeature } from '@ishibashi0112/spreadsheet-grid/lite';
const Grid = createSpreadsheetGrid({ features: { ...standardFeatures, cellSpan: cellSpanFeature } });
const rows = [{ id: 1, a: 'x' }];
export function Probe() {
  return <Grid rows={rows} columns={[{ key: 'a', title: 'A', width: 100, spanRows: true }]} rowKeyGetter={(r) => r.id} />;
}
