import { OrdersView } from './views/Orders';
import { PricesView } from './views/Prices';
import { ServerSideView } from './views/ServerSide';
import { TreeView } from './views/Tree';
import { GroupView } from './views/Group';
import { LabelsView } from './views/Labels';

const VIEWS = [
  { id: 'orders', title: '受注明細', Component: OrdersView },
  { id: 'prices', title: '価格表', Component: PricesView },
  { id: 'ssrm', title: '顧客(サーバー)', Component: ServerSideView },
  { id: 'tree', title: '部署予算', Component: TreeView },
  { id: 'group', title: '地域別売上', Component: GroupView },
  { id: 'labels', title: '見積明細', Component: LabelsView },
] as const;

export function App() {
  const params = new URLSearchParams(location.search);
  const current = VIEWS.find((v) => v.id === params.get('view')) ?? VIEWS[0];
  const { Component } = current;
  return (
    <div className="app">
      <h1>受注管理</h1>
      <nav className="tabs">
        {VIEWS.map((v) => (
          <a key={v.id} href={`?view=${v.id}`} aria-current={v.id === current.id ? 'page' : undefined}>
            {v.title}
          </a>
        ))}
      </nav>
      <Component />
    </div>
  );
}
