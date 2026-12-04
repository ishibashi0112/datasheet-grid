import { useEffect, useRef, useState } from 'react';
import { DIFF, DECO, ONLY } from '../diffSetup';
import { SpreadsheetGrid, numberFormatter, type GridColumn, type GridRangeDecoration, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid';
import { createDepts, type Dept } from '../data';
import { logEvent, rd6 } from '../fakeServer';

const columns: GridColumn<Dept>[] = [
  { key: 'name', title: '部署', width: 240, editable: true },
  { key: 'headcount', title: '人数', width: 90, align: 'right', editable: true, editor: { type: 'number' }, aggFunc: 'sum' },
  { key: 'budget', title: '予算(万円)', width: 130, align: 'right', editable: true, editor: { type: 'number' }, aggFunc: 'sum', valueFormatter: numberFormatter() },
];

// 前の版: 第三課があった(今は無い = 削除)・第一課の人数が 10 だった(変更)・品質保証部は無かった(追加)
const treeBaseline: Dept[] = (() => {
  const base = createDepts().filter((r) => r.id !== 'dev-2').map((r) => (r.id === 'sales-1-1' ? { ...r, headcount: 10 } : r));
  const at = base.findIndex((r) => r.id === 'sales-1-2');
  base.splice(at + 1, 0, { id: 'sales-1-3', parentId: 'sales-1', name: '第三課', headcount: 4, budget: 1000 });
  return base;
})();
const treeDecos: GridRangeDecoration[] = [
  { id: 'tokyo', rowKeys: ['sales-1-1', 'sales-1-2'], columnKeys: ['headcount', 'budget'], label: '確認中', color: '#d97706', fill: true },
  { id: 'dev', rowKeys: ['dev', 'dev-1', 'dev-2'], columnKeys: ['name'], label: '開発', color: '#2563eb' },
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
          trackChanges={DIFF ? { baseline: treeBaseline, showRemoved: true, changedOnly: ONLY } : true}
          rangeDecorations={DECO ? treeDecos : undefined}
          onChangesChange={(s) => setUnsaved(s.rowCount)}
          totalRow
          find
        />
      </div>
    </>
  );
}
