import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@ishibashi0112/spreadsheet-grid/style.css'
import { RevertRepro } from './RevertRepro'
import { RevertRowsRepro } from './RevertRowsRepro'
import { TreeOnlyRepro } from './TreeOnlyRepro'

const mode = new URLSearchParams(location.search).get('mode')
createRoot(document.getElementById('root')!).render(
  <StrictMode>{mode === 'rows' ? <RevertRowsRepro /> : mode === 'treeonly' ? <TreeOnlyRepro /> : <RevertRepro />}</StrictMode>,
)
