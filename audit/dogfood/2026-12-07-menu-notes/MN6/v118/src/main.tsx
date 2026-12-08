import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { AppStandard } from './AppStandard'
import './index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {new URLSearchParams(location.search).get('app') === 'standard' ? <AppStandard /> : <App />}
  </StrictMode>,
)
