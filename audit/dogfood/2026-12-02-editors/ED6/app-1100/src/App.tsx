import { useEffect, useState } from 'react'
import '@ishibashi0112/spreadsheet-grid/style.css'
import { GroupView, LabelView, OrdersView, ServerView, TreeView } from './viewsV1'

const VIEWS = {
  orders: { label: '作業台帳', View: OrdersView },
  ssrm: { label: 'サーバー', View: ServerView },
  tree: { label: '設備の階層', View: TreeView },
  group: { label: 'グループ', View: GroupView },
  label: { label: '工程表', View: LabelView },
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
