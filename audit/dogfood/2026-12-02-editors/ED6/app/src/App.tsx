import { useEffect, useState } from 'react'
import '@ishibashi0112/spreadsheet-grid/style.css'
import { GroupView, LabelView, OrdersView, ServerView, TreeView } from './viewsV1'
import { MultiOrder } from './min/MultiOrder'
import { MinPinned } from './min/MinPinned'
import { GroupViewV2, LabelViewV2, OrdersViewV2, ServerViewV2, TreeViewV2 } from './viewsV2'

const GroupTagsV2 = () => <GroupViewV2 byTags />
const MinMultiGroup = () => <MultiOrder group />
const MinMultiSort = () => <MultiOrder group={false} />

const VIEWS = {
  orders: { label: '作業台帳', View: OrdersView },
  ssrm: { label: 'サーバー', View: ServerView },
  tree: { label: '設備の階層', View: TreeView },
  group: { label: 'グループ', View: GroupView },
  label: { label: '工程表', View: LabelView },
  'v2-orders': { label: '新: 作業台帳', View: OrdersViewV2 },
  'v2-ssrm': { label: '新: サーバー', View: ServerViewV2 },
  'v2-tree': { label: '新: 階層', View: TreeViewV2 },
  'v2-group': { label: '新: グループ', View: GroupViewV2 },
  'v2-group-tags': { label: '新: タグでグループ', View: GroupTagsV2 },
  'v2-label': { label: '新: 工程表', View: LabelViewV2 },
  'min-ms-group': { label: '最小: 複数選択のグループ', View: MinMultiGroup },
  'min-ms-sort': { label: '最小: 複数選択の並べ替え', View: MinMultiSort },
  'min-pinned': { label: '最小: 固定行と外の入力欄', View: MinPinned },
} as const
type ViewKey = keyof typeof VIEWS

const readHash = (): ViewKey => {
  const key = location.hash.replace('#', '')
  return key in VIEWS ? (key as ViewKey) : 'orders'
}

export function App() {
  const [view, setView] = useState<ViewKey>(readHash)
  useEffect(() => {
    const onHash = () => setView(readHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  const { View } = VIEWS[view]
  return (
    <div className="app">
      <nav className="tabs">
        {(Object.keys(VIEWS) as ViewKey[]).map((key) => (
          <a key={key} href={`#${key}`} aria-current={key === view ? 'page' : undefined}>
            {VIEWS[key].label}
          </a>
        ))}
      </nav>
      <View key={view} />
    </div>
  )
}
