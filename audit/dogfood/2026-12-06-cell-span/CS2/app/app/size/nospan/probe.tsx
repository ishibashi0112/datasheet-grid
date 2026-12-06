'use client';
import { createSpreadsheetGrid, standardFeatures } from '@ishibashi0112/spreadsheet-grid/lite';
const Grid = createSpreadsheetGrid({ features: standardFeatures });
const rows = [{ id: 1, a: 'x' }];
export function Probe() {
  return <Grid rows={rows} columns={[{ key: 'a', title: 'A', width: 100 }]} rowKeyGetter={(r) => r.id} />;
}
