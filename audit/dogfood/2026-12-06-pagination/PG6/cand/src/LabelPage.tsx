// 見積の明細(ラベル行)
import { useEffect, useMemo, useRef, useState } from 'react';
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid';
import { makeQuote, type QuoteLine } from './data';
import { exposeHandle, log } from './log';

export function LabelPage() {
  const gridRef = useRef<SpreadsheetGridHandle<QuoteLine>>(null);
  const [rows, setRows] = useState<QuoteLine[]>(makeQuote);
  useEffect(() => {
    exposeHandle('label', gridRef.current);
  });
  const columns = useMemo<GridColumn<QuoteLine>[]>(
    () => [
      { key: 'code', title: 'コード', width: 90, readOnly: true },
      { key: 'name', title: '名称', width: 200, editable: true },
      { key: 'qty', title: '数量', width: 80, align: 'right', editable: true, editor: { type: 'number' }, aggFunc: 'sum' },
      { key: 'unitPrice', title: '単価', width: 110, align: 'right', editable: true, editor: { type: 'number' } },
      {
        key: 'amount', title: '金額', width: 120, align: 'right', aggFunc: 'sum',
        getValue: (r) => (r.qty ?? 0) * (r.unitPrice ?? 0),
        valueFormatter: ({ value }) => (value == null ? '' : `¥${Number(value).toLocaleString('ja-JP')}`),
      },
    ],
    [],
  );
  return (
    <section>
      <div className="toolbar">
        <button onClick={() => log('label', 'csv', gridRef.current?.exportCsv({ includeLabelRows: true }).split('\n').slice(0, 4))}>CSV</button>
      </div>
      <SpreadsheetGrid<QuoteLine>
        ref={gridRef}
        rows={rows}
        onRowsChange={(next) => {
          setRows(next);
          log('label', 'onRowsChange', next.length);
        }}
        columns={columns}
        rowKeyGetter={(row) => row.id}
        labelRow={{ isLabelRow: (r) => r.kind === 'label', getLabel: (r) => r.name, sticky: true }}
        totalRow
        fillHandle
        height={520}
        pagination={{ pageSize: 20 }}
        onPageChange={(info) => log('label', 'onPageChange', info)}
      />
    </section>
  );
}
