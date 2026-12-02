'use client';

import { createSpreadsheetGrid, standardFeatures } from '@ishibashi0112/spreadsheet-grid/lite';
import type { Expense } from '@/lib/types';
import { ExpenseApp } from '../expense-app';

// The same screen without the newRow / changeTracking / excelShortcuts parts (to check the dev warnings).
const Grid = createSpreadsheetGrid({ features: standardFeatures });

export function ExpenseGridStandard(props: { initialRows: Expense[]; lang: 'ja' | 'en' }) {
  return <ExpenseApp Grid={Grid} {...props} />;
}
