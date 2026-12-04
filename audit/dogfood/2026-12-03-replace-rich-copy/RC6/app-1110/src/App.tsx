import { useEffect, useState } from 'react'
import { PurchaseGrid } from './PurchaseGrid'
import { GroupGrid, LabelGrid, ServerGrid, TreeGrid } from './OtherGrids'

const TABS = [
  { id: 'purchase', label: '発注明細', Component: PurchaseGrid },
  { id: 'tree', label: '部署予算', Component: TreeGrid },
  { id: 'group', label: '売上(地域別)', Component: GroupGrid },
  { id: 'label', label: '見積書', Component: LabelGrid },
  { id: 'server', label: '受注(サーバー)', Component: ServerGrid },
] as const

type TabId = (typeof TABS)[number]['id']

function readTab(): TabId {
  const hash = location.hash.slice(1)
  return (TABS.find((t) => t.id === hash)?.id ?? 'purchase') as TabId
}

export function App() {
  const [tab, setTab] = useState<TabId>(readTab)
  useEffect(() => {
    const onHash = () => setTab(readTab())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  const current = TABS.find((t) => t.id === tab)!
  return (
    <div className="app">
      <header>
        <h1>購買管理</h1>
        <nav className="tabs">
          {TABS.map((t) => (
            <button key={t.id} aria-current={t.id === tab ? 'page' : undefined} onClick={() => (location.hash = t.id)}>
              {t.label}
            </button>
          ))}
        </nav>
      </header>
      <current.Component key={tab} />
    </div>
  )
}
