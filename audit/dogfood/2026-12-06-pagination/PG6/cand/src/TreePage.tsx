// 部署の予算(treeData)
import { useEffect, useMemo, useRef, useState } from 'react';
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid';
import { REPS, makeDepts, type Dept } from './data';
import { exposeHandle, log } from './log';

const yen = (v: unknown) => (v == null || v === '' ? '' : `¥${Number(v).toLocaleString('ja-JP')}`);

export function TreePage() {
  const gridRef = useRef<SpreadsheetGridHandle<Dept>>(null);
  const [rows, setRows] = useState<Dept[]>(makeDepts);
  useEffect(() => {
    exposeHandle('tree', gridRef.current);
  });
  const columns = useMemo<GridColumn<Dept>[]>(
    () => [
      { key: 'name', title: '部署', width: 240, editable: true },
      { key: 'head', title: '責任者', width: 100, editable: true, editor: { type: 'select', options: REPS.map((r) => ({ value: r, label: r })) } },
      { key: 'budget', title: '予算', width: 140, align: 'right', editable: true, editor: { type: 'number' }, aggFunc: 'sum', valueFormatter: ({ value }) => yen(value) },
      { key: 'members', title: '人数', width: 80, align: 'right', editable: true, editor: { type: 'number' }, aggFunc: 'sum' },
    ],
    [],
  );
  return (
    <section>
      <div className="toolbar">
        <button onClick={() => gridRef.current?.expandAllTreeRows()}>すべて開く</button>
        <button onClick={() => gridRef.current?.collapseAllTreeRows()}>すべて閉じる</button>
      </div>
      <SpreadsheetGrid<Dept>
        ref={gridRef}
        rows={rows}
        onRowsChange={(next) => {
          setRows(next);
          log('tree', 'onRowsChange', next.length);
        }}
        columns={columns}
        rowKeyGetter={(row) => row.id}
        treeData={{ getParentKey: (row) => row.parentId, column: 'name', defaultOpenDepth: 1 }}
        onTreeRowOpenChange={(e) => log('tree', 'onTreeRowOpenChange', e)}
        onStateChange={(s) => log('tree', 'onStateChange', s)}
        trackChanges
        totalRow
        height={520}
        pagination={{ pageSize: 20 }}
        onPageChange={(info) => log('tree', 'onPageChange', info)}
      />
    </section>
  );
}
