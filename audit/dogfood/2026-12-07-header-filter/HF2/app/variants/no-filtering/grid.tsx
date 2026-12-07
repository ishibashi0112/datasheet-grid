'use client';

import {
  createSpreadsheetGrid,
  headerFiltersFeature,
  columnMenuFeature,
  toolPanelFeature,
  columnAutosizeFeature,
  exportFeature,
} from '@ishibashi0112/spreadsheet-grid/lite';
import type { GridStatePatch } from '@ishibashi0112/spreadsheet-grid/lite';
import { OrdersView } from '@/components/orders-view';
import type { Order } from '@/lib/orders';

// headerFiltersFeature without filteringFeature
const Grid = createSpreadsheetGrid({
  features: {
    headerFilters: headerFiltersFeature,
    columnMenu: columnMenuFeature,
    toolPanel: toolPanelFeature,
    columnAutosize: columnAutosizeFeature,
    export: exportFeature,
  },
});

export function NoFilteringGrid(props: { initialRows: Order[]; initialState?: Omit<GridStatePatch, 'columns'> }) {
  return <OrdersView Grid={Grid} title="Orders (no filteringFeature)" {...props} />;
}
