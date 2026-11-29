import { createSpreadsheetGrid, standardFeatures, columnGroupsFeature } from '@ishibashi0112/spreadsheet-grid/lite';
export const Grid = createSpreadsheetGrid({ features: { ...standardFeatures, columnGroups: columnGroupsFeature } });
