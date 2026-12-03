import { createRoot } from 'react-dom/client';
import { createSpreadsheetGrid, standardFeatures, findFeature, findReplaceFeature, richCopyFeature } from '@ishibashi0112/spreadsheet-grid/lite';
const Grid = createSpreadsheetGrid({ features: {...standardFeatures, richCopy: richCopyFeature} });
createRoot(document.getElementById('r')).render(<Grid rows={[]} columns={[]} />);
