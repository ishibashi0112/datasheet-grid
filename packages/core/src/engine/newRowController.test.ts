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
  // 縦にスクロールする要素(jsdom は寸法を持たないので、テストが scrollHeight / clientHeight を決める)。
  const scroller = document.createElement('div');
  let scrollHeight = 400;
  Object.defineProperty(scroller, 'scrollHeight', { get: () => scrollHeight });
  Object.defineProperty(scroller, 'clientHeight', { get: () => 200 });
  root.appendChild(scroller);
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
    scrollContainerRef: { current: scroller },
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
  const setScrollHeight = (value: number) => {
    scrollHeight = value;
  };
  return { store, controller, createRow, handleRowsChange, root, scroller, setScrollHeight, rerender, activate, model: () => model, cleanup: () => root.remove() };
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
    popup.className = 'ssg-menu-panel';
    popup.tabIndex = 0;
    document.body.appendChild(popup);
    root.focus();
    popup.focus();
    await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));
    expect(handleRowsChange).not.toHaveBeenCalled();
    // ポップアップが閉じた後、外へ出たら行にする(開いている間は行にしない。E4-10)。
    popup.remove();
    const outside = document.createElement('input');
    document.body.appendChild(outside);
    root.focus();
    outside.focus();
    await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));
    expect(handleRowsChange).toHaveBeenCalledTimes(1);
  });

  it('focusout の時点で下書きが無くても、その後に書いた下書きを次のフレームで行にする(RA-2: React の onBlur は後)', async () => {
    const { model, root, handleRowsChange, activate, rerender } = setup();
    activate(1);
    rerender();
    const entry = model().newRow;
    const outside = document.createElement('input');
    document.body.appendChild(outside);
    root.focus();
    // グリッドのルートの focusout の後に、エディタの確定(React の onBlur)が下書きを書く。
    root.addEventListener('focusout', () => entry?.writeRow({ ...(entry.ensureRow() as Row), name: 'first' }), { once: true });
    outside.focus();
    expect(handleRowsChange).not.toHaveBeenCalled();
    await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));
    expect(handleRowsChange).toHaveBeenCalledTimes(1);
  });

  it('グリッドの外を押して離した時点(click より前)で下書きを行にする(RA-2)', () => {
    const { model, root, handleRowsChange, activate, rerender } = setup();
    activate(1);
    rerender();
    const entry = model().newRow;
    entry?.writeRow({ ...(entry.ensureRow() as Row), name: 'x' });
    const button = document.createElement('button');
    document.body.appendChild(button);
    root.focus();
    button.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true }));
    button.focus();
    button.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, composed: true }));
    expect(handleRowsChange).toHaveBeenCalledTimes(1);
    // グリッドの部品(ポップアップ)を押したときは行にしない。
    entry?.writeRow({ ...(entry.ensureRow() as Row), name: 'y' });
    const popup = document.createElement('div');
    popup.className = 'ssg-menu-panel';
    popup.tabIndex = 0;
    document.body.appendChild(popup);
    popup.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true }));
    popup.focus();
    popup.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, composed: true }));
    expect(handleRowsChange).toHaveBeenCalledTimes(1);
  });

  it('値をすべて消して createRow の行に戻ったら空の入力行に戻す(空 = null / undefined / \'\' は同じ。E2-07 / E3-04)', () => {
    const { model } = setup();
    const entry = model().newRow;
    const base = entry?.ensureRow() as Row;
    entry?.writeRow({ ...base, name: 'x' });
    expect(entry?.hasDraft()).toBe(true);
    entry?.writeRow({ ...base, name: null as unknown as string });
    expect(entry?.hasDraft()).toBe(false);
    expect(entry?.peekRow()).toBe(base);
  });

  it('外を押して行にしたとき、末尾にいたら親が描いた後も末尾に留める(E1-05)', () => {
    const { model, root, scroller, setScrollHeight, handleRowsChange, activate, rerender } = setup();
    activate(1);
    rerender();
    const entry = model().newRow;
    entry?.writeRow({ ...(entry.ensureRow() as Row), name: 'x' });
    scroller.scrollTop = 200;
    const button = document.createElement('button');
    document.body.appendChild(button);
    root.focus();
    button.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true }));
    button.focus();
    button.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, composed: true }));
    expect(handleRowsChange).toHaveBeenCalledTimes(1);
    setScrollHeight(430);
    rerender(handleRowsChange.mock.calls[0]?.[0]);
    expect(scroller.scrollTop).toBe(230);
    // 末尾にいなかったときは動かさない。
    entry?.writeRow({ ...(entry.ensureRow() as Row), name: 'y' });
    scroller.scrollTop = 50;
    root.focus();
    button.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true }));
    button.focus();
    button.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, composed: true }));
    expect(handleRowsChange).toHaveBeenCalledTimes(2);
    setScrollHeight(460);
    rerender(handleRowsChange.mock.calls[1]?.[0]);
    expect(scroller.scrollTop).toBe(50);
  });

  it('親が onRowsChange の中で描き直し、高さが後のフレームで増えても末尾に留める(E1-05。Solid 版)', async () => {
    const { model, root, scroller, setScrollHeight, handleRowsChange, activate, rerender } = setup();
    activate(1);
    rerender();
    const entry = model().newRow;
    entry?.writeRow({ ...(entry.ensureRow() as Row), name: 'x' });
    scroller.scrollTop = 200;
    // Solid 版は onRowsChange の中で親が rows を変えると、その場で update が走る(高さはまだ増えていない)。
    handleRowsChange.mockImplementationOnce((next: Row[]) => rerender(next));
    const button = document.createElement('button');
    document.body.appendChild(button);
    root.focus();
    button.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true }));
    button.focus();
    button.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, composed: true }));
    expect(handleRowsChange).toHaveBeenCalledTimes(1);
    expect(scroller.scrollTop).toBe(200);
    setScrollHeight(430);
    await new Promise((resolve) => requestAnimationFrame(resolve));
    await new Promise((resolve) => requestAnimationFrame(resolve));
    expect(scroller.scrollTop).toBe(230);
  });

  it('グリッドのバー・ほかの表など、ポップアップでない ssg- の要素へ移っても行にする(RB-4)', async () => {
    const { model, root, handleRowsChange, activate, rerender } = setup();
    activate(1);
    rerender();
    const entry = model().newRow;
    entry?.writeRow({ ...(entry.ensureRow() as Row), name: 'x' });
    const chip = document.createElement('button');
    chip.className = 'ssg-bar-chip ssg-bar-chip--action';
    document.body.appendChild(chip);
    root.focus();
    chip.focus();
    await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));
    expect(handleRowsChange).toHaveBeenCalledTimes(1);
  });

  it('入力行が効かなくなったら(readOnly など)下書きを行にする。行を足す口が無ければ捨てる(RB-3)', () => {
    const { model, store, controller, handleRowsChange, createRow } = setup();
    const entry = model().newRow;
    entry?.writeRow({ ...(entry.ensureRow() as Row), name: 'x' });
    const off = (withHandler: boolean) =>
      controller.update({
        active: false,
        rows: [{ id: 1, name: 'a' }],
        createRow,
        rowKeyGetter: (row) => row.id,
        handleRowsChange: withHandler ? handleRowsChange : undefined,
        getUiState: store.getState,
        dispatch: store.dispatch,
        getViewState: store.getViewState,
        setViewState: store.setViewState,
        gridRootRef: { current: null },
      });
    off(true);
    expect(handleRowsChange).toHaveBeenCalledTimes(1);
    expect(handleRowsChange.mock.calls[0]?.[0]).toEqual([{ id: 1, name: 'a' }, { id: 101, name: 'x' }]);
    store.setViewState({ newRowDraft: { base: { id: 102, name: '' }, draft: { id: 102, name: 'y' } } });
    off(false);
    expect(handleRowsChange).toHaveBeenCalledTimes(1);
    expect(store.getViewState().newRowDraft ?? null).toBeNull();
  });

  it('commitDraft は下書きがあるときだけ行にする(元に戻すの前。RA-6)', () => {
    const { model, controller, handleRowsChange } = setup();
    expect(controller.commitDraft()).toBe(false);
    const entry = model().newRow;
    entry?.ensureRow();
    expect(controller.commitDraft()).toBe(false);
    entry?.writeRow({ ...(entry.ensureRow() as Row), name: 'x' });
    expect(controller.commitDraft()).toBe(true);
    expect(handleRowsChange).toHaveBeenCalledTimes(1);
  });

  it('親が足した行を採らずにほかの rows を描いたら、足した行の控えを捨てる(RA-9)', () => {
    const { store, model, controller, activate, rerender } = setup();
    activate(1);
    rerender();
    const entry = model().newRow;
    entry?.writeRow({ ...(entry.ensureRow() as Row), name: 'x' });
    entry?.commit();
    // 親は採らず、同じ長さの別の rows を描いた。
    rerender([{ id: 1, name: 'a2' }]);
    const confined = controller.confineSelection({
      ...store.getState(),
      activeCell: { row: 0, col: 0 },
      selection: { type: 'cell', range: { start: { row: 0, col: 0 }, end: { row: 1, col: 0 } } },
    });
    expect(confined.selection).toEqual({ type: 'cell', range: { start: { row: 0, col: 0 }, end: { row: 0, col: 0 } } });
    // その後に外から行が増えたら、入力行にいたアクティブセルは付いていく。
    activate(1);
    rerender();
    rerender([{ id: 1, name: 'a2' }, { id: 2, name: 'b' }]);
    expect(store.getState().activeCell).toEqual({ row: 2, col: 0 });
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