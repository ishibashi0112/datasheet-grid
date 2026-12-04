import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@ishibashi0112/spreadsheet-grid/style.css'
import { RevertRowsRepro } from './RevertRowsRepro'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RevertRowsRepro />
  </StrictMode>,
)
