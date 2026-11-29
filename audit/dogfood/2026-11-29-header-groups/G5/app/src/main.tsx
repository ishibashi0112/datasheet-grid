import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import './index.css'

// ?scale=0.8 で、拡大縮小した箱(transform: scale)の中に置く(埋め込み先が縮小表示する画面の想定)
const scale = Number(new URLSearchParams(location.search).get('scale') ?? '1')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {scale !== 1 ? (
      <div style={{ transform: `scale(${scale})`, transformOrigin: '0 0', width: `${100 / scale}%` }}>
        <App />
      </div>
    ) : (
      <App />
    )}
  </StrictMode>,
)
