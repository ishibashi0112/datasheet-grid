// 最小再現: 合計行のすぐ上の最後の行の枠(範囲の飾り / 選択範囲)の下の線
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { SpreadsheetGrid, type GridColumn } from '@ishibashi0112/spreadsheet-grid';
import '@ishibashi0112/spreadsheet-grid/style.css';

type Row = { id: number; q1: number; q2: number };
const rows: Row[] = Array.from({ length: 50 }, (_, i) => ({ id: i, q1: i * 100, q2: i * 7 }));
const columns: GridColumn<Row>[] = [
  { key: 'q1', title: '1Q', width: 120, align: 'right', aggFunc: 'sum' },
  { key: 'q2', title: '2Q', width: 120, align: 'right', aggFunc: 'sum' },
];
const extra = { rangeDecorations: [{ id: 'last', rowKeys: [49], columnKeys: ['q1'], label: '高橋', color: '#c026d3' }] };
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SpreadsheetGrid rows={rows} columns={columns} rowKeyGetter={(row) => row.id} height={360} totalRow {...(extra as object)} />
  </StrictMode>,
);
