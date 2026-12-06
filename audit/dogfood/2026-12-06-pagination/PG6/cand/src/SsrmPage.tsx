// 商品マスタ(serverSide = dataSource)
import { useEffect, useMemo, useRef } from 'react';
import {
  SpreadsheetGrid,
  type GridColumn,
  type ServerSideDataSource,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid';
import type { Product } from './data';
import { fetchProducts, updateProducts } from './fakeServer';
import { exposeHandle, log } from './log';

export function SsrmPage() {
  const gridRef = useRef<SpreadsheetGridHandle<Product>>(null);
  useEffect(() => {
    exposeHandle('ssrm', gridRef.current);
  });

  const dataSource = useMemo<ServerSideDataSource<Product>>(
    () => ({
      getRows: async (p) => {
        log('ssrm', 'getRows', { startIndex: p.startIndex, endIndex: p.endIndex, query: p.query });
        return fetchProducts(p);
      },
      updateRows: async ({ updates }) => {
        log('ssrm', 'updateRows', updates.map((u) => ({ rowKey: u.rowKey, rowIndex: u.rowIndex, changes: u.changes })));
        await updateProducts(updates);
      },
      initialRowCount: 20000,
      blockSize: 100,
    }),
    [],
  );

  const columns = useMemo<GridColumn<Product>[]>(
    () => [
      { key: 'code', title: '品番', width: 120, pinned: 'left', readOnly: true },
      { key: 'name', title: '品名', width: 180, editable: true },
      {
        key: 'category', title: '区分', width: 100, editable: true,
        editor: { type: 'select', options: ['文具', '家具', '食品', '家電', '衣料'].map((v) => ({ value: v, label: v })) },
        filterType: 'set', filterOptions: ['文具', '家具', '食品', '家電', '衣料'].map((v) => ({ value: v, label: v })),
      },
      { key: 'stock', title: '在庫', width: 90, align: 'right', editable: true, editor: { type: 'number' }, filterType: 'number' },
      { key: 'price', title: '単価', width: 100, align: 'right', editable: true, editor: { type: 'number' } },
    ],
    [],
  );

  return (
    <section>
      <div className="toolbar">
        <button onClick={() => gridRef.current?.refreshServerSide()}>サーバーから取り直す</button>
      </div>
      <SpreadsheetGrid<Product>
        ref={gridRef}
        dataSource={dataSource}
        columns={columns}
        rowKeyGetter={(row) => row.id}
        height={520}
        pagination={{ pageSize: 100, pageSizeOptions: [50, 100, 200] }}
        onPageChange={(info) => log('ssrm', 'onPageChange', info)}
        onStateChange={(s) => log('ssrm', 'onStateChange', s)}
        onServerSideWriteError={(error) => log('ssrm', 'writeError', String(error))}
      />
    </section>
  );
}
