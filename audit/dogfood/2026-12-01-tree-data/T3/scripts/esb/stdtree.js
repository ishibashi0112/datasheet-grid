import { createSpreadsheetGrid, standardFeatures, treeDataFeature } from '@ishibashi0112/spreadsheet-grid/lite';
export const G = createSpreadsheetGrid({ features: { ...standardFeatures, treeData: treeDataFeature } });
