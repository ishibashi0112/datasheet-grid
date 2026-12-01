import { getDepartments, getEmployees } from '@/lib/data';
import { EmployeesGrid } from './employees-grid';

export default async function EmployeesPage() {
  // DB の代わり。部署の候補もサーバーで作ってデータとして渡す
  const employees = getEmployees();
  const departments = getDepartments();
  return <EmployeesGrid initialRows={employees} departments={departments} />;
}
