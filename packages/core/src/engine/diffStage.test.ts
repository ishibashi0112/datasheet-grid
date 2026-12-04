// 追加(1.13.0 / 差分の表示): 行パイプラインの差分の段(engine/diffStage)のテストです。変更のある行だけ・削除の行の差し込み
//   (絞り込み・全体の検索・並べ替え)・控え。
import { describe, expect, it } from 'vitest';
import { createDiffStage, type DiffStageInputs } from './diffStage';
import { createColumnFilterStage } from './columnFilterStage';
import { buildBaselineIndex, computeRowDiff } from '../logic/rowDiff';
import { resolveTrackedColumns } from '../logic/changeTracking';
import { buildNumberColumnFilterValue, createSourceOrder } from '../logic/filtering';
import type { GridColumn } from '../model/gridTypes.unbound';

type Row = { code: string; name: string; price: number };

const columns: GridColumn<Row>[] = [
  { key: 'code', title: '品番', width: 80 },
  { key: 'name', title: '品名', width: 120 },
  { key: 'price', title: '単価', width: 80 },
];
const key = (row: Row) => row.code;
const baseline: Row[] = [
  { code: 'P1', name: 'ボルト', price: 100 },
  { code: 'P2', name: 'ナット', price: 50 },
  { code: 'P3', name: '座金', price: 30 },
  { code: 'P4', name: 'ねじ', price: 80 },
  { code: 'P5', name: 'ピン', price: 20 },
];
// P1 の単価を変更・P3 と P5 を削除・P9 を追加。
const rows: Row[] = [{ ...baseline[0]!, price: 110 }, baseline[1]!, baseline[3]!, { code: 'P9', name: 'ナット大', price: 60 }];
const baselineIndex = buildBaselineIndex(baseline, key);
const diff = computeRowDiff(rows, baselineIndex, key, resolveTrackedColumns(columns));

const inputsOf = (overrides: Partial<DiffStageInputs<Row>> = {}): DiffStageInputs<Row> => ({
  diff,
  baselineIndex,
  changedOnly: false,
  showRemoved: true,
  filterSortColumns: columns,
  columnFilters: {},
  relativeDateKey: '',
  globalFilterColumns: columns,
  globalFilterMatch: undefined,
  globalText: '',
  sort: [],
  ...overrides,
});
const keysOf = (resolution: ReturnType<ReturnType<typeof createDiffStage<Row>>['resolveRemoved']>) => {
  if (resolution === null) {
    return null;
  }
  const model = resolution.rowModel;
  return Array.from({ length: model.getRowCount() }, (_, index) =>
    model.getRemovedRow?.(index) !== undefined ? `-${String(model.getRowKey(index))}` : String(model.getRowKey(index)),
  );
};

describe('filterChangedOnly', () => {
  it('変更のセルか追加のある行だけを残す。changedOnly でない・比べている途中は order のまま', () => {
    const stage = createDiffStage<Row>();
    const order = createSourceOrder(rows.length);
    expect([...stage.filterChangedOnly(rows, order, key, inputsOf({ changedOnly: true }))]).toEqual([0, 3]);
    expect(stage.filterChangedOnly(rows, order, key, inputsOf())).toBe(order);
    expect(stage.filterChangedOnly(rows, order, key, inputsOf({ changedOnly: true, diff: null }))).toBe(order);
    expect(stage.filterChangedOnly(rows, order, key, null)).toBe(order);
  });

  it('同じ入力なら前の結果の参照を返す', () => {
    const stage = createDiffStage<Row>();
    const order = createSourceOrder(rows.length);
    const first = stage.filterChangedOnly(rows, order, key, inputsOf({ changedOnly: true }));
    expect(stage.filterChangedOnly(rows, order, key, inputsOf({ changedOnly: true }))).toBe(first);
  });
});

describe('resolveRemoved', () => {
  it('並べ替えていない: baseline ですぐ前にあった行の次へ。行番号から外す位置も返す', () => {
    const stage = createDiffStage<Row>(createColumnFilterStage);
    const resolution = stage.resolveRemoved(rows, createSourceOrder(rows.length), key, inputsOf());
    expect(keysOf(resolution)).toEqual(['P1', 'P2', '-P3', 'P4', '-P5', 'P9']);
    expect([...(resolution?.removedViewIndexes ?? [])]).toEqual([2, 4]);
    // 削除の行は getRow が無く、baseline の行を返す。
    expect(resolution?.rowModel.getRow(2)).toBeUndefined();
    expect(resolution?.rowModel.getRemovedRow?.(2)).toBe(baseline[2]);
  });

  it('showRemoved でない・削除の行が無い・比べている途中は null', () => {
    const stage = createDiffStage<Row>(createColumnFilterStage);
    const order = createSourceOrder(rows.length);
    expect(stage.resolveRemoved(rows, order, key, inputsOf({ showRemoved: false }))).toBeNull();
    expect(stage.resolveRemoved(rows, order, key, inputsOf({ diff: null }))).toBeNull();
    const same = computeRowDiff(baseline, baselineIndex, key, resolveTrackedColumns(columns));
    expect(stage.resolveRemoved(baseline, createSourceOrder(baseline.length), key, inputsOf({ diff: same }))).toBeNull();
  });

  it('列フィルター・全体の検索は削除の行にも baseline の値で効く', () => {
    const stage = createDiffStage<Row>(createColumnFilterStage);
    const order = createSourceOrder(rows.length);
    // 単価 25 以上(P5 の 20 は外れる)。
    const filtered = stage.resolveRemoved(
      rows,
      order,
      key,
      inputsOf({ columnFilters: { price: buildNumberColumnFilterValue('>=25')! } }),
    );
    expect(keysOf(filtered)?.filter((k) => k.startsWith('-'))).toEqual(['-P3']);
    // 全体の検索「ピン」は P5 だけ。
    const searched = stage.resolveRemoved(rows, order, key, inputsOf({ globalText: 'ピン' }));
    expect(keysOf(searched)?.filter((k) => k.startsWith('-'))).toEqual(['-P5']);
    // 削除の行が絞り込みで全部消えたら null。
    expect(stage.resolveRemoved(rows, order, key, inputsOf({ globalText: 'どれでもない' }))).toBeNull();
  });

  it('並べ替えているときは同じ比べ方で差し込む', () => {
    const stage = createDiffStage<Row>(createColumnFilterStage);
    // 単価の昇順に並べた order: P2(50) P9(60) P4(80) P1(110)
    const order = Int32Array.from([1, 3, 2, 0]);
    const resolution = stage.resolveRemoved(rows, order, key, inputsOf({ sort: [{ columnKey: 'price', direction: 'asc' }] }));
    expect(keysOf(resolution)).toEqual(['-P5', '-P3', 'P2', 'P9', 'P4', 'P1']);
  });

  it('同じ入力なら前の行モデルの参照を返す', () => {
    const stage = createDiffStage<Row>(createColumnFilterStage);
    const order = createSourceOrder(rows.length);
    const inputs = inputsOf();
    const first = stage.resolveRemoved(rows, order, key, inputs);
    expect(stage.resolveRemoved(rows, order, key, { ...inputs })).toBe(first);
  });
});

// 追加(1.13.0 の別視点のレビュー DB-3 / DB-5)
describe('resolveRemoved の古い結果と控え', () => {
  it('結果が今の rows より古い(比べ終える前)とき、今の rows にあるキーの削除の行は出さない(同じキーの行が 2 つ出ない)', () => {
    const stage = createDiffStage<Row>(createColumnFilterStage);
    // P3 を戻した rows に、P3 を削除とした古い結果を合わせる。
    const restored = [...rows.slice(0, 2), baseline[2]!, ...rows.slice(2)];
    const resolution = stage.resolveRemoved(restored, createSourceOrder(restored.length), key, inputsOf());
    expect(keysOf(resolution)).toEqual(['P1', 'P2', 'P3', 'P4', '-P5', 'P9']);
  });

  it('結果の baseline の索引に無い削除の行は置かず、並びを置いた数で切る(末尾が 0 番の行にならない)', () => {
    const stage = createDiffStage<Row>(createColumnFilterStage);
    // 新しい baseline の索引(P3 も P5 も無い)と、前の baseline と比べた結果を合わせる。
    const otherIndex = buildBaselineIndex([baseline[0]!, baseline[1]!, baseline[3]!], key);
    const resolution = stage.resolveRemoved(rows, createSourceOrder(rows.length), key, inputsOf({ baselineIndex: otherIndex }));
    expect(resolution?.rowModel.getRowCount()).toBe(rows.length);
    expect(keysOf(resolution)).toEqual(['P1', 'P2', 'P4', 'P9']);
  });

  it('並べ替えていない表でセルを直しただけなら、削除の行の置き場所を使い回し、行モデルだけ新しい rows にする', () => {
    const stage = createDiffStage<Row>(createColumnFilterStage);
    const order = createSourceOrder(rows.length);
    const columnFilters = {};
    const sort: [] = [];
    const first = stage.resolveRemoved(rows, order, key, inputsOf({ columnFilters, sort }));
    const edited = rows.slice();
    edited[1] = { ...rows[1]!, name: 'ナット2' };
    // 描いた後に比べ直す前(結果は前の rows のまま)と、比べ直した後の 2 回。
    const stale = stage.resolveRemoved(edited, createSourceOrder(edited.length), key, inputsOf({ columnFilters, sort }));
    expect(stale).not.toBe(first);
    expect(stale?.removedViewIndexes).toBe(first?.removedViewIndexes);
    expect(stale?.rowModel.getRow(1)).toBe(edited[1]);
    const editedDiff = computeRowDiff(edited, baselineIndex, key, resolveTrackedColumns(columns));
    // 削除の行の表は前の結果と同じ物を持つ(rowDiffer の patchResult と同じ)。
    const patched = { ...editedDiff, rowChanges: diff.rowChanges, removedKeys: diff.removedKeys };
    const fresh = stage.resolveRemoved(edited, order, key, inputsOf({ diff: patched, columnFilters, sort }));
    expect(fresh?.removedViewIndexes).toBe(first?.removedViewIndexes);
    expect(keysOf(fresh)).toEqual(['P1', 'P2', '-P3', 'P4', '-P5', 'P9']);
    // 行のキーが変わったら作り直す。
    const rekeyed = edited.slice();
    rekeyed[1] = { ...edited[1]!, code: 'P2b' };
    const rebuilt = stage.resolveRemoved(rekeyed, order, key, inputsOf({ diff: patched, columnFilters, sort }));
    expect(rebuilt?.removedViewIndexes).not.toBe(first?.removedViewIndexes);
  });
});