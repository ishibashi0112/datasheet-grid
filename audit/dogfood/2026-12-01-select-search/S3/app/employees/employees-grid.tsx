'use client';

import { createSpreadsheetGrid, selectSearchFeature, standardFeatures } from '@ishibashi0112/spreadsheet-grid/lite';
import type { DepartmentOption, Employee } from '@/lib/types';
import { EmployeeScreen } from './employee-screen';

// モジュールの先頭で 1 回だけ作る
const Grid = createSpreadsheetGrid({ features: { ...standardFeatures, selectSearch: selectSearchFeature } });

export function EmployeesGrid(props: { initialRows: Employee[]; departments: DepartmentOption[] }) {
  return <EmployeeScreen Grid={Grid} {...props} />;
}
