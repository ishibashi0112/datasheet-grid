'use client';

import { createSpreadsheetGrid, standardFeatures } from '@ishibashi0112/spreadsheet-grid/lite';
import type { DepartmentOption, Employee } from '@/lib/types';
import { EmployeeScreen } from '../employees/employee-screen';

// 検索できる選択エディタの部品を入れない構成
const Grid = createSpreadsheetGrid({ features: standardFeatures });

export function EmployeesBasicGrid(props: { initialRows: Employee[]; departments: DepartmentOption[] }) {
  return <EmployeeScreen Grid={Grid} {...props} />;
}
