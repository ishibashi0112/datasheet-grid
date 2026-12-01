import { getDepartments, getEmployees } from '@/lib/data';
import { EmployeesBasicGrid } from './employees-basic-grid';

export default async function EmployeesBasicPage() {
  const employees = getEmployees();
  const departments = getDepartments();
  return <EmployeesBasicGrid initialRows={employees} departments={departments} />;
}
