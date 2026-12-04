'use client';
import { createSpreadsheetGrid, standardFeatures, rangeDecorationsFeature } from '@ishibashi0112/spreadsheet-grid/lite';
import '@ishibashi0112/spreadsheet-grid/style.css';
import '@ishibashi0112/spreadsheet-grid/themes/shadcn.css';
import type { Item } from '@/lib/inventory';
import { VariantBody } from '../_lib/body';

const Grid = createSpreadsheetGrid({ features: { ...standardFeatures, rangeDecorations: rangeDecorationsFeature } });

export function Variant(props: { november: Item[]; december: Item[] }) {
  return <VariantBody Grid={Grid} name="rd-only" {...props} />;
}
