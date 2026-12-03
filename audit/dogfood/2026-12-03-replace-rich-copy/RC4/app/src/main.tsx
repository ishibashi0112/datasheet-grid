import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@ishibashi0112/spreadsheet-grid/style.css';
import './app.css';
import { App } from './App';
import { Min } from './Min';

const isMin = new URLSearchParams(location.search).has('min');

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isMin ? <Min /> : <App />}
  </StrictMode>,
);
