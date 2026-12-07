// 最小再現(1 ファイル): 見出しのフィルター欄
import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@ishibashi0112/spreadsheet-grid/style.css';
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid';

type Item = { id: number; name: string; stock: number; arrival: string };
const initial: Item[] = Array.from({ length: 20 }, (_, i) => ({
  id: i + 1,
  name: ['ボルト', 'ナット', 'ワッシャー'][i % 3] + ` ${i + 1}`,
  stock: (i * 137) % 2000,
  arrival: `2026-${String((i % 12) + 1).padStart(2, '0')}-10`,
}));
const columns: GridColumn<Item>[] = [
  { key: 'name', title: '品名', width: 160, filterType: 'text' },
  { key: 'stock', title: '在庫', width: 120, filterType: 'number', editor: { type: 'number' } },
  { key: 'arrival', title: '入荷日', width: 160, filterType: 'dateSet' },
];
const w = window as unknown as { __grid?: SpreadsheetGridHandle<Item> | null; __rows?: Item[] };

function App() {
  const [rows, setRows] = useState(initial);
  w.__rows = rows;
  return (
    <div style={{ height: 500, padding: 16 }}>
      <input aria-label="ページの入力欄" />
      <SpreadsheetGrid
        ref={(h) => { w.__grid = h; }}
        rows={rows}
        onRowsChange={setRows}
        rowKeyGetter={(r) => r.id}
        columns={columns}
        headerFilters={{ operators: true }}
        filterConditions={2}
        height="100%"
      />
    </div>
  );
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
