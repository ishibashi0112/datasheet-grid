// 追加(1.18.0 / 右クリックの「上に / 下に行を挿入」「行を削除」): 行の数・位置・新しい rows のテストです。
import { describe, expect, it } from 'vitest';
import {
  countDataRowsInRange,
  deleteRowsAt,
  insertRowsAt,
  resolveRowDeleteSources,
  resolveRowInsertPlan,
} from './rowInsertDelete';
import type { GridLabelRow, RowModel } from '../model/gridTypes.unbound';

type Row = { id: number; name: string };
const rows: Row[] = [
  { id: 1, name: 'a' },
  { id: 2, name: 'b' },
  { id: 3, name: 'c' },
  { id: 4, name: 'd' },
];

// order = 表の並び(rows の中の位置)。
const makeRowModel = (order: number[], extra: Partial<RowModel<Row>> = {}): RowModel<Row> => ({
  getRowCount: () => order.length,
  getRow: (view) => rows[order[view] ?? -1] as Row,
  getSourceIndex: (view) => order[view] ?? -1,
  getRowKey: (view) => rows[order[view] ?? -1]?.id ?? view,
  ...extra,
});

describe('resolveRowInsertPlan', () => {
  it('並べ替えの無い表: 上 = 一番上の行の前、下 = 一番下の行の後。数は範囲のデータの行', () => {
    const model = makeRowModel([0, 1, 2, 3]);
    expect(resolveRowInsertPlan(model, rows.length, 1, 2, 'above')).toEqual({ position: 1, count: 2 });
    expect(resolveRowInsertPlan(model, rows.length, 2, 1, 'below')).toEqual({ position: 3, count: 2 });
    expect(resolveRowInsertPlan(model, rows.length, 3, 3, 'below')).toEqual({ position: 4, count: 1 });
  });

  it('並べ替え中は表で一番上 / 一番下の行の rows の中の位置', () => {
    // 表の並び: d, b, c, a
    const model = makeRowModel([3, 1, 2, 0]);
    expect(resolveRowInsertPlan(model, rows.length, 0, 1, 'above')).toEqual({ position: 3, count: 2 });
    expect(resolveRowInsertPlan(model, rows.length, 0, 1, 'below')).toEqual({ position: 2, count: 2 });
  });

  it('ラベル行・入力行は数えず、データの行が無ければ null', () => {
    const label = { kind: 'label' } as unknown as GridLabelRow<Row>;
    const model = makeRowModel([0, 1, 2, 3], {
      getLabelRow: (view) => (view === 0 ? label : undefined),
      newRow: { index: 4 } as RowModel<Row>['newRow'],
      getRowCount: () => 5,
    });
    expect(countDataRowsInRange(model, 0, 4)).toBe(3);
    expect(resolveRowInsertPlan(model, rows.length, 0, 0, 'above')).toBeNull();
    expect(resolveRowInsertPlan(model, rows.length, 0, 1, 'above')).toEqual({ position: 1, count: 1 });
    // 入力行の上(最後のデータの行の後)に足す。
    expect(resolveRowInsertPlan(model, rows.length, 3, 4, 'below')).toEqual({ position: 4, count: 1 });
  });

  it('範囲は行の数で寄せる', () => {
    const model = makeRowModel([0, 1]);
    expect(countDataRowsInRange(model, 0, 10)).toBe(2);
  });
});

describe('insertRowsAt / deleteRowsAt', () => {
  it('位置の前に足す・位置を消す(元の配列は変えない)', () => {
    const extra = [{ id: 9, name: 'x' }];
    expect(insertRowsAt(rows, 1, extra).map((row) => row.id)).toEqual([1, 9, 2, 3, 4]);
    expect(insertRowsAt(rows, 99, extra).map((row) => row.id)).toEqual([1, 2, 3, 4, 9]);
    expect(deleteRowsAt(rows, [0, 2]).map((row) => row.id)).toEqual([2, 4]);
    expect(rows).toHaveLength(4);
  });

  it('削除の位置は昇順・重なりなし(並べ替え中・ラベル行は除く)', () => {
    const label = { kind: 'label' } as unknown as GridLabelRow<Row>;
    const model = makeRowModel([3, 1, 2, 0], { getLabelRow: (view) => (view === 2 ? label : undefined) });
    expect(resolveRowDeleteSources(model, 0, 3)).toEqual([0, 1, 3]);
  });
});