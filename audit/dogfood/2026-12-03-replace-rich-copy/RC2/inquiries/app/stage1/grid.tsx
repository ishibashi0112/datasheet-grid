'use client';

// Stage 1: find={{ replace: true }} and copyFormat="rich" without the findReplace / richCopy parts
import {
  createSpreadsheetGrid,
  standardFeatures,
  findFeature,
  conditionalFormatFeature,
  changeTrackingFeature,
} from '@ishibashi0112/spreadsheet-grid/lite';
import { InquiriesWorkbench } from '@/components/inquiries-workbench';
import type { Inquiry } from '@/lib/inquiries';

const Grid = createSpreadsheetGrid({
  features: { ...standardFeatures, find: findFeature, conditionalFormat: conditionalFormatFeature, changeTracking: changeTrackingFeature },
});

export function Stage1Grid({ initialRows }: { initialRows: Inquiry[] }) {
  return <InquiriesWorkbench Grid={Grid} initialRows={initialRows} variant="stage1" />;
}
