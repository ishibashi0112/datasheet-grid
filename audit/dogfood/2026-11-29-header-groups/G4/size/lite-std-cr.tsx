import { createSpreadsheetGrid, standardFeatures, columnReorderFeature } from '@ishibashi0112/spreadsheet-grid/lite';
export const Grid = createSpreadsheetGrid({ features: { ...standardFeatures, columnReorder: columnReorderFeature } });
