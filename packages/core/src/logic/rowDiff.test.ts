// 追加(1.13.0 / 差分の表示): baseline との突き合わせと削除の行の差し込みのテストです。
import { describe, expect, it } from 'vitest';
import {
  buildBaselineIndex,
  collectRemovedViewIndexes,
  computeRowDiff,
  createRemovedRowModel,
  diffRowCells,
  mergeRemovedIntoOrder,
  resolveRemovedRowsComparator,
  type RowDiffCache,
} from './rowDiff';
import { resolveTrackedColumns } from './changeTracking';
import type { GridColumn } from '../model/gridTypes.unbound';

type Row = { code: string; name: string; price: number; tags?: string[] };

const columns: GridColumn<Row>[] = [
  { key: 'code', title: '品番', width: 80 },
  { key: 'name', title: '品名', width: 120 },
  { key: 'price', title: '単価', width: 80 },
  // 計算列は比べない。
  { key: 'tax', title: '税込', width: 80, getValue: (row) => Math.round(row.price * 1.1) },
  { key: 'tags', title: 'タグ', width: 80, editor: { type: 'select', multiple: true, options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }] } },
];
const tracked = resolveTrackedColumns(columns);
const key = (row: Row) => row.code;

const november: Row[] = [
  { code: 'P1', name: 'ボルト', price: 100 },
  { code: 'P2', name: 'ナット', price: 50 },
  { code: 'P3', name: '座金', price: 30 },
  { code: 'P4', name: 'ねじ', price: 80 },
  { code: 'P5', name: 'ピン', price: 20 },
];

describe('diffRowCells', () => {
  it('違う列 → baseline の値。同じ行・計算列・複数選択の中身が同じなら違いにしない', () => {
    const base = november[0]!;
    expect(diffRowCells(base, base, tracked)).toBeNull();
    expect(diffRowCells({ ...base }, base, tracked)).toBeNull();
    expect([...(diffRowCells({ ...base, price: 120, name: 'ボルト M8' }, base, tracked) ?? [])]).toEqual([
      ['name', 'ボルト'],
      ['price', 100],
    ]);
    expect(diffRowCells({ ...base, tags: ['a', 'b'] }, { ...base, tags: ['a', 'b'] }, tracked)).toBeNull();
  });
});

describe('computeRowDiff', () => {
  it('追加・削除・変更をキーで決める', () => {
    const december: Row[] = [
      { code: 'P1', name: 'ボルト', price: 120 },
      november[1]!,
      // P3 と P5 は削除、P6 は追加。
      { code: 'P4', name: 'ねじ(ステンレス)', price: 80 },
      { code: 'P6', name: 'リベット', price: 10 },
    ];
    const diff = computeRowDiff(december, buildBaselineIndex(november, key), key, tracked);
    expect([...diff.records.keys()]).toEqual(['P1', 'P4']);
    expect(diff.records.get('P1')).toEqual({ saved: new Map([['price', 100]]), index: 0, present: true });
    expect(diff.records.get('P4')!.index).toBe(2);
    expect(diff.cellCount).toBe(2);
    expect([...diff.rowChanges.added]).toEqual([['P6', { index: 3 }]]);
    expect(diff.removedKeys).toEqual(['P3', 'P5']);
    expect(diff.rowChanges.removed.get('P3')).toEqual({ row: november[2], index: 2, afterKey: 'P2' });
    expect(diff.rowChanges.removed.get('P5')).toEqual({ row: november[4], index: 4, afterKey: 'P4' });
  });

  it('同じキーの 2 つ目は比べない。baseline の同じキーは最初の行', () => {
    const diff = computeRowDiff(
      [{ code: 'P1', name: 'x', price: 1 }, { code: 'P1', name: 'y', price: 2 }],
      buildBaselineIndex([november[0]!, { code: 'P1', name: 'z', price: 9 }], key),
      key,
      tracked,
    );
    expect(diff.records.get('P1')!.saved.get('name')).toBe('ボルト');
    expect(diff.rowChanges.removed.size).toBe(0);
  });

  it('行のオブジェクトが同じなら控えから引く(比べ直さない)', () => {
    let reads = 0;
    const counting: GridColumn<Row>[] = [
      { key: 'name', title: '品名', width: 80, getValue: (row) => { reads += 1; return row.name; }, setValue: (row, value) => ({ ...row, name: String(value) }) },
    ];
    const trackedCounting = resolveTrackedColumns(counting);
    const rows = november.map((row) => ({ ...row }));
    const cache: RowDiffCache<Row> = new WeakMap();
    const index = buildBaselineIndex(november, key);
    computeRowDiff(rows, index, key, trackedCounting, cache);
    const first = reads;
    expect(first).toBe(10);
    const edited = rows.slice();
    edited[1] = { ...rows[1]!, name: 'ナット M6' };
    const diff = computeRowDiff(edited, index, key, trackedCounting, cache);
    expect(reads - first).toBe(2);
    expect([...diff.records.keys()]).toEqual(['P2']);
  });
});

describe('mergeRemovedIntoOrder', () => {
  const december: Row[] = [november[0]!, november[1]!, november[3]!];
  const index = buildBaselineIndex(november, key);
  const removed = [
    { key: 'P3', row: november[2]! },
    { key: 'P5', row: november[4]! },
  ];

  it('並べ替えていない: baseline ですぐ前にあった表示中の行の次', () => {
    const order = Int32Array.from([0, 1, 2]);
    const merged = mergeRemovedIntoOrder({ rows: december, order, removed, rowKeyGetter: key, baselineIndex: index, comparator: null });
    expect([...merged]).toEqual([0, 1, -1, 2, -2]);
    expect([...collectRemovedViewIndexes(merged)]).toEqual([2, 4]);
    // すぐ前の行(P2)が絞り込みで出ていなければ、さらに前の行(P1)の次。
    const filtered = mergeRemovedIntoOrder({
      rows: december,
      order: Int32Array.from([0, 2]),
      removed,
      rowKeyGetter: key,
      baselineIndex: index,
      comparator: null,
    });
    expect([...filtered]).toEqual([0, -1, 2, -2]);
    // 先頭の行が削除なら先頭へ。
    const head = mergeRemovedIntoOrder({
      rows: december,
      order: Int32Array.from([1, 2]),
      removed: [{ key: 'P1', row: november[0]! }],
      rowKeyGetter: key,
      baselineIndex: index,
      comparator: null,
    });
    expect([...head]).toEqual([-1, 1, 2]);
  });

  it('並べ替えている: 同じ比べ方で差し込む(同じ値はデータの行の後ろ)', () => {
    const comparator = resolveRemovedRowsComparator(columns, [{ columnKey: 'price', direction: 'asc' }]);
    // 単価の昇順: P2(50) P4(80) P1(100)
    const order = Int32Array.from([1, 2, 0]);
    const merged = mergeRemovedIntoOrder({
      rows: december,
      order,
      removed: [...removed, { key: 'P9', row: { code: 'P9', name: 'x', price: 80 } }],
      rowKeyGetter: key,
      baselineIndex: index,
      comparator,
    });
    // P5(20) P3(30) P2(50) P4(80) P9(80) P1(100)
    expect([...merged]).toEqual([-2, -1, 1, 2, -3, 0]);
    expect(resolveRemovedRowsComparator(columns, [])).toBeNull();
  });

  it('createRemovedRowModel: 削除の行は getRow が undefined・getLabelRow が記述子・getRemovedRow が baseline の行', () => {
    const merged = Int32Array.from([0, -1, 1]);
    const model = createRemovedRowModel(merged, december, removed, key);
    expect(model.getRowCount()).toBe(3);
    expect(model.getRow(1)).toBeUndefined();
    expect(model.getSourceIndex(1)).toBeUndefined();
    expect(model.getRowKey(1)).toBe('P3');
    expect(model.getLabelRow?.(1)?.kind).toBe('label');
    expect(model.getRemovedRow?.(1)).toBe(november[2]);
    expect(model.getRow(2)).toBe(december[1]);
    expect(model.getRowKey(2)).toBe('P2');
    expect(model.getLabelRow?.(2)).toBeUndefined();
    expect(model.getRemovedRow?.(2)).toBeUndefined();
  });
});