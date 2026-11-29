import { createSpreadsheetGrid, standardFeatures, columnGroupsFeature, columnReorderFeature } from '@ishibashi0112/spreadsheet-grid/lite';
export const Grid = createSpreadsheetGrid({ features: { ...standardFeatures, columnGroups: columnGroupsFeature, columnReorder: columnReorderFeature } });
