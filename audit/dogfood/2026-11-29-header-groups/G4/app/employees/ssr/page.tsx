import { getEmployees } from '@/lib/employees';
import { EmployeesGrid } from '../employees-grid';

// サーバーで行を作って渡す形
export default function EmployeesSsrPage() {
  return <EmployeesGrid initialRows={getEmployees()} />;
}
