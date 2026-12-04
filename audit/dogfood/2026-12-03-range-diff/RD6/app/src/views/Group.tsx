import { useEffect, useRef, useState } from 'react';
import { DIFF, DECO, ONLY } from '../diffSetup';
import { SpreadsheetGrid, numberFormatter, type GridColumn, type GridRangeDecoration, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid';
import { createSales, type Sale } from '../data';
import { logEvent, rd6 } from '../fakeServer';

const columns: GridColumn<Sale>[] = [
  { key: 'region', title: '地域', width: 100, rowGroup: true },
  { key: 'branch', title: '支店', width: 120, editable: true },
  { key: 'month', title: '月', width: 100 },
  { key: 'amount', title: '売上(万円)', width: 120, align: 'right', editable: true, editor: { type: 'number' }, aggFunc: 'sum', valueFormatter: numberFormatter() },
  { key: 'count', title: '件数', width: 90, align: 'right', editable: true, editor: { type: 'number' }, aggFunc: 'sum' },
];

// 前の版: id 99 の行があった(削除)・id 1 の売上が違った(変更)・id 18 は無かった(追加)
const groupBaseline: Sale[] = (() => {
  const base = createSales().filter((r) => r.id !== 18).map((r) => (r.id === 1 ? { ...r, amount: r.amount + 1 } : r));
  base.splice(2, 0, { id: 99, region: '関東', branch: '千葉', month: '2026-09', amount: 500, count: 5 });
  return base;
})();
const groupDecos: GridRangeDecoration[] = [{ id: 'kanto', rowKeys: [1, 2, 3, 4], columnKeys: ['amount', 'count'], label: '確認中', color: '#d97706', fill: true }];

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
          trackChanges={DIFF ? { baseline: groupBaseline, showRemoved: true, changedOnly: ONLY } : true}
          rangeDecorations={DECO ? groupDecos : undefined}
          onChangesChange={(s) => setUnsaved(s.rowCount)}
          totalRow
        />
      </div>
    </>
  );
}
