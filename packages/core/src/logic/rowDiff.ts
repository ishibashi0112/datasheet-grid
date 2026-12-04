// 追加(1.13.0 / 差分の表示 trackChanges の baseline): 今の行と比べる相手の行(baseline)を行のキーで突き合わせる純粋な関数です。
//   - キーが今の rows にだけある行は「追加」、baseline にだけある行は「削除」、両方にある行は列ごとに値を比べて違うセルが「変更」
//     (比べ方は 1.8.0 の変更の追跡と同じ。Object.is・計算列は比べない・複数選択は中身で比べる = isSameCellValue)。
//   - 結果は変更の追跡の控えと同じ形(UnsavedRecords / RowChangeRecords)で、保存済みの値 = baseline の値になります。
//     1.8.0 の印・ツールチップ・getChanges() の original・revertChanges() がそのまま使えます。
//   - 削除の行の表示(showRemoved): 場所は baseline の並びですぐ前にあった今もある行の次(並べ替えていないとき)。並べ替えの
//     間は baseline の値で、ほかの行と同じ比べ方で差し込みます(mergeRemovedIntoOrder)。
import type { GridColumn, GridRowKey, GridSortState, RowModel } from '../model/gridTypes.unbound';
import type { RowOrder } from './filtering';
import type { RemovedRowRecord, RowChangeRecords, UnsavedRecords } from './changeTracking';
import { getCellValue } from '../utils/permissions';
import { isSameCellValue } from './multiSelect';
import { createRowSortComparator } from './sorting';

type RowKeyGetter<T> = (row: T, index: number) => GridRowKey;

// ── baseline の索引 ──────────────────────────────────────────────────────────────

export type BaselineIndex<T> = {
  baseline: readonly T[];
  // キー → baseline の中の位置(同じキーが 2 つあれば最初の行)。
  positions: Map<GridRowKey, number>;
  // 位置 → キー(同じキーの 2 つ目以降も入る)。
  keys: GridRowKey[];
};

export const buildBaselineIndex = <T,>(baseline: readonly T[], rowKeyGetter: RowKeyGetter<T>): BaselineIndex<T> => {
  const positions = new Map<GridRowKey, number>();
  const keys: GridRowKey[] = new Array(baseline.length);
  for (let index = 0; index < baseline.length; index += 1) {
    const key = rowKeyGetter(baseline[index] as T, index);
    keys[index] = key;
    if (!positions.has(key)) {
      positions.set(key, index);
    }
  }
  return { baseline, positions, keys };
};

// ── 1 つの行 ──────────────────────────────────────────────────────────────────────

// 今の行と baseline の行の違う列 → baseline の値(違いが無ければ null)。比べる列は計算列を除いた列(changeTracker と同じ)。
export const diffRowCells = <T,>(
  row: T,
  base: T,
  trackedColumns: ReadonlyMap<string, GridColumn<T>>,
): Map<string, unknown> | null => {
  if (row === base) {
    return null;
  }
  let saved: Map<string, unknown> | null = null;
  for (const [columnKey, column] of trackedColumns) {
    const baseValue = getCellValue(base, column);
    if (!isSameCellValue(column, row, getCellValue(row, column), baseValue)) {
      saved ??= new Map();
      saved.set(columnKey, baseValue);
    }
  }
  return saved;
};

// 行ごとの比べた結果の控え(今の行のオブジェクト → baseline の行・比べた列・違い)。行のオブジェクトが同じなら比べ直さない
//   (1 つのセルを直すと、行の配列は作り直されても行のオブジェクトは直した 1 行だけが変わる)。
export type RowDiffCache<T> = WeakMap<object, { base: T; columns: ReadonlyMap<string, GridColumn<T>>; saved: Map<string, unknown> | null }>;

export const diffRowCellsCached = <T,>(
  cache: RowDiffCache<T>,
  row: T,
  base: T,
  trackedColumns: ReadonlyMap<string, GridColumn<T>>,
): Map<string, unknown> | null => {
  if (typeof row !== 'object' || row === null) {
    return diffRowCells(row, base, trackedColumns);
  }
  const hit = cache.get(row);
  if (hit !== undefined && hit.base === base && hit.columns === trackedColumns) {
    return hit.saved;
  }
  const saved = diffRowCells(row, base, trackedColumns);
  cache.set(row, { base, columns: trackedColumns, saved });
  return saved;
};

// ── 表全体 ────────────────────────────────────────────────────────────────────────

export type RowDiffResult<T> = {
  // この結果を出した今の行と baseline。
  rows: readonly T[];
  baseline: readonly T[];
  // 追加(1.13.0 のレビュー DB-3): この結果を出した baseline の索引(削除の行の場所はこの索引で決める。baseline を差し替えた直後の
  //   古い結果に新しい索引を合わせると、削除の行が抜けて並びの末尾が 0 番の行になっていた)。
  baselineIndex: BaselineIndex<T>;
  // 変更のセル(行のキー → 違う列の baseline の値。index は今の rows の中の位置)。
  records: UnsavedRecords;
  // 追加の行(今の rows の中の位置)と削除の行(baseline の行・baseline の中の位置・すぐ前の baseline の行のキー)。
  rowChanges: RowChangeRecords<T>;
  // 削除の行のキー(baseline の並び)。
  removedKeys: GridRowKey[];
  cellCount: number;
};

// 今の行の 1 つを比べて結果へ足します(時間分割のランナーが 1 行ずつ呼ぶ)。seen は今の rows で見たキー。
export const accumulateRowDiff = <T,>(
  target: { records: UnsavedRecords; added: Map<GridRowKey, { index: number }>; seen: Set<GridRowKey>; cellCount: number },
  row: T,
  index: number,
  baselineIndex: BaselineIndex<T>,
  rowKeyGetter: RowKeyGetter<T>,
  trackedColumns: ReadonlyMap<string, GridColumn<T>>,
  cache: RowDiffCache<T>,
): void => {
  const key = rowKeyGetter(row, index);
  if (target.seen.has(key)) {
    // 同じキーの 2 つ目以降は比べない(キーの重複は利用側の誤り)。
    return;
  }
  target.seen.add(key);
  const at = baselineIndex.positions.get(key);
  if (at === undefined) {
    target.added.set(key, { index });
    return;
  }
  const saved = diffRowCellsCached(cache, row, baselineIndex.baseline[at] as T, trackedColumns);
  if (saved !== null) {
    target.records.set(key, { saved, index, present: true });
    target.cellCount += saved.size;
  }
};

// 削除の行(baseline にあって今の rows で見なかったキー)。afterKey は baseline の並びですぐ前の行のキー(元に戻すの場所。
//   その行も削除なら、元に戻すがさらに前へたどる = changeTracker の resolveRestoreAnchor)。
export const resolveRemovedRows = <T,>(
  baselineIndex: BaselineIndex<T>,
  seen: ReadonlySet<GridRowKey>,
): { removed: Map<GridRowKey, RemovedRowRecord<T>>; removedKeys: GridRowKey[] } => {
  const removed = new Map<GridRowKey, RemovedRowRecord<T>>();
  const removedKeys: GridRowKey[] = [];
  const { baseline, keys, positions } = baselineIndex;
  for (let index = 0; index < baseline.length; index += 1) {
    const key = keys[index] as GridRowKey;
    if (seen.has(key) || positions.get(key) !== index) {
      continue;
    }
    removed.set(key, { row: baseline[index] as T, index, afterKey: index > 0 ? (keys[index - 1] as GridRowKey) : null });
    removedKeys.push(key);
  }
  return { removed, removedKeys };
};

// 同期で表全体を比べます(テストと小さな表。ランナーは accumulateRowDiff を時間分割で呼ぶ)。
export const computeRowDiff = <T,>(
  rows: readonly T[],
  baselineIndex: BaselineIndex<T>,
  rowKeyGetter: RowKeyGetter<T>,
  trackedColumns: ReadonlyMap<string, GridColumn<T>>,
  cache: RowDiffCache<T> = new WeakMap(),
): RowDiffResult<T> => {
  const target = { records: new Map() as UnsavedRecords, added: new Map<GridRowKey, { index: number }>(), seen: new Set<GridRowKey>(), cellCount: 0 };
  for (let index = 0; index < rows.length; index += 1) {
    accumulateRowDiff(target, rows[index] as T, index, baselineIndex, rowKeyGetter, trackedColumns, cache);
  }
  const { removed, removedKeys } = resolveRemovedRows(baselineIndex, target.seen);
  return {
    rows,
    baseline: baselineIndex.baseline,
    baselineIndex,
    records: target.records,
    rowChanges: { added: target.added, removed },
    removedKeys,
    cellCount: target.cellCount,
  };
};

// ── 削除の行の表示(showRemoved) ────────────────────────────────────────────────

// 表示の並びの値: 0 以上はデータの行(rows の位置)、負は削除の行(-(removed の位置 + 1))。
export const removedOrderValue = (removedIndex: number): number => -(removedIndex + 1);
export const removedIndexOfOrderValue = (value: number): number => -value - 1;

export type RemovedDisplayRow<T> = { key: GridRowKey; row: T };

// 削除の行を表示の並びへ差し込みます。
//   - 並べ替えていない(comparator が null): baseline の並びですぐ前にあった、表示に出ている今の行の次(その行が表示に無ければ
//     さらに前へ。どれも無ければ先頭)。同じ行の後ろへ置く削除の行は baseline の並び。
//   - 並べ替えている: 削除の行を同じ比べ方で並べ(同じ値は baseline の並び)、データの行の並びへ差し込む(同じ値のデータの行の後ろ)。
//   removed は表示する削除の行(絞り込み済み。baseline の並び)、order はデータの行の表示の並び。
export const mergeRemovedIntoOrder = <T,>(input: {
  rows: readonly T[];
  order: RowOrder;
  removed: readonly RemovedDisplayRow<T>[];
  rowKeyGetter: RowKeyGetter<T>;
  baselineIndex: BaselineIndex<T>;
  comparator: ((a: T, b: T) => number) | null;
}): Int32Array => {
  const { rows, order, removed, rowKeyGetter, baselineIndex, comparator } = input;
  const out = new Int32Array(order.length + removed.length);
  if (removed.length === 0) {
    out.set(order);
    return out;
  }
  if (comparator !== null) {
    const sortedRemoved = removed
      .map((item, position) => ({ item, position }))
      .sort((a, b) => comparator(a.item.row, b.item.row) || a.position - b.position);
    let o = 0;
    let at = 0;
    for (const { item, position } of sortedRemoved) {
      // item 以下(同じ値を含む)のデータの行を先に出します(二分探索)。
      let lo = at;
      let hi = order.length;
      while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (comparator(rows[order[mid] as number] as T, item.row) <= 0) {
          lo = mid + 1;
        } else {
          hi = mid;
        }
      }
      for (; at < lo; at += 1) {
        out[o++] = order[at] as number;
      }
      out[o++] = removedOrderValue(position);
    }
    for (; at < order.length; at += 1) {
      out[o++] = order[at] as number;
    }
    return out;
  }
  // 表示に出ているデータの行のキー → 表示の位置。
  const shown = new Map<GridRowKey, number>();
  for (let i = 0; i < order.length; i += 1) {
    const source = order[i] as number;
    shown.set(rowKeyGetter(rows[source] as T, source), i);
  }
  // 削除の行ごとの置き場所: baseline の並びですぐ前の、表示に出ている行(-1 = 先頭)。
  const removedPosition = new Map<GridRowKey, number>();
  removed.forEach((item, position) => removedPosition.set(item.key, position));
  const after = new Map<number, number[]>();
  let anchor = -1;
  const { baseline, keys, positions } = baselineIndex;
  for (let index = 0; index < baseline.length; index += 1) {
    const key = keys[index] as GridRowKey;
    if (positions.get(key) !== index) {
      continue;
    }
    const shownAt = shown.get(key);
    if (shownAt !== undefined) {
      anchor = shownAt;
      continue;
    }
    const position = removedPosition.get(key);
    if (position !== undefined) {
      const list = after.get(anchor);
      if (list) {
        list.push(position);
      } else {
        after.set(anchor, [position]);
      }
    }
  }
  let o = 0;
  const emit = (anchorAt: number) => {
    for (const position of after.get(anchorAt) ?? []) {
      out[o++] = removedOrderValue(position);
    }
  };
  emit(-1);
  for (let i = 0; i < order.length; i += 1) {
    out[o++] = order[i] as number;
    emit(i);
  }
  // 変更(1.13.0 のレビュー DB-3): baseline の索引に無い / 表示に出ている削除の行は置かないので、置いた数で切ります(切らないと
  //   末尾が 0 = rows の先頭の行になっていた)。
  return o === out.length ? out : out.subarray(0, o);
};

// 削除の行を並べ替えに差し込むときの比較子(sortOrder と同じ比べ方)。
export const resolveRemovedRowsComparator = <T,>(
  columns: readonly GridColumn<T>[],
  sort: GridSortState,
): ((a: T, b: T) => number) | null => createRowSortComparator(columns, sort);

// 削除の行のビューの行の位置(行番号から外す。ラベル行の labelViewIndexes と同じ形 = 昇順)。
export const collectRemovedViewIndexes = (displayOrder: ArrayLike<number>): Int32Array => {
  const list: number[] = [];
  for (let i = 0; i < displayOrder.length; i += 1) {
    if ((displayOrder[i] as number) < 0) {
      list.push(i);
    }
  }
  return Int32Array.from(list);
};

// 削除の行を差し込んだ行モデル。削除の行は getRow / getSourceIndex が undefined(データの行として数えない)、getLabelRow が
//   記述子(ラベル行と同じく、アクティブセル・選択・貼り付け・フィル・行番号が読み飛ばす)、getRemovedRow が baseline の行です。
export const createRemovedRowModel = <T,>(
  displayOrder: Int32Array,
  rows: readonly T[],
  removed: readonly RemovedDisplayRow<T>[],
  rowKeyGetter: RowKeyGetter<T>,
): RowModel<T> => {
  const removedAt = (viewIndex: number): RemovedDisplayRow<T> | undefined => {
    const value = displayOrder[viewIndex];
    return value !== undefined && value < 0 ? removed[removedIndexOfOrderValue(value)] : undefined;
  };
  return {
    getRowCount: () => displayOrder.length,
    getRow: (viewIndex) => {
      const value = displayOrder[viewIndex];
      return (value !== undefined && value >= 0 ? rows[value] : undefined) as T;
    },
    getSourceIndex: (viewIndex) => {
      const value = displayOrder[viewIndex];
      return (value !== undefined && value >= 0 ? value : undefined) as number;
    },
    getRowKey: (viewIndex) => {
      const value = displayOrder[viewIndex] as number;
      if (value < 0) {
        return (removed[removedIndexOfOrderValue(value)] as RemovedDisplayRow<T>).key;
      }
      return rowKeyGetter(rows[value] as T, value);
    },
    getLabelRow: (viewIndex) => {
      const item = removedAt(viewIndex);
      return item === undefined
        ? undefined
        : { kind: 'label', row: item.row, sourceIndex: -1, label: '', sectionRowCount: undefined };
    },
    getRemovedRow: (viewIndex) => removedAt(viewIndex)?.row,
  };
};