'use client';
import { useState } from 'react';
import { createSpreadsheetGrid, standardFeatures, changeTrackingFeature, diffViewFeature, type GridColumn } from '@ishibashi0112/spreadsheet-grid/lite';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';
import '@ishibashi0112/spreadsheet-grid/style.css';

export type DatedItem = { sku: string; qty: number; updatedAt: Date };

const Grid = createSpreadsheetGrid({ features: { ...standardFeatures, changeTracking: changeTrackingFeature, diffView: diffViewFeature } });

const columns: GridColumn<DatedItem>[] = [
  { key: 'sku', title: 'SKU', width: 110, editable: false },
  { key: 'qty', title: 'Qty', width: 90, align: 'right', editor: { type: 'number' } },
  { key: 'updatedAt', title: 'Updated', width: 140, editable: false, valueFormatter: ({ value }) => (value instanceof Date ? value.toISOString().slice(0, 10) : String(value ?? '')) },
];

export function DatesGrid({ baseline, current }: { baseline: DatedItem[]; current: DatedItem[] }) {
  const [rows, setRows] = useState(current);
  return (
    <div className="p-3">
      <p className="text-sm" data-testid="types">
        baseline[0].updatedAt is {Object.prototype.toString.call(baseline[0]?.updatedAt)}; same instance as rows[0]: {String(baseline[0]?.updatedAt === rows[0]?.updatedAt)}
      </p>
      <Grid rows={rows} onRowsChange={setRows} columns={columns} rowKeyGetter={(r) => r.sku} localeText={localeTextEn} trackChanges={{ baseline }} height={300} />
    </div>
  );
}
