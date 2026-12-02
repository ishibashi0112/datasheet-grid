'use client';

import {
  changeTrackingFeature,
  createSpreadsheetGrid,
  excelShortcutsFeature,
  newRowFeature,
  standardFeatures,
} from '@ishibashi0112/spreadsheet-grid/lite';
import type { Expense } from '@/lib/types';
import { ExpenseApp } from './expense-app';

const Grid = createSpreadsheetGrid({
  features: {
    ...standardFeatures,
    newRow: newRowFeature,
    changeTracking: changeTrackingFeature,
    excelShortcuts: excelShortcutsFeature,
  },
});

export function ExpenseGrid(props: { initialRows: Expense[]; lang: 'ja' | 'en'; syncMode?: 'applyRows' | 'setRows' }) {
  return <ExpenseApp Grid={Grid} {...props} />;
}
