'use client';

// Stage 2: findReplace part without the find part
import {
  createSpreadsheetGrid,
  standardFeatures,
  findReplaceFeature,
  richCopyFeature,
  changeTrackingFeature,
} from '@ishibashi0112/spreadsheet-grid/lite';
import { InquiriesWorkbench } from '@/components/inquiries-workbench';
import type { Inquiry } from '@/lib/inquiries';

const Grid = createSpreadsheetGrid({
  features: { ...standardFeatures, findReplace: findReplaceFeature, richCopy: richCopyFeature, changeTracking: changeTrackingFeature },
});

export function Stage2Grid({ initialRows }: { initialRows: Inquiry[] }) {
  return <InquiriesWorkbench Grid={Grid} initialRows={initialRows} variant="stage2" />;
}
