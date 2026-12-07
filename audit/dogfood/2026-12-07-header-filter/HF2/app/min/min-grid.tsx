'use client';
// Minimal repro page: 2-3 columns, header filters, both the full SpreadsheetGrid and /lite.
import { useRef } from 'react';
import { SpreadsheetGrid, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid';
import { createSpreadsheetGrid, standardFeatures, headerFiltersFeature } from '@ishibashi0112/spreadsheet-grid/lite';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';

type Row = { id: number; name: string; amount: number; day: string };
const rows: Row[] = Array.from({ length: 60 }, (_, i) => ({
  id: i + 1,
  name: ['Acme', 'Globex', 'Initech'][i % 3]!,
  amount: (i + 1) * 100,
  day: `2026-${String((i % 12) + 1).padStart(2, '0')}-${String((i % 28) + 1).padStart(2, '0')}`,
}));
const columns = [
  { key: 'name', title: 'Name', width: 160, filterType: 'text' as const },
  { key: 'amount', title: 'Amount', width: 140, filterType: 'number' as const },
  { key: 'day', title: 'Day', width: 160, filterType: 'dateSet' as const },
];
const Lite = createSpreadsheetGrid({ features: { ...standardFeatures, headerFilters: headerFiltersFeature } });

export function MinGrid({ lite, ops }: { lite: boolean; ops: boolean }) {
  const ref = useRef<SpreadsheetGridHandle<Row>>(null);
  if (typeof window !== 'undefined') (window as unknown as { g: unknown }).g = ref;
  const G = lite ? Lite : SpreadsheetGrid;
  return (
    <div style={{ height: 500, padding: 8 }}>
      <G ref={ref} rows={rows} columns={columns} rowKeyGetter={(r: Row) => r.id} localeText={localeTextEn} headerFilters={ops ? { operators: true } : true} filterConditions={2} height={480} />
    </div>
  );
}
