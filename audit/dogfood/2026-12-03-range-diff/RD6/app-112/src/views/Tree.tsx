import { useEffect, useRef, useState } from 'react';
import { SpreadsheetGrid, numberFormatter, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid';
import { createDepts, type Dept } from '../data';
import { logEvent, rd6 } from '../fakeServer';

const columns: GridColumn<Dept>[] = [
  { key: 'name', title: '部署', width: 240, editable: true },
  { key: 'headcount', title: '人数', width: 90, align: 'right', editable: true, editor: { type: 'number' }, aggFunc: 'sum' },
  { key: 'budget', title: '予算(万円)', width: 130, align: 'right', editable: true, editor: { type: 'number' }, aggFunc: 'sum', valueFormatter: numberFormatter() },
];

export function TreeView() {
  const gridRef = useRef<SpreadsheetGridHandle<Dept>>(null);
  const [rows, setRows] = useState(createDepts);
  const [unsaved, setUnsaved] = useState(0);
  useEffect(() => {
    rd6.handles.tree = gridRef;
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
            logEvent('tree:onRowsChange', { length: next.length });
            setRows(next);
          }}
          columns={columns}
          rowKeyGetter={(row) => row.id}
          treeData={{ getParentKey: (row) => row.parentId, column: 'name', defaultOpenDepth: 2 }}
          height="100%"
          trackChanges
          onChangesChange={(s) => setUnsaved(s.rowCount)}
          totalRow
          find
        />
      </div>
    </>
  );
}
