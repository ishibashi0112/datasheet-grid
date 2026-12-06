'use client';

import {
  createSpreadsheetGrid,
  standardFeatures,
  paginationFeature,
} from '@ishibashi0112/spreadsheet-grid/lite';

// standard + pagination (the main grid)
export const InventoryGrid = createSpreadsheetGrid({
  features: { ...standardFeatures, pagination: paginationFeature },
});
