// 最小再現: theme="dark"(デザインシステムのテーマなし)でガイドの例の色の名札
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { SpreadsheetGrid, type GridColumn } from '@ishibashi0112/spreadsheet-grid';
import '@ishibashi0112/spreadsheet-grid/style.css';

type Row = { id: number; q1: number; q2: number; q3: number };
const rows: Row[] = Array.from({ length: 20 }, (_, i) => ({ id: i, q1: i * 100, q2: i * 200, q3: i * 300 }));
const columns: GridColumn<Row>[] = [
  { key: 'q1', title: '1Q', width: 120, align: 'right' },
  { key: 'q2', title: '2Q', width: 120, align: 'right' },
  { key: 'q3', title: '3Q', width: 120, align: 'right' },
];
const theme = new URLSearchParams(location.search).get('theme') === 'light' ? 'light' : 'dark';
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SpreadsheetGrid
      rows={rows}
      columns={columns}
      rowKeyGetter={(row) => row.id}
      theme={theme}
      height={400}
      rangeDecorations={[
        { id: 'review', rowKeys: [6, 7, 8], columnKeys: ['q2', 'q3'], label: '確認中', color: '#d97706', fill: true },
        { id: 'sato', rowKeys: [3], columnKeys: ['q1'], label: '佐藤', color: '#2563eb' },
        { id: 'ai', rowKeys: [11, 12], columnKeys: ['q1'], label: 'AI が更新', color: '#7c3aed' },
        { id: 'def', rowKeys: [14], columnKeys: ['q2'], label: '既定の色' },
      ]}
    />
  </StrictMode>,
);
