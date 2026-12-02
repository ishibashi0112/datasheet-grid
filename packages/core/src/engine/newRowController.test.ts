// 追加(1.10.0 / 入力行): 入力行のコントローラ(engine/newRowController)のテストです。行モデルに入力行を足すこと・createRow を
//   呼ぶ時・下書きを行にする時(アクティブセルが出た / フォーカスが外へ出た)・Escape で捨てること・行の数が変わったときに
//   アクティブセルが付いていくことを固定します。
// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createGridStore } from '../model/gridStore';
import { createInitialGridUiState } from '../model/gridReducer';
import { gridActions } from '../model/gridActions';
import type { RowModel } from '../model/gridTypes.unbound';
import { NEW_ROW_KEY } from '../logic/newRow';
import { createNewRowController, type NewRowControllerArgs } from './newRowController';

type Row = { id: number; name: string };

const baseModel = (rows: readonly Row[]): RowModel<Row> => ({
  getRow: (i) => rows[i] as Row,
  getRowCount: () => rows.length,
  getSourceIndex: (i) => i,
  getRowKey: (i) => rows[i]?.id ?? i,
});

const setup = (initial: Row[] = [{ id: 1, name: 'a' }]) => {
  const store = createGridStore(createInitialGridUiState());
  const controller = createNewRowController<Row>();
  let nextId = 100;
  const createRow = vi.fn(() => ({ id: (nextId += 1), name: '' }));
  const handleRowsChange = vi.fn<(next: Row[]) => void>();
  const root = document.createElement('div');
  root.tabIndex = 0;
  document.body.appendChild(root);
  let rows = initial;
  let model = controller.wrapRowModel(baseModel(rows), true);
  const args = (): NewRowControllerArgs<Row> => ({
    active: true,
    rows,
    createRow,
    rowKeyGetter: (row) => row.id,
    handleRowsChange,
    getUiState: store.getState,
    dispatch: store.dispatch,
    getViewState: store.getViewState,
    setViewState: store.setViewState,
    gridRootRef: { current: root },
  });
  controller.update(args());
  const rerender = (nextRows: Row[] = rows) => {
    rows = nextRows;
    model = controller.wrapRowModel(baseModel(rows), true);
    controller.update(args());
  };
  const activate = (row: number, col = 0) => {
    store.dispatch(gridActions.startSelection({ row, col }));
    store.dispatch(gridActions.endSelection());
    store.dispatch(gridActions.activateCell({ row, col }));
  };
  return { store, controller, createRow, handleRowsChange, root, rerender, activate, model: () => model, cleanup: () => root.remove() };
};

afterEach(() => {
  document.body.innerHTML = '';
});

describe('createNewRowController', () => {
  it('行モデルの最後に入力行を 1 行足す(データの行としては読まない)', () => {
    const { model, createRow } = setup();
    const m = model();
    expect(m.getRowCount()).toBe(2);
    expect(m.getRow(1)).toBeUndefined();
    expect(m.getSourceIndex(1)).toBeUndefined();
    expect(m.getRowKey(1)).toBe(NEW_ROW_KEY);
    expect(m.newRow?.index).toBe(1);
    // 描くだけでは createRow を呼ばない。
    expect(createRow).not.toHaveBeenCalled();
  });

  it('出さないときは元の行モデルのまま、下書きも捨てる', () => {
    const { controller, store, model } = setup();
    model().newRow?.ensureRow();
    const base = baseModel([]);
    expect(controller.wrapRowModel(base, false)).toBe(base);
    controller.update({
      active: false,
      rows: [],
      createRow: undefined,
      rowKeyGetter: undefined,
      handleRowsChange: undefined,
      getUiState: store.getState,
      dispatch: store.dispatch,
      getViewState: store.getViewState,
      setViewState: store.setViewState,
      gridRootRef: { current: null },
    });
    expect(store.getViewState().newRowDraft ?? null).toBeNull();
  });

  it('createRow は最初の編集で 1 回だけ。値を書くと下書きになる', () => {
    const { model, createRow, handleRowsChange } = setup();
    const entry = model().newRow;
    const row = entry?.ensureRow();
    expect(entry?.ensureRow()).toBe(row);
    expect(createRow).toHaveBeenCalledTimes(1);
    // 行ができたら行のキーはその行の rowKeyGetter の値(行になった後も同じ)。
    expect(model().getRowKey(1)).toBe(101);
    expect(entry?.hasDraft()).toBe(false);
    entry?.writeRow({ ...(row as Row), name: 'x' });
    expect(entry?.hasDraft()).toBe(true);
    expect(entry?.peekRow()).toEqual({ id: 101, name: 'x' });
    expect(handleRowsChange).not.toHaveBeenCalled();
  });

  it('アクティブセルがほかの行へ移ると、rows の末尾に 1 行足す(1 回)', () => {
    const { model, activate, rerender, handleRowsChange } = setup();
    activate(1);
    rerender();
    const entry = model().newRow;
    entry?.writeRow({ ...(entry.ensureRow() as Row), name: 'x' });
    rerender();
    expect(handleRowsChange).not.toHaveBeenCalled();
    activate(0);
    rerender();
    expect(handleRowsChange).toHaveBeenCalledTimes(1);
    expect(handleRowsChange.mock.calls[0]?.[0]).toEqual([{ id: 1, name: 'a' }, { id: 101, name: 'x' }]);
    expect(model().newRow?.hasDraft()).toBe(false);
  });

  it('Escape(discardAt)は下書きを捨て、作った行は残す', () => {
    const { model, controller, createRow, handleRowsChange } = setup();
    const entry = model().newRow;
    const base = entry?.ensureRow() as Row;
    entry?.writeRow({ ...base, name: 'x' });
    expect(controller.discardAt({ row: 0, col: 0 })).toBe(false);
    expect(controller.discardAt({ row: 1, col: 0 })).toBe(true);
    expect(entry?.hasDraft()).toBe(false);
    expect(entry?.ensureRow()).toBe(base);
    expect(createRow).toHaveBeenCalledTimes(1);
    expect(controller.discardAt({ row: 1, col: 0 })).toBe(false);
    expect(handleRowsChange).not.toHaveBeenCalled();
  });

  it('フォーカスがグリッドの外へ出たら下書きを行にする(グリッドの部品へ移っただけなら行にしない)', async () => {
    const { model, root, handleRowsChange, activate, rerender } = setup();
    activate(1);
    rerender();
    const entry = model().newRow;
    entry?.writeRow({ ...(entry.ensureRow() as Row), name: 'x' });
    const popup = document.createElement('div');
    popup.className = 'ssg-popover';
    popup.tabIndex = 0;
    document.body.appendChild(popup);
    root.focus();
    popup.focus();
    await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));
    expect(handleRowsChange).not.toHaveBeenCalled();
    const outside = document.createElement('input');
    document.body.appendChild(outside);
    root.focus();
    outside.focus();
    await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));
    expect(handleRowsChange).toHaveBeenCalledTimes(1);
  });

  it('外から行が増えたら、入力行にいたアクティブセルは新しい入力行へ付いていく', () => {
    const { store, activate, rerender } = setup();
    activate(1, 0);
    rerender();
    rerender([
      { id: 1, name: 'a' },
      { id: 2, name: 'b' },
    ]);
    expect(store.getState().activeCell).toEqual({ row: 2, col: 0 });
  });

  it('グリッドが足した行(commit)では付いていかない。その間は足した行まで選べる', () => {
    const { store, model, controller, activate, rerender, handleRowsChange } = setup();
    activate(1);
    rerender();
    const entry = model().newRow;
    entry?.writeRow({ ...(entry.ensureRow() as Row), name: 'x' });
    expect(entry?.commit()).toBe(true);
    // 親が描き直す前: 足した行(1)は選べる。入力行の先(2)は選べない。
    const confined = controller.confineSelection({
      ...store.getState(),
      activeCell: { row: 1, col: 0 },
      selection: { type: 'cell', range: { start: { row: 0, col: 0 }, end: { row: 2, col: 0 } } },
    });
    expect(confined.selection).toEqual({ type: 'cell', range: { start: { row: 0, col: 0 }, end: { row: 1, col: 0 } } });
    rerender(handleRowsChange.mock.calls[0]?.[0] ?? []);
    expect(store.getState().activeCell).toEqual({ row: 1, col: 0 });
  });
});