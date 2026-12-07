import { ClientScene } from './ClientScene'
import { ManualScene } from './ManualScene'
import { ServerScene } from './ServerScene'

const scene = new URLSearchParams(location.search).get('scene') ?? 'client'

export function App() {
  return (
    <div className="app">
      <header>
        <h1>在庫と受注の管理</h1>
        <nav>
          <a href="?scene=client">在庫(手元)</a> / <a href="?scene=manual">在庫(アプリで絞る)</a> / <a href="?scene=server">在庫(サーバー)</a>
        </nav>
      </header>
      {scene === 'server' ? <ServerScene /> : scene === 'manual' ? <ManualScene /> : <ClientScene />}
    </div>
  )
}
