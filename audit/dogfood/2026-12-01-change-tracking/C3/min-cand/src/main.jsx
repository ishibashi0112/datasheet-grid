import { StrictMode, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { SpreadsheetGrid } from '@ishibashi0112/spreadsheet-grid';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';
import '@ishibashi0112/spreadsheet-grid/style.css';

// 固定列の入力エラーのセル(半透明の背景)の下に、横にスクロールした中央の列の文字が透けるか
const columns = [
  { key: 'name', title: 'Name', width: 150, pinned: 'left', validate: ({ value }) => (String(value ?? '') === '' ? 'Required' : true) },
  { key: 'en', title: 'Name (EN)', width: 200 },
  { key: 'email', title: 'Email', width: 260 },
  { key: 'dept', title: 'Dept', width: 200 },
  { key: 'x', title: 'X', width: 300 },
];
const initial = Array.from({ length: 20 }, (_, i) => ({ id: i + 1, name: i === 3 ? '' : `名前 ${i + 1}`, en: `English Name Number ${i + 1}`, email: `user${i + 1}@example.com`, dept: 'Sales', x: '' }));
function App() {
  const [rows, setRows] = useState(initial);
  const ref = useRef(null);
  useEffect(() => { window.__grid = ref.current; });
  const track = new URLSearchParams(location.search).get('track') === '1';
  return (
    <div style={{ width: 600, padding: 16 }}>
      <SpreadsheetGrid ref={ref} rows={rows} onRowsChange={setRows} rowKeyGetter={(r) => r.id} columns={columns} localeText={localeTextEn} height={360} {...(track ? { trackChanges: true } : {})} />
    </div>
  );
}
createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>);
