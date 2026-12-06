'use client';

import { useState } from 'react';
import { createSpreadsheetGrid, standardFeatures, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid/lite';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';
import { stockColumns, stockRowKey } from './columns';
import type { StockItem } from '@/lib/types';

// forgot paginationFeature
const Grid = createSpreadsheetGrid({ features: standardFeatures });

declare global {
  interface Window {
    __nopart?: SpreadsheetGridHandle<StockItem> | null;
    __nopartPages?: unknown[];
  }
}

export function NoPartClient({ initialRows }: { initialRows: StockItem[] }) {
  const [rows, setRows] = useState(initialRows);
  return (
    <div className="mx-auto max-w-6xl p-4">
      <h1 className="mb-2 text-lg font-semibold">Inventory (no pagination part)</h1>
      <Grid
        ref={(h) => {
          window.__nopart = h;
        }}
        rows={rows}
        onRowsChange={setRows}
        columns={stockColumns}
        rowKeyGetter={stockRowKey}
        localeText={localeTextEn}
        theme="class"
        height={480}
        pagination={{ pageSize: 50 }}
        onPageChange={(info) => {
          (window.__nopartPages ??= []).push(info);
        }}
      />
    </div>
  );
}
