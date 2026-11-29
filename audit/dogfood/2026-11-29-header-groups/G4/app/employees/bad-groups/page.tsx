import type { GridColumnGroup } from '@ishibashi0112/spreadsheet-grid/lite';
import { EmployeesGrid } from '../employees-grid';

// 書き間違いのある列のグループ(開発時の警告を見る)
const groups: GridColumnGroup[] = [
  { key: 'basic', title: '基本情報', children: ['name', 'department', 'position', 'mobile'] },
  { key: 'contact', title: '連絡先', children: ['email', 'extension', 'name'] },
  { key: 'contact', title: '連絡先2', children: ['joinedAt'] },
  { key: 'empty', title: '空', children: ['nothing'] },
];

export default function Page() {
  return <EmployeesGrid columnGroups={groups} closedColumnGroups={['basic', 'nope']} />;
}
