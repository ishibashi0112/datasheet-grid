import type { GridColumnGroup } from '@ishibashi0112/spreadsheet-grid/lite';
import { EmployeesGrid } from '../employees-grid';

// サーバーコンポーネントで renderHeader つきの列のグループを渡す(関数を含む)
const groups: GridColumnGroup[] = [
  {
    key: 'basic',
    title: '基本情報',
    renderHeader: (ctx) => <b>{ctx.group.title}</b>,
    children: ['name', 'department', 'position'],
  },
];

export default function Page() {
  return <EmployeesGrid columnGroups={groups} />;
}
