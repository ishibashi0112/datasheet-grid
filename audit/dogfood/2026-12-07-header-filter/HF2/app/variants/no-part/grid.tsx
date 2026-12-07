'use client';

import { createSpreadsheetGrid, standardFeatures } from '@ishibashi0112/spreadsheet-grid/lite';
import type { GridStatePatch } from '@ishibashi0112/spreadsheet-grid/lite';
import { OrdersView } from '@/components/orders-view';
import type { Order } from '@/lib/orders';

// headerFilters prop is passed, but the headerFiltersFeature part is NOT in the feature set
const Grid = createSpreadsheetGrid({ features: standardFeatures });

export function NoPartGrid(props: { initialRows: Order[]; initialState?: Omit<GridStatePatch, 'columns'> }) {
  return <OrdersView Grid={Grid} title="Orders (no headerFiltersFeature)" {...props} />;
}
