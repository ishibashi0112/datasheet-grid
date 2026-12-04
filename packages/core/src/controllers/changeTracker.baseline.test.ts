// 追加(1.13.0 / 差分の表示): changeTracker の baseline のとき(突き合わせのランナー rowDiffer)のテストです。グリッドの変更は
//   本物の historyController から知らせ、親の描き直しは update(args) で再現します(changeTracker.test と同じ組み立て)。
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createChangeTracker, type ChangeTrackerArgs } from './changeTracker';
import { createHistoryController } from './historyController';
import { createRowDiffer } from './rowDiffer';
import type { GridChangesSummary, GridColumn } from '../model/gridTypes.core';

type Row = { id: number; name: string; qty: number };

const columns: GridColumn<Row>[] = [
  { key: 'name', title: '名前', width: 100 },
  { key: 'qty', title: '数', width: 100 },
  { key: 'total', title: '合計', width: 100, getValue: (row) => row.qty * 10 },
];

const baseline: Row[] = [
  { id: 1, name: 'a', qty: 1 },
  { id: 2, name: 'b', qty: 2 },
  { id: 3, name: 'c', qty: 3 },
  { id: 4, name: 'd', qty: 4 },
];

const setup = (options: { rows?: Row[]; baseline?: Row[]; onChangesChange?: (s: GridChangesSummary) => void } = {}) => {
  let rows = options.rows ?? baseline.map((row) => ({ ...row }));
  let currentBaseline: Row[] | undefined = options.baseline ?? baseline;
  const tracker = createChangeTracker<Row>();
  const history = createHistoryController<Row>();
  const onRowsChange = vi.fn((next: Row[]) => {
    rows = next;
  });
  const trackerArgs = (): ChangeTrackerArgs<Row> => ({
    enabled: true,
    rows,
    columns,
    rowKeyGetter: (row) => row.id,
    applyRows: (next) => history.applyRows(next),
    baseline: currentBaseline,
    createRowDiffer,
  });
  const render = () => {
    history.update({
      rows,
      selection: null,
      activeCell: null,
      onRowsChange,
      dispatch: () => {},
      enabled: true,
      limit: 50,
      rowKeyGetter: (row) => row.id,
      onGridRowsChange: tracker.noteGridRowsChange,
    });
    tracker.update(trackerArgs());
    tracker.notifyChanges(options.onChangesChange);
  };
  render();
  return {
    tracker,
    history,
    render,
    getRows: () => rows,
    edit: (id: number, patch: Partial<Row>) => {
      history.handleRowsChange(rows.map((row) => (row.id === id ? { ...row, ...patch } : row)));
      render();
    },
    replace: (next: Row[]) => {
      rows = next;
      render();
    },
    setBaseline: (next: Row[] | undefined) => {
      currentBaseline = next;
      render();
    },
  };
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe('changeTracker の baseline', () => {
  it('baseline と比べた追加・削除・変更を、保存済みの値 = baseline の値として見せる', () => {
    const onChangesChange = vi.fn();
    const g = setup({
      rows: [{ id: 1, name: 'a', qty: 10 }, { id: 2, name: 'b', qty: 2 }, { id: 4, name: 'D', qty: 4 }, { id: 5, name: 'e', qty: 5 }],
      onChangesChange,
    });
    expect(g.tracker.getSnapshot()).toMatchObject({ rowCount: 2, cellCount: 2, addedCount: 1, removedCount: 1 });
    expect(onChangesChange).toHaveBeenLastCalledWith({ rowCount: 2, cellCount: 2, addedCount: 1, removedCount: 1 });
    expect(g.tracker.getSavedValue(1, 'qty')).toEqual({ value: 1 });
    expect(g.tracker.isAddedRow(5)).toBe(true);
    const changes = g.tracker.getChanges();
    expect(changes.rows.map((entry) => [entry.rowKey, entry.columnKeys, entry.original])).toEqual([
      [1, ['qty'], { id: 1, name: 'a', qty: 1 }],
      [4, ['name'], { id: 4, name: 'd', qty: 4 }],
    ]);
    expect(changes.added).toEqual([{ rowKey: 5, row: { id: 5, name: 'e', qty: 5 } }]);
    expect(changes.removed).toEqual([{ rowKey: 3, row: baseline[2] }]);
  });

  it('グリッドで直すと比べ直し、baseline の値へ打ち直すと印が消える', () => {
    const g = setup();
    expect(g.tracker.getSnapshot()).toMatchObject({ rowCount: 0, cellCount: 0 });
    g.edit(2, { qty: 20 });
    expect(g.tracker.getSnapshot()).toMatchObject({ rowCount: 1, cellCount: 1 });
    g.edit(2, { qty: 2 });
    expect(g.tracker.getSnapshot()).toMatchObject({ rowCount: 0, cellCount: 0 });
    // 外からの差し替えも比べる(誰が変えたかに関係ない)。
    g.replace(g.getRows().filter((row) => row.id !== 1));
    expect(g.tracker.getSnapshot().removedCount).toBe(1);
  });

  it('revertChanges() は baseline へ戻す(削除の行は元の場所へ、追加の行は消す。履歴 1 つ)', () => {
    const g = setup({ rows: [{ id: 2, name: 'B', qty: 2 }, { id: 4, name: 'd', qty: 4 }, { id: 9, name: 'x', qty: 9 }] });
    g.tracker.revertChanges();
    g.render();
    expect(g.getRows()).toEqual(baseline);
    expect(g.tracker.getSnapshot()).toMatchObject({ rowCount: 0, cellCount: 0, addedCount: 0, removedCount: 0 });
    g.history.undo();
    g.render();
    expect(g.getRows().map((row) => row.id)).toEqual([2, 4, 9]);
  });

  it('markChangesSaved と asSaved は何もしない(開発時に 1 回警告)', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const g = setup({ rows: [{ id: 1, name: 'z', qty: 1 }] });
    g.tracker.markChangesSaved();
    g.tracker.markChangesSaved();
    expect(g.tracker.getSnapshot().cellCount).toBe(1);
    const saved = [{ id: 1, name: 'y', qty: 1 }];
    expect(g.tracker.absorbSavedRows(g.getRows(), saved)).toBe(saved);
    const messages = warn.mock.calls.map((call) => String(call[0]));
    expect(messages.filter((m) => m.includes('markChangesSaved()')).length).toBeLessThanOrEqual(1);
  });

  it('baseline を外すと 1.8.0 の控えに戻る(比べた結果は消える)', () => {
    const g = setup({ rows: [{ id: 1, name: 'z', qty: 1 }] });
    expect(g.tracker.getSnapshot().removedCount).toBe(3);
    g.setBaseline(undefined);
    expect(g.tracker.getSnapshot()).toMatchObject({ rowCount: 0, cellCount: 0, addedCount: 0, removedCount: 0 });
    g.edit(1, { qty: 5 });
    expect(g.tracker.getSavedValue(1, 'qty')).toEqual({ value: 1 });
  });
});

describe('rowDiffer の時間分割', () => {
  it('大きな表は続きを後で比べ、終わったら知らせる。flush で同期で終える', async () => {
    const big = Array.from({ length: 200_000 }, (_, i) => ({ id: i, name: `n${i}`, qty: i }));
    const changed = big.map((row) => (row.id % 1000 === 0 ? { ...row, qty: -1 } : { ...row }));
    const differ = createRowDiffer<Row>();
    const listener = vi.fn();
    differ.subscribe(listener);
    const tracked = new Map(columns.filter((c) => !c.getValue).map((c) => [c.key, c] as const));
    const done = differ.update({ rows: changed, baseline: big, rowKeyGetter: (row) => row.id, trackedColumns: tracked });
    if (!done) {
      expect(differ.isRunning()).toBe(true);
      expect(differ.current()).toBeNull();
      await vi.waitFor(() => expect(listener).toHaveBeenCalled(), { timeout: 5000 });
    }
    expect(differ.current()?.records.size).toBe(200);
    // 1 行だけ直した rows は控えから引くので同期で終わる。
    const edited = changed.slice();
    edited[5] = { ...changed[5]!, qty: 99 };
    expect(differ.update({ rows: edited, baseline: big, rowKeyGetter: (row) => row.id, trackedColumns: tracked })).toBe(true);
    expect(differ.current()?.records.size).toBe(201);
    // flush: 新しい baseline(比べ直し)を同期で終える。
    differ.update({ rows: edited, baseline: big.map((row) => ({ ...row })), rowKeyGetter: (row) => row.id, trackedColumns: tracked });
    differ.flush();
    expect(differ.isRunning()).toBe(false);
    expect(differ.current()?.records.size).toBe(201);
    differ.dispose();
  });
});

// 追加(1.13.0 の実アプリでの点検 RD3-01 / RD2-01)
describe('changeTracker の baseline: onRowsChange の中の getChanges() と Date', () => {
  it('onRowsChange の中(親が描く前)の getChanges() は、出した変更を含む', () => {
    const seen: number[] = [];
    let tracker: ReturnType<typeof createChangeTracker<Row>> | null = null;
    let rows = baseline.map((row) => ({ ...row }));
    const history = createHistoryController<Row>();
    tracker = createChangeTracker<Row>();
    const render = () => {
      history.update({
        rows,
        selection: null,
        activeCell: null,
        onRowsChange: (next: Row[]) => {
          seen.push(tracker!.getChanges().cellCount);
          rows = next;
        },
        dispatch: () => {},
        enabled: true,
        limit: 50,
        rowKeyGetter: (row) => row.id,
        onGridRowsChange: tracker!.noteGridRowsChange,
      });
      tracker!.update({ enabled: true, rows, columns, rowKeyGetter: (row) => row.id, applyRows: (next) => history.applyRows(next), baseline, createRowDiffer });
    };
    render();
    history.handleRowsChange(rows.map((row) => (row.id === 2 ? { ...row, qty: 20 } : row)));
    render();
    history.handleRowsChange(rows.map((row) => (row.id === 3 ? { ...row, qty: 30 } : row)));
    render();
    // 1 回目は 1、2 回目は 2(前は 1 回ずつ遅れて 0 と 1)。
    expect(seen).toEqual([1, 2]);
    expect(tracker.getChanges().cellCount).toBe(2);
  });

  it('親が採らずに描いたら(rows の変わらない描き直し)、出した変更は getChanges() に入らない', () => {
    const g = setup();
    g.history.handleRowsChange(g.getRows().map((row) => (row.id === 1 ? { ...row, qty: 99 } : row)));
    // 親は rows を変えずに描いた(onRowsChange で受けた値を捨てた)ことにする。
    const kept = g.getRows();
    g.replace(baseline.map((row) => ({ ...row })));
    expect(kept).not.toBe(g.getRows());
    expect(g.tracker.getChanges().cellCount).toBe(0);
  });

  it('Date は時刻で比べる(別のインスタンスでも同じ日時なら変更にならない)', () => {
    type DRow = { id: number; at: Date };
    const dateColumns: GridColumn<DRow>[] = [{ key: 'at', title: '日時', width: 100 }];
    const base: DRow[] = [{ id: 1, at: new Date('2026-11-01T00:00:00Z') }, { id: 2, at: new Date('2026-11-02T00:00:00Z') }];
    const current: DRow[] = [{ id: 1, at: new Date('2026-11-01T00:00:00Z') }, { id: 2, at: new Date('2026-11-03T00:00:00Z') }];
    const tracker = createChangeTracker<DRow>();
    tracker.update({ enabled: true, rows: current, columns: dateColumns, rowKeyGetter: (row) => row.id, applyRows: () => {}, baseline: base, createRowDiffer });
    expect(tracker.getChanges().rows.map((entry) => entry.rowKey)).toEqual([2]);
  });
});

describe('rowDiffer の peek', () => {
  it('まだ渡していない rows と比べた結果を、状態を変えずに返す', () => {
    const differ = createRowDiffer<Row>();
    const tracked = new Map(columns.filter((c) => !c.getValue).map((c) => [c.key, c] as const));
    const rows = baseline.map((row) => ({ ...row }));
    expect(differ.peek(rows)).toBeNull();
    differ.update({ rows, baseline, rowKeyGetter: (row) => row.id, trackedColumns: tracked });
    const edited = rows.slice();
    edited[1] = { ...rows[1]!, qty: 20 };
    expect(differ.peek(edited)?.cellCount).toBe(1);
    // 長さの違う rows(足した行)は全体を比べる。
    expect(differ.peek([...edited, { id: 9, name: 'x', qty: 9 }])?.rowChanges.added.size).toBe(1);
    // ランナーの結果は変わらない。
    expect(differ.current()?.cellCount).toBe(0);
    expect(differ.peek(rows)).toBe(differ.current());
    differ.dispose();
  });
});