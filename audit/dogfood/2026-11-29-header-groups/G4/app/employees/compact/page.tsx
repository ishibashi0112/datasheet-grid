import { getEmployees } from '@/lib/employees';
import { EmployeesGrid } from '../employees-grid';

export default function Page() {
  return <EmployeesGrid initialRows={getEmployees()} pinLeft={['name']} compact />;
}
