'use client';
import { createSpreadsheetGrid, standardFeatures, treeDataFeature } from '@ishibashi0112/spreadsheet-grid/lite';
const Grid = createSpreadsheetGrid({ features: { ...standardFeatures, treeData: treeDataFeature } });
const rows = [{ id: 'a', parentId: null, name: 'A', v: 1 }, { id: 'b', parentId: 'a', name: 'B', v: 2 }];
const columns = [{ key: 'name', title: 'Name', width: 200 }, { key: 'v', title: 'V', width: 100, aggFunc: 'sum' as const }];
export function Client() {
  return <Grid rows={rows} columns={columns} rowKeyGetter={(r) => r.id} treeData={{ getParentKey: (r) => r.parentId, column: 'name' }} />;
}
