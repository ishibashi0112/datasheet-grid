import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@ishibashi0112/spreadsheet-grid/style.css';
import './index.css';
import { routes } from './routes';

function App() {
  const [hash, setHash] = useState(() => location.hash.slice(2) || 'orders');
  useEffect(() => {
    const on = () => setHash(location.hash.slice(2) || 'orders');
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  const route = routes.find((r) => r.path === hash) ?? routes[0]!;
  const Page = route.Page;
  return (
    <>
      <header>
        <h1>受注管理</h1>
        {routes.map((r) => (
          <a key={r.path} href={`#/${r.path}`} className={r.path === route.path ? 'on' : ''}>
            {r.title}
          </a>
        ))}
      </header>
      <main>
        <Page key={route.path} />
      </main>
    </>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
