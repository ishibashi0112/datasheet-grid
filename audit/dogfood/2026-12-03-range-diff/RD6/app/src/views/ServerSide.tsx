import { useEffect, useMemo, useRef } from 'react';
import { DIFF, DECO } from '../diffSetup';
import {
  SpreadsheetGrid,
  numberFormatter,
  type GridColumn,
  type ServerSideDataSource,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid';
import { createCustomers, type Customer } from '../data';
import { fetchCustomers, rd6, updateCustomers } from '../fakeServer';

const columns: GridColumn<Customer>[] = [
  { key: 'id', title: 'ID', width: 80, editable: false },
  { key: 'name', title: '顧客名', width: 200, editable: true },
  { key: 'prefecture', title: '都道府県', width: 110, editable: true },
  { key: 'rank', title: 'ランク', width: 80, editable: true, editor: { type: 'select', options: ['A', 'B', 'C'].map((v) => ({ value: v, label: v })) } },
  { key: 'sales', title: '売上', width: 120, align: 'right', editable: true, editor: { type: 'number' }, valueFormatter: numberFormatter() },
];

// serverSide では baseline は効かないはず(ガイド)
const ssrmBaseline = createCustomers(50).map((r) => (r.id === 2 ? { ...r, sales: 0 } : r));

export function ServerSideView() {
  const gridRef = useRef<SpreadsheetGridHandle<Customer>>(null);
  useEffect(() => {
    rd6.handles.ssrm = gridRef;
  }, []);
  const dataSource = useMemo<ServerSideDataSource<Customer>>(
    () => ({
      getRows: ({ startIndex, endIndex, query, signal }) => fetchCustomers(startIndex, endIndex, query, signal),
      updateRows: async ({ updates }) => {
        await updateCustomers(updates);
      },
      initialRowCount: 10_000,
    }),
    [],
  );
  return (
    <div className="grid-area">
      <SpreadsheetGrid
        ref={gridRef}
        dataSource={dataSource}
        columns={columns}
        rowKeyGetter={(row) => row.id}
        height="100%"
        enableGlobalFilter
        trackChanges={DIFF ? { baseline: ssrmBaseline, showRemoved: true } : undefined}
        rangeDecorations={DECO ? [{ id: 's1', rowKeys: [2, 3, 9000], columnKeys: ['name', 'sales'], label: '確認中', color: '#d97706' }] : undefined}
      />
    </div>
  );
}
