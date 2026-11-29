import type { GridColumnGroup } from '@ishibashi0112/spreadsheet-grid/lite';
import { EmployeesGrid } from '../employees-grid';

// サーバーコンポーネントで定義した列のグループ(関数なし)を渡す
const groups: GridColumnGroup[] = [
  { key: 'basic', title: '基本情報', children: ['name', 'department', 'position'] },
  { key: 'contact', title: '連絡先', collapsible: { keep: ['email'] }, children: ['email', 'extension'] },
  {
    key: 'attendance',
    title: '勤怠',
    children: [
      { key: 'attCur', title: '今月', collapsible: true, children: ['curWorkDays', 'curOvertime', 'curPaidLeave'] },
      { key: 'attPrev', title: '先月', collapsible: true, children: ['prevWorkDays', 'prevOvertime', 'prevPaidLeave'] },
    ],
  },
];

export default function Page() {
  return <EmployeesGrid columnGroups={groups} closedColumnGroups={['attPrev']} />;
}
