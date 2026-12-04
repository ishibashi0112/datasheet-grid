import { useEffect, useRef, useState } from 'react';
import { SpreadsheetGrid, numberFormatter, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid';
import { createQuote, type QuoteLine } from '../data';
import { logEvent, rd6 } from '../fakeServer';

const columns: GridColumn<QuoteLine>[] = [
  { key: 'name', title: '項目', width: 200, editable: true },
  { key: 'qty', title: '数量', width: 80, align: 'right', editable: true, editor: { type: 'number' }, aggFunc: 'sum' },
  { key: 'unit', title: '単位', width: 70, editable: true },
  { key: 'price', title: '単価', width: 110, align: 'right', editable: true, editor: { type: 'number' }, valueFormatter: numberFormatter() },
  {
    key: 'amount',
    title: '金額',
    width: 120,
    align: 'right',
    editable: false,
    getValue: (row) => (row.kind === 'label' ? null : (row.qty ?? 0) * (row.price ?? 0)),
    valueFormatter: numberFormatter(),
    aggFunc: 'sum',
  },
];

export function LabelsView() {
  const gridRef = useRef<SpreadsheetGridHandle<QuoteLine>>(null);
  const [rows, setRows] = useState(createQuote);
  const [unsaved, setUnsaved] = useState(0);
  useEffect(() => {
    rd6.handles.labels = gridRef;
  }, []);
  return (
    <>
      <div className="toolbar">
        <span className="status" data-testid="summary">未保存 {unsaved} 行</span>
      </div>
      <div className="grid-area">
        <SpreadsheetGrid
          ref={gridRef}
          rows={rows}
          onRowsChange={(next) => {
            logEvent('labels:onRowsChange', { length: next.length });
            setRows(next);
          }}
          columns={columns}
          rowKeyGetter={(row) => row.id}
          labelRow={{ isLabelRow: (row) => row.kind === 'label', getLabel: (row) => row.name, sticky: true }}
          height="100%"
          trackChanges
          onChangesChange={(s) => setUnsaved(s.rowCount)}
          totalRow
        />
      </div>
    </>
  );
}
