// 追加(1.8.0 / 変更の追跡): changeTracker のテストです。グリッドの変更は本物の historyController から知らせ(onGridRowsChange)、
//   親の描き直しは update(args) を呼んで再現します(React 版・Solid 版のシェルと同じ順)。
import { describe, expect, it, vi } from 'vitest';
import { createChangeTracker, type ChangeTrackerArgs } from './changeTracker';
import { createHistoryController } from './historyController';
import type { GridChangesSummary, GridColumn } from '../model/gridTypes.core';

type Row = { id: number; name: string; qty: number; done?: boolean };

const columns: GridColumn<Row>[] = [
  { key: 'name', title: '名前', width: 100 },
  { key: 'qty', title: '数', width: 100 },
  // 計算列(getValue だけ)は比べない。
  { key: 'total', title: '合計', width: 100, getValue: (row) => row.qty * 10 },
];

const baseRows = (): Row[] => [
  { id: 1, name: 'a', qty: 1 },
  { id: 2, name: 'b', qty: 2 },
  { id: 3, name: 'c', qty: 3 },
];

// 親(rows を持つ側)とグリッド(履歴 + 控え)を組み立てます。emit = グリッドの変更、render = 親の描き直し。
const setup = (
  options: {
    rows?: Row[];
    undo?: boolean;
    onChangesChange?: (s: GridChangesSummary) => void;
    // 親が onRowsChange で受け取った rows をどうするか(null = 採らない。既定はそのまま採る)。
    accept?: (next: Row[]) => Row[] | null;
    onRowsChange?: (next: Row[]) => void;
    // 追加(1.10.0): trackChanges={{ rows: true }}。
    trackRows?: boolean;
  } = {},
) => {
  let rows = options.rows ?? baseRows();
  let currentColumns = columns;
  const tracker = createChangeTracker<Row>();
  const history = createHistoryController<Row>();
  const onRowsChange = vi.fn((next: Row[]) => {
    options.onRowsChange?.(next);
    const accepted = options.accept ? options.accept(next) : next;
    if (accepted !== null) {
      rows = accepted;
    }
  });
  const trackerArgs = (): ChangeTrackerArgs<Row> => ({
    enabled: true,
    rows,
    columns: currentColumns,
    rowKeyGetter: (row) => row.id,
    applyRows: (next) => history.applyRows(next),
    trackRows: options.trackRows ?? false,
  });
  const render = () => {
    history.update({
      rows,
      selection: null,
      activeCell: null,
      onRowsChange,
      dispatch: () => {},
      enabled: options.undo ?? true,
      limit: 50,
      rowKeyGetter: (row) => row.id,
      onGridRowsChange: tracker.noteGridRowsChange,
    });
    tracker.update(trackerArgs());
    // シェルの passive の effect(描いた後に毎回)。
    tracker.notifyChanges(options.onChangesChange);
  };
  render();
  const edit = (id: number, patch: Partial<Row>) => {
    history.handleRowsChange(rows.map((row) => (row.id === id ? { ...row, ...patch } : row)));
    render();
  };
  // グリッドの変更(行の追加・削除。入力行やハンドルの applyRows と同じく履歴を通す)。
  const emit = (next: Row[]) => {
    history.handleRowsChange(next);
    render();
  };
  return {
    tracker,
    history,
    edit,
    emit,
    render,
    getRows: () => rows,
    // 外からの差し替え(親が自分で rows を変える)。
    replace: (next: Row[]) => {
      rows = next;
      render();
    },
    setColumns: (next: GridColumn<Row>[]) => {
      currentColumns = next;
      render();
    },
  };
};

describe('changeTracker', () => {
  it('グリッドで変えたセルだけを控え、件数と一覧を返す(original は保存済みの値の行)', () => {
    const onChangesChange = vi.fn();
    const g = setup({ onChangesChange });
    g.edit(2, { qty: 20 });
    g.edit(2, { name: 'B' });
    g.edit(3, { qty: 30 });
    expect(g.tracker.getSnapshot()).toMatchObject({ rowCount: 2, cellCount: 3 });
    expect(onChangesChange).toHaveBeenLastCalledWith({ rowCount: 2, cellCount: 3 });
    const changes = g.tracker.getChanges();
    expect(changes.rowCount).toBe(2);
    expect(changes.cellCount).toBe(3);
    expect(changes.rows.map((entry) => entry.rowKey)).toEqual([2, 3]);
    expect(changes.rows[0]).toEqual({
      rowKey: 2,
      row: { id: 2, name: 'B', qty: 20 },
      original: { id: 2, name: 'b', qty: 2 },
      // 変えた順(数量 → 品名)ではなく columns の順。
      columnKeys: ['name', 'qty'],
    });
    expect(g.tracker.getSavedValue(2, 'qty')).toEqual({ value: 2 });
    expect(g.tracker.getSavedValue(1, 'qty')).toBeUndefined();
  });

  it('元の値へ打ち直すと印が消え、元に戻す / やり直すで印も戻る', () => {
    const g = setup();
    g.edit(1, { qty: 5 });
    g.edit(1, { qty: 7 });
    expect(g.tracker.getSavedValue(1, 'qty')).toEqual({ value: 1 });
    g.edit(1, { qty: 1 });
    expect(g.tracker.getSnapshot().cellCount).toBe(0);
    expect(g.tracker.getUnsavedCells(1)).toBeUndefined();
    g.history.undo();
    g.render();
    expect(g.getRows()[0]?.qty).toBe(7);
    expect(g.tracker.getSavedValue(1, 'qty')).toEqual({ value: 1 });
    g.history.undo();
    g.history.undo();
    g.render();
    expect(g.getRows()[0]?.qty).toBe(1);
    expect(g.tracker.getSnapshot().cellCount).toBe(0);
    g.history.redo();
    g.render();
    expect(g.tracker.getSnapshot().cellCount).toBe(1);
  });

  it('外からの差し替えは控えを作らず、変えていない列は外の値に付いていく', () => {
    const g = setup();
    g.edit(1, { qty: 5 });
    // 外で name と qty を変えた行(qty は利用者が変えた列なので保存済みの値は 1 のまま)。
    g.replace(g.getRows().map((row) => (row.id === 1 ? { ...row, name: 'server', qty: 6 } : row)));
    expect(g.tracker.getChanges().rows[0]?.columnKeys).toEqual(['qty']);
    expect(g.tracker.getChanges().rows[0]?.original).toEqual({ id: 1, name: 'server', qty: 1 });
    // 外で保存済みの値へ戻したら印も消える。
    g.replace(g.getRows().map((row) => (row.id === 1 ? { ...row, qty: 1 } : row)));
    expect(g.tracker.getSnapshot().cellCount).toBe(0);
  });

  it('外からの差し替えで消えた行の控えは捨て、グリッドの変更で消えた行は戻るまで残す', () => {
    const g = setup();
    g.edit(3, { qty: 9 });
    g.replace(g.getRows().filter((row) => row.id !== 3));
    expect(g.tracker.getSnapshot().cellCount).toBe(0);
    g.replace([...g.getRows(), { id: 3, name: 'c', qty: 9 }]);
    // 戻ってきても控えは無い(外から入れた行)。
    expect(g.tracker.getSnapshot().cellCount).toBe(0);

    const h = setup();
    h.edit(3, { qty: 9 });
    // グリッドの変更で行が消える(applyRows の関数の形 = 履歴に積む)。
    h.history.applyRows((prev) => prev.filter((row) => row.id !== 3));
    h.render();
    expect(h.tracker.getSnapshot().cellCount).toBe(0);
    h.history.undo();
    h.render();
    expect(h.tracker.getSnapshot().cellCount).toBe(1);
    expect(h.tracker.getSavedValue(3, 'qty')).toEqual({ value: 3 });
  });

  it('並べ替え(行の位置だけが動く)は変更にしない', () => {
    const g = setup();
    g.edit(1, { qty: 4 });
    g.history.handleRowsChange([...g.getRows()].reverse());
    g.render();
    expect(g.tracker.getChanges().rows.map((entry) => [entry.rowKey, entry.columnKeys])).toEqual([[1, ['qty']]]);
  });

  it('applyRows の undoable: false は外からの更新(控えない)', () => {
    const g = setup();
    g.history.applyRows((prev) => prev.map((row) => ({ ...row, qty: row.qty + 100 })), { undoable: false });
    g.render();
    expect(g.tracker.getSnapshot().cellCount).toBe(0);
  });

  it('計算列(getValue だけ)は比べない', () => {
    const g = setup();
    g.edit(1, { qty: 2 });
    expect(g.tracker.getChanges().rows[0]?.columnKeys).toEqual(['qty']);
  });

  it('markChangesSaved: 全部 / 行のキー / 送った一覧(送った後に打ち直したセルは未保存のまま)', () => {
    const g = setup();
    g.edit(1, { qty: 5 });
    g.edit(2, { qty: 6 });
    g.tracker.markChangesSaved([1]);
    expect(g.tracker.getChanges().rows.map((entry) => entry.rowKey)).toEqual([2]);
    g.tracker.markChangesSaved();
    expect(g.tracker.getSnapshot().cellCount).toBe(0);

    g.edit(1, { qty: 7, name: 'x' });
    const sent = g.tracker.getChanges();
    // 保存を待っている間に qty を打ち直した。
    g.edit(1, { qty: 8 });
    g.tracker.markChangesSaved(sent);
    expect(g.tracker.getChanges().rows[0]?.columnKeys).toEqual(['qty']);
    expect(g.tracker.getSavedValue(1, 'qty')).toEqual({ value: 7 });
    // 保存した後で送った値へ打ち直したら印は消える。
    g.edit(1, { qty: 7 });
    expect(g.tracker.getSnapshot().cellCount).toBe(0);
  });

  it('保存した後に元に戻すと、戻した値は未保存(保存済みの値と違う)', () => {
    const g = setup();
    g.edit(1, { qty: 5 });
    g.tracker.markChangesSaved();
    g.history.undo();
    g.render();
    expect(g.getRows()[0]?.qty).toBe(1);
    expect(g.tracker.getSavedValue(1, 'qty')).toEqual({ value: 5 });
  });

  it('revertChanges / revert: 保存済みの値へ戻す(履歴 1 つ・onRowsChange 1 回)', () => {
    const g = setup();
    g.edit(1, { qty: 5, name: 'x' });
    g.edit(2, { qty: 6 });
    g.tracker.revert([{ rowKey: 1, columnKey: 'qty' }]);
    g.render();
    expect(g.getRows()[0]).toEqual({ id: 1, name: 'x', qty: 1 });
    expect(g.tracker.getSnapshot()).toMatchObject({ rowCount: 2, cellCount: 2 });
    g.tracker.revertChanges();
    g.render();
    expect(g.getRows()).toEqual(baseRows());
    expect(g.tracker.getSnapshot().cellCount).toBe(0);
    // 元に戻すで取り消しを取り消せる(1 回で全部)。
    g.history.undo();
    g.render();
    expect(g.tracker.getSnapshot().cellCount).toBe(2);
  });

  it('戻す値が無ければ履歴を積まない', () => {
    const g = setup();
    const before = g.getRows();
    g.tracker.revertChanges();
    g.tracker.revertChanges([99]);
    expect(g.getRows()).toBe(before);
    expect(g.history.canUndo()).toBe(false);
  });

  it('onRowsChange の中で getChanges() を呼ぶと新しい値が見える', () => {
    let seen: number | null = null;
    let rows = baseRows();
    const tracker = createChangeTracker<Row>();
    const history = createHistoryController<Row>();
    const update = () => {
      history.update({
        rows,
        selection: null,
        activeCell: null,
        onRowsChange: (next) => {
          seen = tracker.getChanges().cellCount;
          rows = next;
        },
        dispatch: () => {},
        enabled: true,
        limit: 10,
        onGridRowsChange: tracker.noteGridRowsChange,
      });
      tracker.update({ enabled: true, rows, columns, rowKeyGetter: (row) => row.id, applyRows: undefined });
    };
    update();
    history.handleRowsChange(rows.map((row) => (row.id === 1 ? { ...row, qty: 9 } : row)));
    expect(seen).toBe(1);
  });

  it('無効にすると控えを捨てる / rowKeyGetter が無ければ控えない', () => {
    const g = setup();
    g.edit(1, { qty: 5 });
    g.tracker.update({ enabled: false, rows: g.getRows(), columns, rowKeyGetter: (row) => row.id, applyRows: undefined });
    expect(g.tracker.getSnapshot().cellCount).toBe(0);

    const tracker = createChangeTracker<Row>();
    const rows = baseRows();
    tracker.update({ enabled: true, rows, columns, rowKeyGetter: undefined, applyRows: undefined });
    tracker.noteGridRowsChange(rows, rows.map((row) => ({ ...row, qty: 0 })));
    expect(tracker.getChanges().rowCount).toBe(0);
  });

  it('列を columns から外しても控えは残り、戻すと印も戻る(別視点のレビュー CT-R3)', () => {
    const g = setup();
    g.edit(1, { qty: 5, name: 'x' });
    g.setColumns(columns.filter((column) => column.key !== 'qty'));
    // 外している間も数える(値は直したまま保存されていない)。
    expect(g.tracker.getChanges().rows[0]?.columnKeys).toEqual(['name', 'qty']);
    expect(g.tracker.getSnapshot().cellCount).toBe(2);
    g.setColumns(columns);
    expect(g.tracker.getChanges().rows[0]?.columnKeys).toEqual(['name', 'qty']);
    expect(g.tracker.getSavedValue(1, 'qty')).toEqual({ value: 1 });
  });

  it('送った後に元の値へ戻してから markChangesSaved(送ったもの) → 送った値が保存済みで未保存のまま(CT-R1)', () => {
    const g = setup();
    g.edit(1, { qty: 5 });
    const sent = g.tracker.getChanges();
    g.history.undo();
    g.render();
    expect(g.getRows()[0]?.qty).toBe(1);
    expect(g.tracker.getChanges().cellCount).toBe(0);
    g.tracker.markChangesSaved(sent);
    expect(g.tracker.getChanges().cellCount).toBe(1);
    expect(g.tracker.getSavedValue(1, 'qty')).toEqual({ value: 5 });
    expect(g.tracker.getSnapshot()).toMatchObject({ rowCount: 1, cellCount: 1 });
  });

  it('親が rows を採らなかった変更は数えず、後で外から変わったセルにも印を付けない(CT-R2)', () => {
    const g = setup({ accept: () => null });
    g.edit(2, { qty: 20 });
    expect(g.getRows()[1]?.qty).toBe(2);
    expect(g.tracker.getChanges().cellCount).toBe(0);
    expect(g.tracker.getSnapshot().cellCount).toBe(0);
    g.tracker.markChangesSaved([99]);
    g.render();
    expect(g.tracker.getSnapshot().rowCount).toBe(0);
    g.replace(g.getRows().map((row) => (row.id === 2 ? { ...row, qty: 7 } : row)));
    expect(g.tracker.getSnapshot().cellCount).toBe(0);
    expect(g.tracker.getUnsavedCells(2)).toBeUndefined();
  });

  it('onRowsChange の中の getChanges() は新しい値を返し、親が写しを渡しても控えを採る(CT-R2)', () => {
    let inside: number | undefined;
    let tracker: ReturnType<typeof createChangeTracker<Row>> | null = null;
    const g = setup({
      onRowsChange: () => {
        inside = tracker?.getChanges().rows[0]?.row.qty;
      },
      accept: (next) => next.map((row) => ({ ...row })),
    });
    tracker = g.tracker;
    g.edit(2, { qty: 20 });
    expect(inside).toBe(20);
    expect(g.tracker.getChanges().rows.map((row) => [row.rowKey, row.columnKeys])).toEqual([[2, ['qty']]]);
  });

  it('親が後で(描き直しの後に)同じ rows を渡したときも控えを採る', () => {
    let later: Row[] | null = null;
    const g = setup({
      accept: (next) => {
        later = next;
        return null;
      },
    });
    g.edit(2, { qty: 20 });
    expect(g.tracker.getChanges().cellCount).toBe(0);
    g.replace(later as unknown as Row[]);
    expect(g.tracker.getChanges().rows[0]?.columnKeys).toEqual(['qty']);
  });

  it('グリッドの変更で消えた行と同じキーの行が外から届いたら控えを捨てる', () => {
    const g = setup();
    g.edit(2, { qty: 20 });
    g.history.applyRows((prev) => prev.filter((row) => row.id !== 2));
    g.render();
    expect(g.tracker.getSnapshot().cellCount).toBe(0);
    g.replace([...g.getRows(), { id: 2, name: 'b2', qty: 99 }]);
    expect(g.tracker.getUnsavedCells(2)).toBeUndefined();
    expect(g.tracker.getChanges().cellCount).toBe(0);
  });

  it('外したあとも getChanges() は外したときの控えを返す(CT-R4)', () => {
    const g = setup();
    g.edit(2, { qty: 20 });
    g.tracker.dispose();
    expect(g.tracker.getChanges().rows[0]?.columnKeys).toEqual(['qty']);
  });

  it('描くたびに作り直した同じ列の定義では描画に読み直させない', () => {
    const g = setup();
    g.edit(2, { qty: 20 });
    const version = g.tracker.getSnapshot().version;
    g.setColumns(columns.map((column) => ({ ...column })));
    expect(g.tracker.getSnapshot().version).toBe(version);
  });

  it('subscribe は控えが変わったときに呼ばれ、version が増える', () => {
    const g = setup();
    const listener = vi.fn();
    g.tracker.subscribe(listener);
    const version = g.tracker.getSnapshot().version;
    g.edit(1, { qty: 5 });
    expect(listener).toHaveBeenCalled();
    expect(g.tracker.getSnapshot().version).toBeGreaterThan(version);
  });
});

// 追加(1.8.0 / applyRows の asSaved): 届いた行を保存済みの値として取り込む(グリッドの gridApi と同じく、履歴の applyRows の
//   関数の形で absorbSavedRows を通して undoable: false で渡す)。
describe('changeTracker: 届いた行を保存済みの値にする(asSaved)', () => {
  const applySaved = (g: ReturnType<typeof setup>, server: Row[]) => {
    g.history.applyRows((prev) => g.tracker.absorbSavedRows(prev, server), { undoable: false });
    g.render();
  };

  it('直していない列と行は届いた値、未保存のセルは今の値を残して届いた値を保存済みにする(取り消すと届いた値)', () => {
    const g = setup();
    g.edit(2, { qty: 20 });
    // ほかの人が同じセルを 999 に、名前を B に変えた。
    applySaved(g, baseRows().map((row) => (row.id === 2 ? { ...row, qty: 999, name: 'B' } : row)));
    expect(g.getRows()[1]).toEqual({ id: 2, name: 'B', qty: 20 });
    expect(g.tracker.getSavedValue(2, 'qty')).toEqual({ value: 999 });
    expect(g.tracker.getChanges().rows[0]?.original).toEqual({ id: 2, name: 'B', qty: 999 });
    g.tracker.revertChanges();
    g.render();
    expect(g.getRows()[1]?.qty).toBe(999);
    expect(g.tracker.getChanges().cellCount).toBe(0);
  });

  it('今の値が届いた値と同じなら保存済みになり印が消える', () => {
    const g = setup();
    g.edit(2, { qty: 20 });
    applySaved(g, baseRows().map((row) => (row.id === 2 ? { ...row, qty: 20 } : row)));
    expect(g.tracker.getChanges().cellCount).toBe(0);
    expect(g.getRows()[1]?.qty).toBe(20);
  });

  it('保存の応答(サーバーが整えた値)を入れても、待つ間に直したセルは残る', () => {
    const g = setup();
    g.edit(1, { name: ' x ' });
    const sent = g.tracker.getChanges();
    // 待つ間に数量を直し、名前も打ち直した。
    g.edit(1, { qty: 7 });
    g.edit(1, { name: 'y' });
    g.tracker.markChangesSaved(sent);
    // サーバーは前後の空白を詰めて 'x' で保存した。
    applySaved(g, baseRows().map((row) => (row.id === 1 ? { ...row, name: 'x' } : row)));
    expect(g.getRows()[0]).toEqual({ id: 1, name: 'y', qty: 7 });
    const changes = g.tracker.getChanges();
    expect(changes.rows[0]?.columnKeys).toEqual(['name', 'qty']);
    expect(changes.rows[0]?.original).toEqual({ id: 1, name: 'x', qty: 1 });
  });

  it('元に戻すの履歴には積まず、グリッドで直した変更だけを戻せる', () => {
    const g = setup();
    g.edit(3, { name: 'C' });
    applySaved(g, baseRows().map((row) => (row.id === 1 ? { ...row, qty: 100 } : row)));
    expect(g.history.canUndo()).toBe(true);
    g.history.undo();
    g.render();
    expect(g.getRows().map((row) => [row.name, row.qty])).toEqual([
      ['a', 100],
      ['b', 2],
      ['c', 3],
    ]);
    expect(g.tracker.getChanges().cellCount).toBe(0);
  });

  it('効いていないときは届いた行のまま', () => {
    const tracker = createChangeTracker<Row>();
    const server = baseRows();
    tracker.update({ enabled: false, rows: baseRows(), columns, rowKeyGetter: (row) => row.id, applyRows: undefined });
    expect(tracker.absorbSavedRows(baseRows(), server)).toBe(server);
  });
});

// 追加(1.10.0 / trackChanges={{ rows: true }}): 行の追加と削除の追跡。
describe('changeTracker(行の追加と削除)', () => {
  const add = (g: ReturnType<typeof setup>, row: Row) => g.emit([...g.getRows(), row]);
  const remove = (g: ReturnType<typeof setup>, ...ids: number[]) => g.emit(g.getRows().filter((row) => !ids.includes(row.id)));

  it('グリッドで足した行は added に 1 回だけ入り、セルの未保存に数えない', () => {
    const onChangesChange = vi.fn();
    const g = setup({ trackRows: true, onChangesChange });
    add(g, { id: 4, name: 'd', qty: 4 });
    g.edit(4, { qty: 40 });
    g.edit(4, { name: 'D' });
    expect(g.tracker.isAddedRow(4)).toBe(true);
    expect(g.tracker.getChanges()).toEqual({
      rows: [],
      rowCount: 0,
      cellCount: 0,
      added: [{ rowKey: 4, row: { id: 4, name: 'D', qty: 40 } }],
      removed: [],
      addedCount: 1,
      removedCount: 0,
    });
    expect(onChangesChange).toHaveBeenLastCalledWith({ rowCount: 0, cellCount: 0, addedCount: 1, removedCount: 0 });
    expect(g.tracker.getUnsavedRowKeys()).toEqual([4]);
  });

  it('消した行は removed に消す前の保存済みの値で入る(未保存のセルは保存済みの値へ戻した行)', () => {
    const g = setup({ trackRows: true });
    g.edit(2, { qty: 20 });
    remove(g, 2);
    const changes = g.tracker.getChanges();
    expect(changes.removed).toEqual([{ rowKey: 2, row: { id: 2, name: 'b', qty: 2 } }]);
    expect(changes.removedCount).toBe(1);
    // 消した行のセルは数えない。
    expect(changes.cellCount).toBe(0);
  });

  it('足した行を消すと何も無かったことになり、元に戻す / やり直すで追加と削除が行き来する', () => {
    const g = setup({ trackRows: true });
    add(g, { id: 4, name: 'd', qty: 4 });
    remove(g, 4);
    expect(g.tracker.getSnapshot()).toMatchObject({ addedCount: 0, removedCount: 0 });
    remove(g, 1);
    expect(g.tracker.getSnapshot()).toMatchObject({ removedCount: 1 });
    g.history.undo();
    g.render();
    expect(g.tracker.getSnapshot()).toMatchObject({ addedCount: 0, removedCount: 0 });
    g.history.redo();
    g.render();
    expect(g.tracker.getChanges().removed?.map((entry) => entry.rowKey)).toEqual([1]);
  });

  it('消した行を元に戻すと、そのセルの未保存の印も戻る', () => {
    const g = setup({ trackRows: true });
    g.edit(2, { qty: 20 });
    remove(g, 2);
    expect(g.tracker.getUnsavedCells(2)).toBeUndefined();
    g.history.undo();
    g.render();
    expect(g.tracker.getChanges()).toMatchObject({ rowCount: 1, cellCount: 1, removedCount: 0 });
  });

  it('外からの差し替えで増えた行と減った行は数えない', () => {
    const g = setup({ trackRows: true });
    g.replace([...baseRows(), { id: 9, name: 'z', qty: 9 }]);
    g.replace(baseRows().slice(1));
    expect(g.tracker.getChanges()).toMatchObject({ addedCount: 0, removedCount: 0 });
  });

  it('外からの差し替えで足した行が消えたら added から外し、消した行が届いたら removed から外す', () => {
    const g = setup({ trackRows: true });
    add(g, { id: 4, name: 'd', qty: 4 });
    remove(g, 1);
    g.replace(baseRows());
    expect(g.tracker.getChanges()).toMatchObject({ addedCount: 0, removedCount: 0 });
  });

  it('markChangesSaved(): すべて / 行のキー / 送った一覧(送った後に直した列は未保存のセルとして残る)', () => {
    const g = setup({ trackRows: true });
    add(g, { id: 4, name: 'd', qty: 4 });
    remove(g, 1);
    g.tracker.markChangesSaved([1]);
    expect(g.tracker.getChanges()).toMatchObject({ addedCount: 1, removedCount: 0 });
    const sent = g.tracker.getChanges();
    g.edit(4, { qty: 44 });
    g.tracker.markChangesSaved(sent);
    expect(g.tracker.isAddedRow(4)).toBe(false);
    expect(g.tracker.getChanges()).toMatchObject({ addedCount: 0, rowCount: 1, cellCount: 1 });
    expect(g.tracker.getChanges().rows[0]).toMatchObject({ rowKey: 4, original: { id: 4, name: 'd', qty: 4 }, columnKeys: ['qty'] });
    add(g, { id: 5, name: 'e', qty: 5 });
    g.tracker.markChangesSaved();
    expect(g.tracker.getChanges()).toMatchObject({ rowCount: 0, cellCount: 0, addedCount: 0, removedCount: 0 });
  });

  it('送った後に足した行を消してから markChangesSaved(送ったもの) → 消した行に数える(サーバーには残るため。RA-3)', () => {
    const g = setup({ trackRows: true });
    add(g, { id: 4, name: 'd', qty: 4 });
    const sent = g.tracker.getChanges();
    remove(g, 4);
    expect(g.tracker.getSnapshot()).toMatchObject({ addedCount: 0, removedCount: 0 });
    g.tracker.markChangesSaved(sent);
    expect(g.tracker.getChanges()).toMatchObject({
      addedCount: 0,
      removedCount: 1,
      removed: [{ rowKey: 4, row: { id: 4, name: 'd', qty: 4 } }],
    });
  });

  it('送った後に消した行を元に戻してから markChangesSaved(送ったもの) → 足した行に数える(サーバーでは消えたため。RA-3)', () => {
    const g = setup({ trackRows: true });
    remove(g, 2);
    const sent = g.tracker.getChanges();
    g.history.undo();
    g.render();
    g.tracker.markChangesSaved(sent);
    expect(g.tracker.getChanges()).toMatchObject({
      addedCount: 1,
      removedCount: 0,
      added: [{ rowKey: 2, row: { id: 2, name: 'b', qty: 2 } }],
    });
  });

  it('消した行を保存してから元に戻すと「足した行」だけに数え、セルの変更には数えない(RA-4)', () => {
    const g = setup({ trackRows: true });
    g.edit(2, { qty: 20 });
    remove(g, 2);
    g.tracker.markChangesSaved(g.tracker.getChanges());
    expect(g.tracker.getSnapshot()).toMatchObject({ rowCount: 0, cellCount: 0, addedCount: 0, removedCount: 0 });
    g.history.undo();
    g.render();
    expect(g.tracker.getChanges()).toMatchObject({ rowCount: 0, cellCount: 0, addedCount: 1, removedCount: 0 });
  });

  it('rows: true でないときの送った一覧(行のキーだけの控え)は行の追加と削除へ読み替えない', () => {
    const g = setup();
    g.edit(2, { qty: 20 });
    g.tracker.markChangesSaved({ rows: [], added: [{ rowKey: 9, row: { id: 9, name: 'z', qty: 9 } }], removed: [{ rowKey: 2 }] });
    expect(g.tracker.getChanges()).toMatchObject({ rowCount: 1, cellCount: 1 });
    expect(g.tracker.getChanges().added).toBeUndefined();
  });

  it('送った一覧に added / removed が無ければ、行の追加と削除は未保存のまま(1.9 までの形の一覧)', () => {
    const g = setup({ trackRows: true });
    add(g, { id: 4, name: 'd', qty: 4 });
    g.edit(2, { qty: 20 });
    const { rows } = g.tracker.getChanges();
    g.tracker.markChangesSaved({ rows });
    expect(g.tracker.getChanges()).toMatchObject({ cellCount: 0, addedCount: 1 });
  });

  it('revertChanges(): 足した行を消し、消した行を元の場所(保存済みの値)へ戻す。1 回の変更として履歴に積む', () => {
    const g = setup({ trackRows: true });
    g.edit(2, { qty: 20 });
    remove(g, 2, 3);
    add(g, { id: 4, name: 'd', qty: 4 });
    g.tracker.revertChanges();
    g.render();
    expect(g.getRows()).toEqual(baseRows());
    expect(g.tracker.getChanges()).toMatchObject({ rowCount: 0, cellCount: 0, addedCount: 0, removedCount: 0 });
    g.history.undo();
    g.render();
    expect(g.getRows().map((row) => row.id)).toEqual([1, 4]);
    expect(g.tracker.getChanges()).toMatchObject({ addedCount: 1, removedCount: 2 });
  });

  it('revertChanges(rowKeys): 渡した行だけ。続けて消した行は前の行の後ろへ順に戻る', () => {
    const g = setup({ trackRows: true, rows: [...baseRows(), { id: 4, name: 'd', qty: 4 }, { id: 5, name: 'e', qty: 5 }] });
    remove(g, 2);
    remove(g, 3);
    remove(g, 5);
    g.tracker.revertChanges([3]);
    g.render();
    expect(g.getRows().map((row) => row.id)).toEqual([1, 3, 4]);
    g.tracker.revertChanges([2, 5]);
    g.render();
    expect(g.getRows().map((row) => row.id)).toEqual([1, 2, 3, 4, 5]);
  });

  it('applyRows の asSaved: 届いた行にある足した行は保存済み、無い足した行は残す。届いた行にある消した行は消したまま', () => {
    const g = setup({ trackRows: true });
    add(g, { id: 4, name: 'd', qty: 4 });
    add(g, { id: 5, name: 'e', qty: 5 });
    remove(g, 1);
    // サーバーは 4 を保存し(5 はまだ)、1 の削除はまだ届いていない。
    g.history.applyRows(
      (prev) => g.tracker.absorbSavedRows(prev, [...baseRows(), { id: 4, name: 'd', qty: 4 }]),
      { undoable: false },
    );
    g.render();
    expect(g.getRows().map((row) => row.id)).toEqual([2, 3, 4, 5]);
    expect(g.tracker.getChanges()).toMatchObject({ addedCount: 1, removedCount: 1 });
    expect(g.tracker.getChanges().added?.[0]?.rowKey).toBe(5);
  });

  it('保存を待つ間に、送った削除を元に戻す / 送った追加を消す → 保存の応答を asSaved で取り込んでも行の変更が残る(E4-01 / E4-02)', () => {
    const g = setup({ trackRows: true });
    add(g, { id: 4, name: 'd', qty: 4 });
    remove(g, 2);
    const sent = g.tracker.getChanges();
    // 待つ間: 足した行 4 を消し(元に戻すと同じ)、消した行 2 を戻す。
    remove(g, 4);
    g.emit([...g.getRows().slice(0, 1), baseRows()[1] as Row, ...g.getRows().slice(1)]);
    // 応答: サーバーは 4 を足し、2 を消した。
    g.tracker.markChangesSaved(sent);
    const serverRows: Row[] = [{ id: 1, name: 'a', qty: 1 }, { id: 3, name: 'c', qty: 3 }, { id: 4, name: 'd', qty: 4 }];
    g.history.applyRows((prev) => g.tracker.absorbSavedRows(prev, serverRows), { undoable: false });
    g.render();
    // 戻した行 2 は表に残り「追加」(サーバーへ入れ直す)、消した行 4 は表に無く「削除」(サーバーから消す)。
    expect(g.getRows().map((row) => row.id)).toEqual([1, 2, 3]);
    const changes = g.tracker.getChanges();
    expect(changes.added?.map((entry) => entry.rowKey)).toEqual([2]);
    expect(changes.removed?.map((entry) => entry.rowKey)).toEqual([4]);
  });

  it('返った行を今の行に重ねて asSaved で渡しても、待つ間の変更(足した・直した・消した)は残る(E1-01)', () => {
    const g = setup({ trackRows: true });
    g.edit(1, { name: 'a ' });
    const sent = g.tracker.getChanges();
    // 待つ間: 行 4 を足し、行 2 を直し、行 3 を消す。
    add(g, { id: 4, name: 'd', qty: 4 });
    g.edit(2, { qty: 20 });
    remove(g, 3);
    g.tracker.markChangesSaved(sent);
    // サーバーは行 1 だけを(空白を詰めて)返し、今の行に重ねて渡す。
    const returned = new Map([[1, { id: 1, name: 'a', qty: 1 }]]);
    g.history.applyRows(
      (prev) => g.tracker.absorbSavedRows(prev, prev.map((row) => returned.get(row.id) ?? row)),
      { undoable: false },
    );
    g.render();
    expect(g.getRows().map((row) => [row.id, row.name])).toEqual([[1, 'a'], [2, 'b'], [4, 'd']]);
    const changes = g.tracker.getChanges();
    expect(changes.rows.map((entry) => [entry.rowKey, entry.columnKeys])).toEqual([[2, ['qty']]]);
    expect(changes.added?.map((entry) => entry.rowKey)).toEqual([4]);
    expect(changes.removed?.map((entry) => entry.rowKey)).toEqual([3]);
  });

  it('rows: true でなければ added / removed を入れず、件数も 1.9 と同じ形', () => {
    const onChangesChange = vi.fn();
    const g = setup({ onChangesChange });
    add(g, { id: 4, name: 'd', qty: 4 });
    remove(g, 1);
    g.edit(2, { qty: 20 });
    expect(g.tracker.getChanges()).toEqual({
      rows: [expect.objectContaining({ rowKey: 2 })],
      rowCount: 1,
      cellCount: 1,
    });
    expect(onChangesChange).toHaveBeenLastCalledWith({ rowCount: 1, cellCount: 1 });
    expect(g.tracker.isAddedRow(4)).toBe(false);
  });

  it('外したときは 0 件を同じ形で知らせる', () => {
    const onChangesChange = vi.fn();
    const g = setup({ trackRows: true, onChangesChange });
    add(g, { id: 4, name: 'd', qty: 4 });
    g.tracker.dispose();
    expect(onChangesChange).toHaveBeenLastCalledWith({ rowCount: 0, cellCount: 0, addedCount: 0, removedCount: 0 });
  });
});