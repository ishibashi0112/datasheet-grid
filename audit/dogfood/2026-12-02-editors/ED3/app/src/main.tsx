import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { App } from './App'
import { MinTip } from './MinTip'
import { MinWarn } from './MinWarn'
import { MinDel } from './MinDel'
const MIN = new URLSearchParams(location.search).get('min')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {MIN === 'tip' ? <MinTip /> : MIN === 'warn' ? <MinWarn /> : MIN === 'del' ? <MinDel /> : <App />}
  </StrictMode>,
)
