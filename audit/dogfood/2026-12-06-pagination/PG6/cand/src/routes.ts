import type { ComponentType } from 'react';
import { DiffPage } from './DiffPage';
import { GroupPage } from './GroupPage';
import { LabelPage } from './LabelPage';
import { OrdersPage } from './OrdersPage';
import { SsrmPage } from './SsrmPage';
import { TreePage } from './TreePage';
import { MinGroup } from './min/MinGroup';
import { MinSsrm } from './min/MinSsrm';
import { MinInit } from './min/MinInit';

export const routes: Array<{ path: string; title: string; Page: ComponentType }> = [
  { path: 'orders', title: '受注', Page: OrdersPage },
  { path: 'ssrm', title: '商品(サーバー)', Page: SsrmPage },
  { path: 'tree', title: '部署予算(ツリー)', Page: TreePage },
  { path: 'group', title: '売上(グループ)', Page: GroupPage },
  { path: 'label', title: '見積(ラベル行)', Page: LabelPage },
  { path: 'diff', title: '単価の取り込み(差分)', Page: DiffPage },
  { path: 'min-group', title: '再現: グループ', Page: MinGroup },
  { path: 'min-ssrm', title: '再現: SSRM', Page: MinSsrm },
  { path: 'min-init', title: '再現: 初期ページ', Page: MinInit },
];
