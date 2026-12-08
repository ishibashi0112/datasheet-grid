'use client';

import { createSpreadsheetGrid, standardFeatures, contextMenuFeature } from '@ishibashi0112/spreadsheet-grid/lite';
import type { GridCellNote } from '@ishibashi0112/spreadsheet-grid/lite';
import { OrdersApp } from '@/lib/orders-app';
import type { Order } from '@/lib/data';

const Grid = createSpreadsheetGrid({ features: { ...standardFeatures, contextMenu: contextMenuFeature } });

export function GridClient({ initialRows, initialNotes }: { initialRows: Order[]; initialNotes: GridCellNote[] }) {
  return <OrdersApp Grid={Grid} initialRows={initialRows} initialNotes={initialNotes} variant="menu" withMenu={true} withNotes={true} />;
}
