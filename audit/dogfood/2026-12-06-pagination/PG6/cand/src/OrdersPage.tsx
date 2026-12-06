// 受注の一覧(clientSide)。1.14.0 までの書き方。
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  SpreadsheetGrid,
  type GridColumn,
  type GridColumnGroup,
  type GridState,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid';
import { REPS, STATUSES, type Order } from './data';
import { fetchOrders, saveOrders } from './fakeServer';
import { exposeHandle, log } from './log';

const yen = (v: unknown) => (v == null || v === '' ? '' : `¥${Number(v).toLocaleString('ja-JP')}`);
const STATE_KEY = 'pg6-orders-state';
const Q = new URLSearchParams(location.search);
const USE_DEFAULT_BAR = Q.get('bar') === 'default';
const NO_BAR = Q.get('bar') === 'none';
const PAGE_SIZE = Number(Q.get('size') ?? 50);

function loadSavedState(): GridState | undefined {
  try {
    const s = localStorage.getItem(STATE_KEY);
    return s ? (JSON.parse(s) as GridState) : undefined;
  } catch {
    return undefined;
  }
}

let newSeq = 0;

export function OrdersPage() {
  const gridRef = useRef<SpreadsheetGridHandle<Order>>(null);
  const [rows, setRows] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [unsaved, setUnsaved] = useState({ rowCount: 0, cellCount: 0, addedCount: 0, removedCount: 0 });
  const [saving, setSaving] = useState(false);
  const [initialState] = useState(loadSavedState);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchOrders();
      setRows(data);
      // 取り直した値を保存済みにする
      gridRef.current?.applyRows(data, { asSaved: true, undoable: false });
      log('orders', 'loaded', data.length);
    } catch (e) {
      setError(String((e as Error).message));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    exposeHandle('orders', gridRef.current);
  });

  const columns = useMemo<GridColumn<Order>[]>(
    () => [
      { key: 'orderNo', title: '受注番号', width: 110, pinned: 'left', readOnly: true, aggFunc: 'count' },
      { key: 'customer', title: '顧客', width: 180, editable: true },
      {
        key: 'rep', title: '担当', width: 90, editable: true,
        editor: { type: 'select', options: REPS.map((r) => ({ value: r, label: r })) },
      },
      { key: 'orderDate', title: '受注日', width: 120, editable: true, editor: { type: 'date' } },
      {
        key: 'status', title: '状態', width: 100, editable: true,
        editor: { type: 'select', options: STATUSES.map((s) => ({ value: s, label: s })) },
      },
      {
        key: 'qty', title: '数量', width: 80, align: 'right', editable: true, aggFunc: 'sum',
        editor: { type: 'number' },
        validate: ({ value }) => (value == null || (Number(value) >= 0 && Number(value) <= 9999) ? true : '0〜9999 で入力してください'),
        validationMode: 'reject',
      },
      { key: 'price', title: '単価', width: 100, align: 'right', editable: true, editor: { type: 'number' }, valueFormatter: ({ value }) => yen(value) },
      {
        key: 'amount', title: '金額', width: 120, align: 'right', aggFunc: 'sum',
        getValue: (row) => (row.qty ?? 0) * (row.price ?? 0),
        valueFormatter: ({ value }) => yen(value),
      },
      { key: 'memo', title: 'メモ', width: 160, editable: true },
    ],
    [],
  );

  const columnGroups = useMemo<GridColumnGroup[]>(
    () => [
      { key: 'head', title: '受注', children: ['customer', 'rep', 'orderDate', 'status'] },
      { key: 'detail', title: '明細', children: ['qty', 'price', 'amount'] },
    ],
    [],
  );

  const target = useMemo<Order>(
    () => ({ id: 'target', orderNo: '月目標', customer: '', rep: '', orderDate: '', status: '', qty: 20000, price: null, memo: '' }),
    [],
  );

  const save = async () => {
    const grid = gridRef.current;
    if (!grid) return;
    const changes = grid.getChanges();
    if (changes.rowCount === 0 && !changes.addedCount && !changes.removedCount) return;
    setSaving(true);
    setError('');
    log('orders', 'save:send', {
      rows: changes.rows.map((r) => ({ rowKey: r.rowKey, columnKeys: r.columnKeys, row: r.row })),
      added: changes.added?.map((a) => a.row),
      removed: changes.removed?.map((r) => r.rowKey),
    });
    try {
      await saveOrders(
        changes.rows.map((r) => r.row),
        changes.added?.map((a) => a.row) ?? [],
        changes.removed?.map((r) => String(r.rowKey)) ?? [],
      );
      grid.markChangesSaved(changes);
      setMessage(`保存しました(${changes.rowCount} 行)`);
      log('orders', 'save:ok', changes.rowCount);
    } catch (e) {
      setError((e as Error).message);
      log('orders', 'save:ng', (e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const deleteActiveRow = () => {
    const grid = gridRef.current;
    const ac = grid?.getActiveCell();
    if (!grid || !ac) return;
    const key = grid.getRowKey(ac.row);
    if (key == null) return;
    setRows((prev) => prev.filter((r) => r.id !== key));
    log('orders', 'deleteRow', key);
  };

  const exportCsv = (scope: 'view' | 'selection' | 'page') => {
    const csv = gridRef.current?.exportCsv({ scope }) ?? '';
    log('orders', 'exportCsv', { scope, lines: csv.split('\n').length, head: csv.split('\n').slice(0, 3) });
    setMessage(`CSV ${csv.split('\n').length - 1} 行`);
  };

  return (
    <section>
      <div className="toolbar">
        <button onClick={() => void load()} disabled={loading}>再読み込み</button>
        <button onClick={() => void save()} disabled={saving || (unsaved.rowCount === 0 && !unsaved.addedCount && !unsaved.removedCount)}>
          保存{unsaved.rowCount + (unsaved.addedCount ?? 0) + (unsaved.removedCount ?? 0) > 0 ? `(${unsaved.rowCount + (unsaved.addedCount ?? 0) + (unsaved.removedCount ?? 0)})` : ''}
        </button>
        <button onClick={() => gridRef.current?.revertChanges()}>変更を取り消す</button>
        <button onClick={deleteActiveRow}>この行を削除</button>
        <button onClick={() => exportCsv('view')}>CSV(全部)</button>
        <button onClick={() => exportCsv('selection')}>CSV(選択)</button>
        <button onClick={() => exportCsv('page')}>CSV(このページ)</button>
        <button onClick={() => { const s = gridRef.current?.getState(); localStorage.setItem(STATE_KEY + ':manual', JSON.stringify(s)); log('orders', 'getState', s); setMessage('表の状態を控えました'); }}>状態を控える</button>
        <button onClick={() => { const s = localStorage.getItem(STATE_KEY + ':manual'); if (s) { gridRef.current?.applyState(JSON.parse(s)); setMessage('表の状態を戻しました'); } }}>状態を戻す</button>
        <span className="msg">{message}</span>
        {error && <span className="msg err">{error}</span>}
      </div>
      <div className="grid-wrap">
        <SpreadsheetGrid<Order>
          ref={gridRef}
          rows={rows}
          onRowsChange={(next) => {
            setRows(next);
            log('orders', 'onRowsChange', { length: next.length });
          }}
          columns={columns}
          columnGroups={columnGroups}
          rowKeyGetter={(row) => row.id}
          height={520}
          trackChanges={{ rows: true }}
          onChangesChange={(s) => {
            setUnsaved({ rowCount: s.rowCount, cellCount: s.cellCount, addedCount: s.addedCount ?? 0, removedCount: s.removedCount ?? 0 });
            log('orders', 'onChangesChange', s);
          }}
          fillHandle
          find={{ replace: true }}
          excelShortcuts
          copyFormat="rich"
          newRow={{ placeholder: '新しい受注を入力…' }}
          createRow={() => ({ id: `new-${++newSeq}`, orderNo: `新-${newSeq}`, customer: '', rep: '', orderDate: '', status: '受付', qty: null, price: null, memo: '' })}
          pinnedTopRows={[target]}
          totalRow
          canEditCell={(rowIndex, _colIndex, row, column) => {
            if (rowIndex % 50 === 1) log('orders', 'canEditCell', { rowIndex, key: row.id, col: column.key });
            return row.status !== 'キャンセル';
          }}
          initialState={initialState}
          onStateChange={(state) => {
            localStorage.setItem(STATE_KEY, JSON.stringify(state));
            log('orders', 'onStateChange', state);
          }}
          onFindChange={(f) => log('orders', 'onFindChange', f)}
          loading={loading}
          pagination={{ pageSize: PAGE_SIZE, pageSizeOptions: [20, 50, 100] }}
          onPageChange={(info) => log('orders', 'onPageChange', info)}
          showBottomBar={!NO_BAR}
          renderBottomBar={USE_DEFAULT_BAR ? undefined : (ctx) => (
            <div className="my-bottombar">
              <span>{ctx.derivedSummary.rowSummaryText}</span>
              {ctx.unsavedChanges && ctx.unsavedChanges.rowCount > 0 && (
                <span className="chip">未保存 {ctx.unsavedChanges.rowCount} 行</span>
              )}
              <span>{ctx.derivedSummary.activeCellLabel} {ctx.derivedSummary.selectionLabel}</span>
              {ctx.loading && <span>読み込み中…</span>}
              <span style={{ marginLeft: 'auto' }} />
              <button
                type="button"
                disabled={!ctx.pagination || ctx.pagination.page === 0}
                onClick={() => ctx.pagination?.setPage(ctx.pagination.page - 1)}
              >
                前へ
              </button>
              <span className="my-page">
                {(ctx.pagination?.page ?? 0) + 1} / {ctx.pagination?.pageCount ?? 1}
              </span>
              <button
                type="button"
                disabled={!ctx.pagination || ctx.pagination.page >= ctx.pagination.pageCount - 1}
                onClick={() => ctx.pagination?.setPage(ctx.pagination.page + 1)}
              >
                次へ
              </button>
              <select
                aria-label="表示件数"
                value={ctx.pagination?.pageSize ?? 50}
                onChange={(e) => ctx.pagination?.setPageSize(Number(e.target.value))}
              >
                {(ctx.pagination?.pageSizeOptions ?? [20, 50, 100]).map((n) => (
                  <option key={n} value={n}>{n} 件</option>
                ))}
              </select>
            </div>
          )}
        />
      </div>
    </section>
  );
}
