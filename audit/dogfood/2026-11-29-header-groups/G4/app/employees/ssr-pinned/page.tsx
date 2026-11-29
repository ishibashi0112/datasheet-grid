import { getEmployees } from '@/lib/employees';
import { EmployeesGrid } from '../employees-grid';

// 氏名・部署も左に固定(基本情報のグループが固定の境目で分かれる)
export default function Page() {
  return <EmployeesGrid initialRows={getEmployees()} pinLeft={['name', 'department']} />;
}
