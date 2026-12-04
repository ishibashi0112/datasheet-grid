'use client';
import type { SpreadsheetGridProps } from '@ishibashi0112/spreadsheet-grid/lite';
import { createSpreadsheetGrid, standardFeatures } from '@ishibashi0112/spreadsheet-grid/lite';
import '@ishibashi0112/spreadsheet-grid/style.css';
import type { Item } from '@/lib/inventory';
import { columns, rowKey } from '../../columns';

const Grid = createSpreadsheetGrid({ features: standardFeatures });

export function TrapGrid({ rows, localeText }: { rows: Item[]; localeText: SpreadsheetGridProps<Item>['localeText'] }) {
  return <Grid rows={rows} columns={columns} rowKeyGetter={rowKey} localeText={localeText} />;
}
