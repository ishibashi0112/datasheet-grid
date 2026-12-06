import { useState, type RefObject } from 'react';
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid';
import type { InvoiceLine } from './data';

// 見積の下書き(結合なしの素の表)。コピーした明細を貼る先として使う
const draftColumns: GridColumn<InvoiceLine>[] = [
  { key: 'invoiceNo', title: '請求番号', width: 130 },
  { key: 'customer', title: '取引先', width: 150 },
  { key: 'itemCode', title: '品目', width: 150 },
  { key: 'qty', title: '数量', width: 80, align: 'right', editor: { type: 'number' } },
  { key: 'unit', title: '単位', width: 70 },
  { key: 'unitPrice', title: '単価', width: 100, align: 'right', editor: { type: 'number' } },
];

let seq = 0;
const emptyRow = (): InvoiceLine => ({
  id: `D-${++seq}`,
  kind: 'line',
  invoiceNo: '',
  customer: '',
  itemCode: null,
  qty: null,
  unit: '',
  unitPrice: null,
});

export function DraftGrid({ gridRef, dark }: { gridRef: RefObject<SpreadsheetGridHandle<InvoiceLine> | null>; dark: boolean }) {
  const [rows, setRows] = useState<InvoiceLine[]>(() => Array.from({ length: 12 }, emptyRow));
  return (
    <div style={{ height: 260 }}>
      <SpreadsheetGrid
        ref={gridRef}
        rows={rows}
        onRowsChange={setRows}
        columns={draftColumns}
        rowKeyGetter={(row) => row.id}
        createRow={emptyRow}
        height="100%"
        theme={dark ? 'dark' : 'light'}
      />
    </div>
  );
}
