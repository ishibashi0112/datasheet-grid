// 売上(行グループ: 地域 > 担当)
import { useEffect, useMemo, useRef, useState } from 'react';
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid';
import { makeSales, type Sale } from './data';
import { exposeHandle, log } from './log';

export function GroupPage() {
  const gridRef = useRef<SpreadsheetGridHandle<Sale>>(null);
  const [rows, setRows] = useState<Sale[]>(() => makeSales(600));
  useEffect(() => {
    exposeHandle('group', gridRef.current);
  });
  const columns = useMemo<GridColumn<Sale>[]>(
    () => [
      { key: 'region', title: '地域', width: 100, rowGroup: true },
      { key: 'rep', title: '担当', width: 100, rowGroup: true },
      { key: 'product', title: '商品', width: 140, editable: true },
      { key: 'qty', title: '数量', width: 90, align: 'right', editable: true, editor: { type: 'number' }, aggFunc: 'sum' },
      { key: 'amount', title: '金額', width: 120, align: 'right', editable: true, editor: { type: 'number' }, aggFunc: 'sum' },
    ],
    [],
  );
  return (
    <section>
      <div className="toolbar">
        <button onClick={() => gridRef.current?.expandAllGroups()}>すべて開く</button>
        <button onClick={() => gridRef.current?.collapseAllGroups()}>すべて閉じる</button>
        <button onClick={() => log('group', 'csv', gridRef.current?.exportCsv({ includeGroupRows: true }).split('\n').slice(0, 5))}>CSV</button>
      </div>
      <SpreadsheetGrid<Sale>
        ref={gridRef}
        rows={rows}
        onRowsChange={setRows}
        columns={columns}
        rowKeyGetter={(row) => row.id}
        includeGroupingInState
        onStateChange={(s) => log('group', 'onStateChange', s)}
        totalRow
        height={520}
        pagination={{ pageSize: 20 }}
        onPageChange={(info) => log('group', 'onPageChange', info)}
      />
    </section>
  );
}
