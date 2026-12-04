import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  SpreadsheetGrid,
  numberFormatter,
  type GridColumn,
  type GridContextMenuItem,
  type GridContextMenuParams,
  type GridChangesSummary,
  type GridRangeDecoration,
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

// 1.13.0 で足した: URL で差分の表示と範囲の飾りを切り替える
const params = new URLSearchParams(typeof location === 'undefined' ? '' : location.search);
const DIFF = params.get('diff') === '1';
const FLOW = params.get('flow') ?? 'guide'; // old = 1.12 までの保存の流れのまま / guide = ガイドの流れ
const DECO = params.get('deco') === '1';
const TRACK_ROWS = params.get('rows') === '1';

// 取り込み(外のファイルで直した版)。直したセルの一覧も返す
export function importOrders(prev: Order[]): { rows: Order[]; touched: { rowKey: string; columnKey: string }[] } {
  const touched: { rowKey: string; columnKey: string }[] = [];
  const out: Order[] = [];
  prev.forEach((row, i) => {
    if (i % 41 === 5) return; // 消す
    let next = row;
    if (i % 17 === 0) {
      next = { ...next, product: `${next.product} 改` };
      touched.push({ rowKey: row.id, columnKey: 'product' });
    }
    if (i % 23 === 0) {
      next = { ...next, qty: (next.qty ?? 0) + 10 };
      touched.push({ rowKey: row.id, columnKey: 'qty' });
    }
    out.push(next);
    if (i % 60 === 9) {
      const id = `I-${String(i).padStart(4, '0')}`;
      out.push({ id, date: '2026-12-01', customer: '中村ファーマ', product: '取り込み品', qty: 1, price: 100, status: '受付', note: '' });
      touched.push({ rowKey: id, columnKey: 'product' });
    }
  });
  return { rows: out, touched };
}

export function OrdersView() {
  const gridRef = useRef<SpreadsheetGridHandle<Order>>(null);
  const [rows, setRows] = useState<Order[]>(() => createOrders(300));
  const [summary, setSummary] = useState<GridChangesSummary>({ rowCount: 0, cellCount: 0 });
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [fail, setFail] = useState(false);
  const [baseline, setBaseline] = useState<Order[]>(rows);
  const [showRemoved, setShowRemoved] = useState(params.get('removed') !== '0');
  const [changedOnly, setChangedOnly] = useState(params.get('changedOnly') === '1');
  const [showOriginal, setShowOriginal] = useState(params.get('original') === '1');
  const [touched, setTouched] = useState<{ rowKey: string; columnKey: string }[]>([]);
  const [cursorRow, setCursorRow] = useState(20);
  const [cols, setCols] = useState(columns);

  useEffect(() => {
    if (params.get('cursor') !== '1') return;
    const id = setInterval(() => setCursorRow((r) => (r >= 30 ? 20 : r + 1)), 1500);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    rd6.handles.orders = gridRef;
  }, []);
  useEffect(() => {
    rd6.failSave = fail;
  }, [fail]);

  // 確かめる用: 外から rows / baseline を差し替える口
  useEffect(() => {
    rd6.handles.ordersApp = { setRows, setBaseline, rows, baseline };
  });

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
      const byId = new Map(result.saved.map((row) => [row.id, row]));
      if (DIFF && FLOW === 'latest') {
        // Solid のタブの書き方(await の後に今の rows を読む)を React で真似る
        const latest = (rd6.handles.ordersApp as { rows: Order[] }).rows;
        setBaseline(latest);
      } else if (DIFF && FLOW === 'guide') {
        // ガイド「差分の表示」の保存の流れ: 保存した行を新しい比べる相手に
        // rows はクリックしたときの行(= 送った内容)。待つ間に直した行は新しいオブジェクトなので残す
        const sentById = new Map(rows.map((row) => [row.id, row]));
        setBaseline(rows.map((row) => byId.get(row.id) ?? row));
        setRows((prev) => prev.map((row) => (row === sentById.get(row.id) ? (byId.get(row.id) ?? row) : row)));
      } else {
        // 送った内容だけを保存済みにし、サーバーが直した値を保存済みの値として受け取る
        grid.markChangesSaved(changes);
        grid.applyRows((prev) => prev.map((row) => byId.get(row.id) ?? row), { asSaved: true });
      }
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
      logEvent('orders:menu', { target: params.target, revert: params.revertItems?.map((i) => ('id' in i ? i.id : null)) });
      const items: GridContextMenuItem[] = [...(params.revertItems ?? [])];
      if (items.length > 0) items.push({ kind: 'separator', id: 'sep' });
      const rowKey = params.target.rowKey;
      items.push({ id: 'delete-row', label: 'この行を削除', danger: true, onSelect: () => deleteSelectedRows([rowKey]) });
      return items;
    },
    [],
  );

  const unsavedTotal = summary.rowCount + (summary.addedCount ?? 0) + (summary.removedCount ?? 0);

  const doImport = () => {
    const result = importOrders(rows);
    logEvent('orders:import', { length: result.rows.length, touched: result.touched.length });
    setRows(result.rows);
    setTouched(result.touched);
  };

  // 描くたびに配列を作る(ガイドでは useMemo しなくてよいとある)
  const decorations: GridRangeDecoration[] = !DECO
    ? []
    : [
        { id: 'review', rowKeys: ['J-00006', 'J-00007', 'J-00008'], columnKeys: ['qty', 'price'], label: '確認中', color: '#d97706', fill: true },
        { id: 'approve', rowKeys: ['J-00015', 'J-00016'], columnKeys: ['customer', 'product'], label: '要承認', color: '#dc2626', lineStyle: 'dashed' },
        { id: 'left-cross', rowKeys: ['J-00011', 'J-00012'], columnKeys: ['id', 'date', 'customer'], label: '左の固定をまたぐ', color: '#7c3aed' },
        { id: 'right-cross', rowKeys: ['J-00013'], columnKeys: ['note', 'status'], label: '右の固定をまたぐ', color: '#0891b2' },
        { id: 'excluded', rowKeys: ['目標', '__ssg_new_row__', 'J-00290'], columnKeys: ['product', 'qty'], label: '対象外の行', color: '#059669' },
        { id: 'sato', rowKeys: [`J-${String(cursorRow).padStart(5, '0')}`], columnKeys: ['note'], label: '佐藤', color: '#2563eb' },
        ...touched.map((t) => ({ id: `ai-${t.rowKey}-${t.columnKey}`, rowKeys: [t.rowKey], columnKeys: [t.columnKey], color: '#9333ea' })),
      ];
  const diffOptions = useMemo(
    () => (DIFF ? { baseline, showRemoved, changedOnly, showOriginal, ...(TRACK_ROWS ? { rows: true as const } : {}) } : { rows: true as const }),
    [baseline, showRemoved, changedOnly, showOriginal],
  );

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
        {DIFF && (
          <>
            <button type="button" data-testid="import" onClick={doImport}>
              取り込み
            </button>
            <button type="button" data-testid="next-change" onClick={() => gridRef.current?.goToNextChange()}>
              次の変更へ
            </button>
            <label>
              <input type="checkbox" data-testid="opt-removed" checked={showRemoved} onChange={(e) => setShowRemoved(e.target.checked)} /> 削除を出す
            </label>
            <label>
              <input type="checkbox" data-testid="opt-changed" checked={changedOnly} onChange={(e) => setChangedOnly(e.target.checked)} /> 変更だけ
            </label>
            <label>
              <input type="checkbox" data-testid="opt-original" checked={showOriginal} onChange={(e) => setShowOriginal(e.target.checked)} /> 前の値
            </label>
          </>
        )}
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
          motion={params.get('motion') === 'off' ? 'off' : undefined}
          rows={rows}
          onRowsChange={onRowsChange}
          columns={cols}
          onColumnsChange={setCols}
          rowKeyGetter={rowKeyGetter}
          height="100%"
          createRow={createOrder}
          newRow={{ placeholder: (column) => (column.key === 'product' ? '品名を入力して追加' : null) }}
          trackChanges={diffOptions}
          onChangesChange={onChangesChange}
          rangeDecorations={DECO ? decorations : undefined}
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
