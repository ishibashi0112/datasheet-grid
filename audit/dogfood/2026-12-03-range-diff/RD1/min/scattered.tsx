// 最小再現: 離れた行の飾り。下へスクロールすると、見えている枠に名札が出ない
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { SpreadsheetGrid, type GridColumn } from '@ishibashi0112/spreadsheet-grid';
import '@ishibashi0112/spreadsheet-grid/style.css';

type Row = { id: number; name: string; amount: number };
const rows: Row[] = Array.from({ length: 300 }, (_, i) => ({ id: i, name: `科目 ${i}`, amount: i * 100 }));
const columns: GridColumn<Row>[] = [
  { key: 'name', title: '科目', width: 160 },
  { key: 'amount', title: '金額', width: 120, align: 'right' },
];
const needsApproval = rows.filter((r) => r.id % 20 === 5).map((r) => r.id);
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SpreadsheetGrid
      rows={rows}
      columns={columns}
      rowKeyGetter={(row) => row.id}
      height={420}
      rangeDecorations={[{ id: 'approval', rowKeys: needsApproval, columnKeys: ['amount'], label: '要承認', color: '#dc2626', lineStyle: 'dashed' }]}
    />
  </StrictMode>,
);
