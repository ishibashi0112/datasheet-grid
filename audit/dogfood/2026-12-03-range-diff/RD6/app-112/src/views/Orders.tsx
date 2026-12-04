import { useCallback, useEffect, useRef, useState } from 'react';
import {
  SpreadsheetGrid,
  numberFormatter,
  type GridColumn,
  type GridContextMenuItem,
  type GridContextMenuParams,
  type GridChangesSummary,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid';
import { CUSTOMERS, STATUSES, createOrders, type Order } from '../data';
import { logEvent, rd6, saveOrders } from '../fakeServer';

const yen = numberFormatter();

const columns: GridColumn<Order>[] = [
  { key: 'id', title: '受注番号', width: 110, pinned: 'left', editable: false },
  { key: 'date', title: '受注日', width: 120, editable: true, editor: { type: 'date' }, filterType: 'date' },
  {
    key: 'customer',
    title: '顧客',
    width: 180,
    editable: true,
    editor: { type: 'select', options: CUSTOMERS.map((c) => ({ value: c, label: c })) },
    filterType: 'set',
  },
  {
    key: 'product',
    title: '品名',
    width: 170,
    editable: true,
    filterType: 'text',
  },
  {
    key: 'qty',
    title: '数量',
    width: 90,
    align: 'right',
    editable: true,
    editor: { type: 'number', min: 1, integer: true },
    validate: ({ value }) => (value == null || value === '' ? '数量は必須です' : true),
    validationMode: 'reject',
    aggFunc: 'sum',
    valueFormatter: yen,
    filterType: 'number',
  },
  {
    key: 'price',
    title: '単価',
    width: 100,
    align: 'right',
    editable: true,
    editor: { type: 'number', min: 0 },
    valueFormatter: yen,
    filterType: 'number',
  },
  {
    key: 'amount',
    title: '金額',
    width: 120,
    align: 'right',
    editable: false,
    getValue: (row) => (row.qty ?? 0) * (row.price ?? 0),
    valueFormatter: yen,
    aggFunc: 'sum',
  },
  {
    key: 'status',
    title: '状態',
    width: 110,
    pinned: 'right',
    editable: true,
    editor: { type: 'select', options: STATUSES.map((s) => ({ value: s, label: s })) },
    conditionalFormat: { chips: { 受付: 'info', 出荷準備: 'warning', 出荷済: 'good', キャンセル: 'critical' } },
    filterType: 'set',
  },
  { key: 'note', title: '備考', width: 200, editable: true },
];

const pinnedTop: Order[] = [
  { id: '目標', date: '', customer: '', product: '今月の目標', qty: 8000, price: null, status: '受付', note: '' },
];

let seq = 0;
const createOrder = (): Order => {
  seq += 1;
  return {
    id: `N-${String(seq).padStart(4, '0')}`,
    date: '2026-12-04',
    customer: '',
    product: '',
    qty: null,
    price: null,
    status: '受付',
    note: '',
  };
};

// 出荷済の行は数量と単価を直せない
const canEditCell = (_r: number, _c: number, row: Order, column: GridColumn<Order>) =>
  !(row.status === '出荷済' && (column.key === 'qty' || column.key === 'price'));

const rowKeyGetter = (row: Order) => row.id;

export function OrdersView() {
  const gridRef = useRef<SpreadsheetGridHandle<Order>>(null);
  const [rows, setRows] = useState<Order[]>(() => createOrders(300));
  const [summary, setSummary] = useState<GridChangesSummary>({ rowCount: 0, cellCount: 0 });
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [fail, setFail] = useState(false);

  useEffect(() => {
    rd6.handles.orders = gridRef;
  }, []);
  useEffect(() => {
    rd6.failSave = fail;
  }, [fail]);

  const onRowsChange = useCallback((next: Order[]) => {
    logEvent('orders:onRowsChange', { length: next.length });
    setRows(next);
  }, []);

  const onChangesChange = useCallback((s: GridChangesSummary) => {
    logEvent('orders:onChangesChange', s);
    setSummary(s);
  }, []);

  const save = async () => {
    const grid = gridRef.current;
    if (!grid) return;
    const changes = grid.getChanges();
    logEvent('orders:getChanges', changes);
    if (changes.rowCount === 0 && !changes.addedCount && !changes.removedCount) {
      setMessage('保存するものはありません');
      return;
    }
    setSaving(true);
    try {
      const result = await saveOrders({
        insert: changes.added?.map(({ row }) => row) ?? [],
        update: changes.rows.map(({ rowKey, columnKeys, row }) => ({ id: String(rowKey), columnKeys, row })),
        delete: changes.removed?.map(({ rowKey }) => String(rowKey)) ?? [],
      });
      // 送った内容だけを保存済みにし、サーバーが直した値を保存済みの値として受け取る
      grid.markChangesSaved(changes);
      const byId = new Map(result.saved.map((row) => [row.id, row]));
      grid.applyRows((prev) => prev.map((row) => byId.get(row.id) ?? row), { asSaved: true });
      setMessage(`保存しました(${result.saved.length} 行)`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setSaving(false);
    }
  };

  const deleteSelectedRows = (rowKeys: (string | number)[]) => {
    const set = new Set(rowKeys);
    gridRef.current?.applyRows((prev) => prev.filter((row) => !set.has(row.id)));
  };

  const getContextMenuItems = useCallback(
    (params: GridContextMenuParams<Order>) => {
      const items: GridContextMenuItem[] = [...(params.revertItems ?? [])];
      if (items.length > 0) items.push({ kind: 'separator', id: 'sep' });
      const rowKey = params.target.rowKey;
      items.push({ id: 'delete-row', label: 'この行を削除', danger: true, onSelect: () => deleteSelectedRows([rowKey]) });
      return items;
    },
    [],
  );

  const unsavedTotal = summary.rowCount + (summary.addedCount ?? 0) + (summary.removedCount ?? 0);

  return (
    <>
      <div className="toolbar">
        <button type="button" data-testid="save" disabled={saving || unsavedTotal === 0} onClick={() => void save()}>
          {saving ? '保存中…' : '保存'}
        </button>
        <button type="button" data-testid="revert" disabled={unsavedTotal === 0} onClick={() => gridRef.current?.revertChanges()}>
          変更を取り消す
        </button>
        <button type="button" data-testid="next-cell" onClick={() => gridRef.current?.focusNewRow()}>
          新しい行へ
        </button>
        <label>
          <input type="checkbox" data-testid="fail" checked={fail} onChange={(e) => setFail(e.target.checked)} /> 保存を失敗させる
        </label>
        <span className="status" data-testid="summary">
          未保存 {summary.rowCount} 行 / {summary.cellCount} セル / 追加 {summary.addedCount ?? 0} / 削除 {summary.removedCount ?? 0}
        </span>
        <span className="status" data-testid="message">
          {message}
        </span>
      </div>
      <div className="grid-area">
        <SpreadsheetGrid
          ref={gridRef}
          rows={rows}
          onRowsChange={onRowsChange}
          columns={columns}
          rowKeyGetter={rowKeyGetter}
          height="100%"
          createRow={createOrder}
          newRow={{ placeholder: (column) => (column.key === 'product' ? '品名を入力して追加' : null) }}
          trackChanges={{ rows: true }}
          onChangesChange={onChangesChange}
          fillHandle
          find={{ replace: true }}
          copyFormat="rich"
          excelShortcuts
          totalRow={{ label: '合計' }}
          pinnedTopRows={pinnedTop}
          canEditCell={canEditCell}
          enableContextMenu
          getContextMenuItems={getContextMenuItems}
          enableColumnFilter
          enableGlobalFilter
        />
      </div>
    </>
  );
}
