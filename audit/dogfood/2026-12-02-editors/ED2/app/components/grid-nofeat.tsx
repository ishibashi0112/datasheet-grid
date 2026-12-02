'use client';

import { createSpreadsheetGrid, standardFeatures, changeTrackingFeature } from '@ishibashi0112/spreadsheet-grid/lite';
import type { Expense, Person } from '@/lib/types';
import { ExpensesApp } from './expenses-app';

// 新しいエディタの機能の部品を入れていない構成
const Grid = createSpreadsheetGrid({
  features: { ...standardFeatures, changeTracking: changeTrackingFeature },
});

export function NoFeatExpenses(props: { initialRows: Expense[]; people: Person[]; lang: 'ja' | 'en' }) {
  return <ExpensesApp Grid={Grid} title="Expenses (no editor features)" {...props} />;
}
