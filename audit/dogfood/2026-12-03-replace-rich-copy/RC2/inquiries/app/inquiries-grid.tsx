'use client';

import {
  createSpreadsheetGrid,
  standardFeatures,
  findFeature,
  findReplaceFeature,
  richCopyFeature,
  conditionalFormatFeature,
  changeTrackingFeature,
} from '@ishibashi0112/spreadsheet-grid/lite';
import { InquiriesWorkbench } from '@/components/inquiries-workbench';
import type { Inquiry } from '@/lib/inquiries';

// create once at module scope
const Grid = createSpreadsheetGrid({
  features: {
    ...standardFeatures,
    find: findFeature,
    findReplace: findReplaceFeature,
    richCopy: richCopyFeature,
    conditionalFormat: conditionalFormatFeature,
    changeTracking: changeTrackingFeature,
  },
});

export function InquiriesGrid({ initialRows }: { initialRows: Inquiry[] }) {
  return <InquiriesWorkbench Grid={Grid} initialRows={initialRows} variant="full" />;
}
