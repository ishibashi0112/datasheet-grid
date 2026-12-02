'use client';

import {
  createSpreadsheetGrid,
  standardFeatures,
  dateTimeEditorsFeature,
  multiSelectFeature,
  selectSearchFeature,
  changeTrackingFeature,
} from '@ishibashi0112/spreadsheet-grid/lite';
import type { Expense, Person } from '@/lib/types';
import { ExpensesApp } from './expenses-app';

const Grid = createSpreadsheetGrid({
  features: {
    ...standardFeatures,
    dateTimeEditors: dateTimeEditorsFeature,
    multiSelect: multiSelectFeature,
    selectSearch: selectSearchFeature,
    changeTracking: changeTrackingFeature,
  },
});

export function FullExpenses(props: { initialRows: Expense[]; people: Person[]; lang: 'ja' | 'en'; pinExtra?: boolean | string }) {
  return <ExpensesApp Grid={Grid} title="Expenses" {...props} />;
}
