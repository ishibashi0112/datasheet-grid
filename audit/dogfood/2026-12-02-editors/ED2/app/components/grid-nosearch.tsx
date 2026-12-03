'use client';

import {
  createSpreadsheetGrid,
  standardFeatures,
  dateTimeEditorsFeature,
  multiSelectFeature,
  changeTrackingFeature,
} from '@ishibashi0112/spreadsheet-grid/lite';
import type { Expense, Person } from '@/lib/types';
import { ExpensesApp } from './expenses-app';

// 複数選択はあるが selectSearch は入れていない構成
const Grid = createSpreadsheetGrid({
  features: {
    ...standardFeatures,
    dateTimeEditors: dateTimeEditorsFeature,
    multiSelect: multiSelectFeature,
    changeTracking: changeTrackingFeature,
  },
});

export function NoSearchExpenses(props: { initialRows: Expense[]; people: Person[]; lang: 'ja' | 'en' }) {
  return <ExpensesApp Grid={Grid} title="Expenses (no selectSearch)" {...props} />;
}
