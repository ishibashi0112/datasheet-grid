'use client';

import {
  createSpreadsheetGrid,
  standardFeatures,
  changeTrackingFeature,
  contextMenuFeature,
} from '@ishibashi0112/spreadsheet-grid/lite';

// モジュールの先頭で 1 回だけ作る
export const EmployeeGrid = createSpreadsheetGrid({
  features: { ...standardFeatures, changeTracking: changeTrackingFeature, contextMenu: contextMenuFeature },
});
