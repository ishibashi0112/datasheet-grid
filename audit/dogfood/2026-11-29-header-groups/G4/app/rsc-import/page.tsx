import { employeeColumnGroups, employeeColumns } from '../employees/columns';

// サーバーコンポーネントで列定義のファイル(/lite の numberFormatter を import している)を読む
export default function Page() {
  return (
    <div>
      groups: {employeeColumnGroups.length} / columns: {employeeColumns.length}
    </div>
  );
}
