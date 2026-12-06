import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid';
import { itemColumns, yen } from '../columns';
import { makeBom, makeItems, makeLabeledItems, type BomRow, type Item, type LabelOrItem } from '../data';
import { ssrmDataSource } from '../fakeServer';
import { diffRows, log } from '../log';

const rowKeyGetter = (row: { id: string }) => row.id;

function useLoggedRows<T extends { id: string }>(initial: () => T[]) {
  const [rows, setRows] = useState<T[]>(initial);
  const ref = useRef(rows);
  const onRowsChange = useCallback((next: T[]) => {
    log('onRowsChange', diffRows(ref.current, next));
    ref.current = next;
    setRows(next);
  }, []);
  return [rows, onRowsChange] as const;
}

function useExposeGrid<T>(gridRef: React.RefObject<SpreadsheetGridHandle<T> | null>) {
  useEffect(() => {
    window.__grid = gridRef.current;
  });
}

const commonLog = {
  onStateChange: (s: unknown) => log('onStateChange', s),
  onActiveCellChange: (cell: { rowIndex: number; colIndex: number; rowKey: unknown; columnKey: string } | null) =>
    log('onActiveCellChange', cell ? { rowIndex: cell.rowIndex, colIndex: cell.colIndex, rowKey: cell.rowKey, columnKey: cell.columnKey } : null),
  onUndoRedoStateChange: (s: unknown) => log('onUndoRedoStateChange', s),
};

/** 分類ごとの行グループ */
export function GroupScene() {
  const gridRef = useRef<SpreadsheetGridHandle<Item>>(null);
  useExposeGrid(gridRef);
  const [rows, onRowsChange] = useLoggedRows(() => makeItems(400, 3));
  const columns = useMemo<GridColumn<Item>[]>(
    () => itemColumns.map((c) => (c.key === 'category' ? { ...c, rowGroup: true, groupLabel: 'formatted' as const } : c)),
    [],
  );
  return (
    <section>
      <h1>分類ごとの在庫</h1>
      <div style={{ height: 560 }}>
        <SpreadsheetGrid<Item>
          ref={gridRef}
          ariaLabel="分類ごとの在庫"
          rows={rows}
          onRowsChange={onRowsChange}
          columns={columns}
          rowKeyGetter={rowKeyGetter}
          height="100%"
          totalRow
          fillHandle
          {...commonLog}
        />
      </div>
    </section>
  );
}

const isLabel = (row: LabelOrItem): row is { id: string; kind: 'label'; title: string } => 'kind' in row && row.kind === 'label';

/** 仕入れ先の見出し行 + 高さの変わる行 */
export function LabelScene() {
  const gridRef = useRef<SpreadsheetGridHandle<LabelOrItem>>(null);
  useExposeGrid(gridRef);
  const [rows, onRowsChange] = useLoggedRows<LabelOrItem>(() => makeLabeledItems(300));
  const columns = useMemo<GridColumn<LabelOrItem>[]>(
    () =>
      (itemColumns as unknown as GridColumn<LabelOrItem>[]).map((c) =>
        c.key === 'memo' ? { ...c, autoHeight: true, width: 220, editor: { type: 'text', multiline: true } } : c,
      ),
    [],
  );
  return (
    <section>
      <h1>仕入れ先ごとの在庫</h1>
      <div style={{ height: 560 }}>
        <SpreadsheetGrid
          ref={gridRef}
          ariaLabel="仕入れ先ごとの在庫"
          rows={rows}
          onRowsChange={onRowsChange}
          columns={columns}
          rowKeyGetter={rowKeyGetter}
          height="100%"
          autoHeight
          labelRow={{
            isLabelRow: isLabel,
            getLabel: (row) => row.title,
            sticky: true,
            render: ({ label, sectionRowCount }) => (
              <>
                <strong>{label}</strong> <span style={{ color: '#888' }}>{sectionRowCount} 件</span>
              </>
            ),
          }}
          {...commonLog}
        />
      </div>
    </section>
  );
}

const bomColumns: GridColumn<BomRow>[] = [
  { key: 'name', title: '名前', width: 240, editable: true },
  { key: 'code', title: 'コード', width: 110, readOnly: true },
  { key: 'qty', title: '員数', width: 80, align: 'right', editable: true, editor: { type: 'number', min: 0 } },
  { key: 'price', title: '単価', width: 100, align: 'right', editable: true, editor: { type: 'number' }, valueFormatter: yen },
  {
    key: 'amount',
    title: '金額',
    width: 120,
    align: 'right',
    readOnly: true,
    getValue: (row) => (row.qty == null || row.price == null ? null : row.qty * row.price),
    valueFormatter: yen,
    aggFunc: 'sum',
  },
  { key: 'memo', title: 'メモ', width: 200, editable: true },
];

/** 部品表(ツリーデータ) */
export function TreeScene() {
  const gridRef = useRef<SpreadsheetGridHandle<BomRow>>(null);
  useExposeGrid(gridRef);
  const [rows, onRowsChange] = useLoggedRows(makeBom);
  return (
    <section>
      <h1>部品表</h1>
      <div style={{ height: 560 }}>
        <SpreadsheetGrid<BomRow>
          ref={gridRef}
          ariaLabel="部品表"
          rows={rows}
          onRowsChange={onRowsChange}
          columns={bomColumns}
          rowKeyGetter={rowKeyGetter}
          height="100%"
          treeData={{ getParentKey: (row) => row.parentId, column: 'name', defaultOpenDepth: 2 }}
          onTreeRowOpenChange={(p) => log('onTreeRowOpenChange', p)}
          {...commonLog}
        />
      </div>
    </section>
  );
}

/** サーバーの表(serverSide) */
export function SsrmScene() {
  const gridRef = useRef<SpreadsheetGridHandle<Item>>(null);
  useExposeGrid(gridRef);
  return (
    <section>
      <h1>全社の在庫(サーバー)</h1>
      <div style={{ height: 560 }}>
        <SpreadsheetGrid<Item>
          ref={gridRef}
          ariaLabel="全社の在庫"
          dataSource={ssrmDataSource}
          columns={itemColumns}
          rowKeyGetter={rowKeyGetter}
          height="100%"
          onServerSideWriteError={(e, p) => log('onServerSideWriteError', { message: (e as Error).message, updates: p.updates.map((u) => u.rowKey) })}
          {...commonLog}
        />
      </div>
    </section>
  );
}

/** 出荷の順番(行のドラッグ) */
export function DragScene() {
  const gridRef = useRef<SpreadsheetGridHandle<Item>>(null);
  useExposeGrid(gridRef);
  const [rows, onRowsChange] = useLoggedRows(() => makeItems(40, 11));
  return (
    <section>
      <h1>出荷の順番</h1>
      <div style={{ height: 560 }}>
        <SpreadsheetGrid<Item>
          ref={gridRef}
          ariaLabel="出荷の順番"
          rows={rows}
          onRowsChange={onRowsChange}
          columns={itemColumns}
          rowKeyGetter={rowKeyGetter}
          height="100%"
          enableRowDrag
          isRowDraggable={(row) => row.active}
          onRowMove={(p) => log('onRowMove', { rowKey: p.rowKey, fromIndex: p.fromIndex, toIndex: p.toIndex })}
          {...commonLog}
        />
      </div>
    </section>
  );
}

/** 大きな表(10 万行・ページ送りなし) */
export function PerfScene() {
  const gridRef = useRef<SpreadsheetGridHandle<Item>>(null);
  useExposeGrid(gridRef);
  const [rows, onRowsChange] = useLoggedRows(() => makeItems(100000, 5));
  return (
    <section>
      <h1>全倉庫の在庫(10 万行)</h1>
      <div style={{ height: 760 }}>
        <SpreadsheetGrid<Item>
          ref={gridRef}
          ariaLabel="全倉庫の在庫"
          rows={rows}
          onRowsChange={onRowsChange}
          columns={itemColumns}
          rowKeyGetter={rowKeyGetter}
          height="100%"
          trackChanges
          totalRow
        />
      </div>
    </section>
  );
}
