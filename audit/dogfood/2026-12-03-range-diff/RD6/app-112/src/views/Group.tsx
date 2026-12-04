import { useEffect, useRef, useState } from 'react';
import { SpreadsheetGrid, numberFormatter, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid';
import { createSales, type Sale } from '../data';
import { logEvent, rd6 } from '../fakeServer';

const columns: GridColumn<Sale>[] = [
  { key: 'region', title: '地域', width: 100, rowGroup: true },
  { key: 'branch', title: '支店', width: 120, editable: true },
  { key: 'month', title: '月', width: 100 },
  { key: 'amount', title: '売上(万円)', width: 120, align: 'right', editable: true, editor: { type: 'number' }, aggFunc: 'sum', valueFormatter: numberFormatter() },
  { key: 'count', title: '件数', width: 90, align: 'right', editable: true, editor: { type: 'number' }, aggFunc: 'sum' },
];

export function GroupView() {
  const gridRef = useRef<SpreadsheetGridHandle<Sale>>(null);
  const [rows, setRows] = useState(createSales);
  const [unsaved, setUnsaved] = useState(0);
  useEffect(() => {
    rd6.handles.group = gridRef;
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
            logEvent('group:onRowsChange', { length: next.length });
            setRows(next);
          }}
          columns={columns}
          rowKeyGetter={(row) => row.id}
          height="100%"
          trackChanges
          onChangesChange={(s) => setUnsaved(s.rowCount)}
          totalRow
        />
      </div>
    </>
  );
}
