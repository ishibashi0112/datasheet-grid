'use client';
import { useState } from 'react';
import { createSpreadsheetGrid, standardFeatures, changeTrackingFeature, diffViewFeature } from '@ishibashi0112/spreadsheet-grid/lite';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';
import '@ishibashi0112/spreadsheet-grid/style.css';
import type { Item } from '@/lib/inventory';
import { columns, rowKey } from '../../columns';

const Grid = createSpreadsheetGrid({ features: { ...standardFeatures, changeTracking: changeTrackingFeature, diffView: diffViewFeature } });

function make(n: number, shift: number): Item[] {
  const out: Item[] = [];
  for (let i = 0; i < n; i++) out.push({ sku: `SKU-${i}`, name: `Item ${i}`, nameJa: `品目 ${i}`, warehouse: 'Tokyo', qty: (i * 7 + (i % 97 === 0 ? shift : 0)) % 500, unitPrice: 100 + (i % 50), updatedAt: '2026-12-01' });
  return out;
}

export function Big() {
  const [baseline] = useState(() => make(200000, 0));
  const [rows, setRows] = useState(() => make(200000, 3));
  return (
    <div className="flex h-dvh flex-col p-3">
      <button type="button" data-testid="replace" className="w-fit rounded border px-2" onClick={() => setRows(make(200000, 5))}>Replace rows</button>
      <div className="min-h-0 flex-1">
        <Grid rows={rows} onRowsChange={setRows} columns={columns} rowKeyGetter={rowKey} height="100%" localeText={localeTextEn} trackChanges={{ baseline, showRemoved: true }} />
      </div>
    </div>
  );
}
