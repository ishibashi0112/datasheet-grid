import { createRoot } from 'react-dom/client';
import { createSpreadsheetGrid, standardFeatures, findFeature, findReplaceFeature, richCopyFeature } from '@ishibashi0112/spreadsheet-grid/lite';
const Grid = createSpreadsheetGrid({ features: {...standardFeatures, find: findFeature, findReplace: findReplaceFeature} });
createRoot(document.getElementById('r')).render(<Grid rows={[]} columns={[]} />);
