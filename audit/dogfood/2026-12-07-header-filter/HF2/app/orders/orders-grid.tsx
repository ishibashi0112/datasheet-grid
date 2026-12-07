'use client';

import {
  createSpreadsheetGrid,
  standardFeatures,
  headerFiltersFeature,
} from '@ishibashi0112/spreadsheet-grid/lite';
import type { GridStatePatch } from '@ishibashi0112/spreadsheet-grid/lite';
import { OrdersView } from '@/components/orders-view';
import type { Order } from '@/lib/orders';

const Grid = createSpreadsheetGrid({ features: { ...standardFeatures, headerFilters: headerFiltersFeature } });

export function OrdersGrid(props: { initialRows: Order[]; initialState?: Omit<GridStatePatch, 'columns'>; pinAmount?: boolean }) {
  return <OrdersView Grid={Grid} title="Orders" {...props} />;
}
