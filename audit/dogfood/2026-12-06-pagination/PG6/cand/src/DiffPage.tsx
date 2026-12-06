// 単価表の取り込み(差分の表示)
import { useEffect, useMemo, useRef, useState } from 'react';
import { SpreadsheetGrid, type GridColumn, type GridTrackChangesOptions, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid';
import { makeProducts, type Product } from './data';
import { exposeHandle, log } from './log';

const baseline = makeProducts(400);
function imported(): Product[] {
  // 取り込んだ版: 30 行ごとに単価を変え、7 行を消し、3 行を足す
  const out = baseline
    .filter((_, i) => i % 57 !== 5)
    .map((p, i) => (i % 30 === 3 ? { ...p, price: p.price + 500 } : p));
  out.splice(100, 0, { id: 'new-a', code: 'P-NEW-A', name: '新商品A', category: '文具', stock: 10, price: 300 });
  out.splice(250, 0, { id: 'new-b', code: 'P-NEW-B', name: '新商品B', category: '食品', stock: 5, price: 800 });
  out.push({ id: 'new-c', code: 'P-NEW-C', name: '新商品C', category: '家電', stock: 1, price: 12000 });
  return out;
}

export function DiffPage() {
  const gridRef = useRef<SpreadsheetGridHandle<Product>>(null);
  const [rows, setRows] = useState<Product[]>(imported);
  useEffect(() => {
    exposeHandle('diff', gridRef.current);
  });
  const columns = useMemo<GridColumn<Product>[]>(
    () => [
      { key: 'code', title: '品番', width: 110, readOnly: true },
      { key: 'name', title: '品名', width: 160, editable: true },
      { key: 'category', title: '区分', width: 90, editable: true },
      { key: 'stock', title: '在庫', width: 80, align: 'right', editable: true, editor: { type: 'number' } },
      { key: 'price', title: '単価', width: 100, align: 'right', editable: true, editor: { type: 'number' } },
    ],
    [],
  );
  const trackChanges = useMemo<GridTrackChangesOptions<Product>>(() => ({ baseline, showRemoved: true }), []);
  return (
    <section>
      <div className="toolbar">
        <button onClick={() => log('diff', 'next', gridRef.current?.goToNextChange())}>次の変更</button>
        <button onClick={() => log('diff', 'prev', gridRef.current?.goToPrevChange())}>前の変更</button>
      </div>
      <SpreadsheetGrid<Product>
        ref={gridRef}
        rows={rows}
        onRowsChange={setRows}
        columns={columns}
        rowKeyGetter={(row) => row.id}
        trackChanges={trackChanges}
        onChangesChange={(s) => log('diff', 'onChangesChange', s)}
        find={{ replace: true }}
        height={520}
        pagination={{ pageSize: 50 }}
        onPageChange={(info) => log('diff', 'onPageChange', info)}
      />
    </section>
  );
}
