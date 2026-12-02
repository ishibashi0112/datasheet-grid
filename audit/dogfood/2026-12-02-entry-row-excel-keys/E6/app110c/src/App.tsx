import { useEffect, useState } from 'react'
import '@ishibashi0112/spreadsheet-grid/style.css'
import { OrdersPage } from './pages/Orders'
import { TreePage } from './pages/Tree'
import { GroupPage } from './pages/Group'
import { LabelPage } from './pages/Label'
import { SsrmPage } from './pages/Ssrm'
import { MinPage } from './pages/Min'

const PAGES = {
  orders: { title: '受注明細', Component: OrdersPage },
  tree: { title: '部署', Component: TreePage },
  group: { title: '売上', Component: GroupPage },
  label: { title: '見積', Component: LabelPage },
  ssrm: { title: '在庫(サーバー)', Component: SsrmPage },
  min: { title: '最小', Component: MinPage },
} as const
type PageKey = keyof typeof PAGES

const readHash = (): PageKey => {
  const key = window.location.hash.replace(/^#/, '').split('?')[0]
  return key && key in PAGES ? (key as PageKey) : 'orders'
}

export function App() {
  const [page, setPage] = useState<PageKey>(readHash)
  useEffect(() => {
    const onHash = () => setPage(readHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  const { Component } = PAGES[page]
  return (
    <div className="app">
      <nav className="tabs">
        {(Object.keys(PAGES) as PageKey[]).map((key) => (
          <a key={key} href={`#${key}`} aria-current={key === page ? 'page' : undefined}>
            {PAGES[key].title}
          </a>
        ))}
      </nav>
      <Component key={page} />
    </div>
  )
}
