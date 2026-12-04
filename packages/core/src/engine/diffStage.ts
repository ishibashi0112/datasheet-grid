// 追加(1.13.0 / 差分の表示 trackChanges の baseline): 行パイプラインの差分の段です(機能の部品 diffView が作る。1.9.0 の
//   engine/treeStage と同じく、機能の無い構成には入らない)。
//   - changedOnly: 変更のある行(変更のセル・追加)だけを残す(データの行の並びを絞る = 件数も絞った数)。
//   - showRemoved: 削除の行(baseline にあって今は無い行)を表示の並びへ差し込み、削除の行を持つ行モデルを作る
//     (logic/rowDiff の mergeRemovedIntoOrder / createRemovedRowModel)。データの行の並び(order)は変えないので、件数と
//     集計は削除の行を数えない。削除の行は baseline の値で、ほかの行と同じ列フィルター・全体の検索・並べ替えを通す。
import type {
  ColumnFilterValue,
  GridColumn,
  GridGlobalFilterMatch,
  GridRowKey,
  GridSortState,
  RowModel,
} from '../model/gridTypes.unbound';
import { createSourceOrder, filterOrderByGlobalText, toGlobalFilterColumns, type RowOrder } from '../logic/filtering';
import {
  collectRemovedViewIndexes,
  createRemovedRowModel,
  mergeRemovedIntoOrder,
  resolveRemovedRowsComparator,
  type BaselineIndex,
  type RemovedDisplayRow,
  type RowDiffResult,
} from '../logic/rowDiff';
import type { ColumnFilterStage } from './columnFilterStage';

export type DiffStageInputs<T> = {
  diff: RowDiffResult<T> | null;
  baselineIndex: BaselineIndex<T> | null;
  changedOnly: boolean;
  showRemoved: boolean;
  // 削除の行を絞る / 並べる条件(データの行と同じ。手動フィルター / 手動ソートのときは空を渡す)。
  filterSortColumns: GridColumn<T>[];
  columnFilters: Record<string, ColumnFilterValue>;
  relativeDateKey: string;
  // 全体の検索の列(データの行と同じ。toGlobalFilterColumns はこの段が掛ける)・当て方・文字(効いていなければ '')。
  globalFilterColumns: GridColumn<T>[];
  globalFilterMatch: GridGlobalFilterMatch | undefined;
  globalText: string;
  sort: GridSortState;
};

export type DiffStageRemovedResolution<T> = {
  rowModel: RowModel<T>;
  // 削除の行のビューの行の位置(昇順。行番号から外す)。
  removedViewIndexes: Int32Array;
};

export type DiffStage<T> = {
  // 変更のある行だけに絞ったデータの行の並び(changedOnly でなければ order のまま)。
  filterChangedOnly: (
    rows: readonly T[],
    order: RowOrder,
    rowKeyGetter: (row: T, index: number) => GridRowKey,
    inputs: DiffStageInputs<T> | null,
  ) => RowOrder;
  // 削除の行を差し込んだ行モデル(showRemoved でない / 削除の行が無ければ null)。
  resolveRemoved: (
    rows: readonly T[],
    order: RowOrder,
    rowKeyGetter: (row: T, index: number) => GridRowKey,
    inputs: DiffStageInputs<T> | null,
  ) => DiffStageRemovedResolution<T> | null;
};

// 追加(1.13.0 のレビュー DB-3 / DB-5): 2 つの rows が、同じ長さで、違うオブジェクトの位置でも行のキーが同じか(セルを直した
//   ときの形。違う位置が多すぎれば false = 比べ直す)。
const SAME_KEYS_CHECK_LIMIT = 1000;
const hasSameKeysInPlace = <T,>(
  before: readonly T[],
  rows: readonly T[],
  rowKeyGetter: (row: T, index: number) => GridRowKey,
): boolean => {
  if (before === rows) {
    return true;
  }
  if (before.length !== rows.length) {
    return false;
  }
  let changed = 0;
  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index] as T;
    const previous = before[index] as T;
    if (row === previous) {
      continue;
    }
    changed += 1;
    if (changed > SAME_KEYS_CHECK_LIMIT || rowKeyGetter(row, index) !== rowKeyGetter(previous, index)) {
      return false;
    }
  }
  return true;
};

const isSameOrderContent = (a: RowOrder, b: RowOrder): boolean => {
  if (a === b) {
    return true;
  }
  if (a.length !== b.length) {
    return false;
  }
  for (let index = 0; index < a.length; index += 1) {
    if (a[index] !== b[index]) {
      return false;
    }
  }
  return true;
};

export const createDiffStage = <T,>(createColumnFilterStage?: () => ColumnFilterStage<T>): DiffStage<T> => {
  // 削除の行の列フィルター(データの行とは別の控え。同じ段を使うと控えが行き来する)。
  const filterRemovedColumns = createColumnFilterStage?.() ?? null;

  let changedOnlyCache: {
    order: RowOrder;
    rows: readonly T[];
    diff: RowDiffResult<T> | null;
    result: RowOrder;
  } | null = null;

  const filterChangedOnly: DiffStage<T>['filterChangedOnly'] = (rows, order, rowKeyGetter, inputs) => {
    if (inputs === null || !inputs.changedOnly) {
      changedOnlyCache = null;
      return order;
    }
    const { diff } = inputs;
    // 大きな表を初めて比べている途中(結果がまだ無い)は絞らない(空の表に見せない)。
    if (diff === null) {
      changedOnlyCache = null;
      return order;
    }
    const cached = changedOnlyCache;
    if (cached !== null && cached.order === order && cached.rows === rows && cached.diff === diff) {
      return cached.result;
    }
    const kept = new Int32Array(order.length);
    let count = 0;
    for (let i = 0; i < order.length; i += 1) {
      const source = order[i] as number;
      const key = rowKeyGetter(rows[source] as T, source);
      if (diff.records.has(key) || diff.rowChanges.added.has(key)) {
        kept[count++] = source;
      }
    }
    const result = kept.slice(0, count);
    changedOnlyCache = { order, rows, diff, result };
    return result;
  };

  // 削除の行(絞り込み済み)の控え。
  //   変更(1.13.0 のレビュー DB-5): 結果ではなく削除の行の表で控えます(セルを直したときの結果は削除の行の表をそのまま持つ)。
  let removedCache: {
    removedRecords: RowDiffResult<T>['rowChanges']['removed'];
    filterSortColumns: GridColumn<T>[];
    columnFilters: Record<string, ColumnFilterValue>;
    relativeDateKey: string;
    globalFilterColumns: GridColumn<T>[];
    globalFilterMatch: GridGlobalFilterMatch | undefined;
    globalText: string;
    removed: RemovedDisplayRow<T>[];
  } | null = null;

  const resolveRemovedRows = (inputs: DiffStageInputs<T>, diff: RowDiffResult<T>): RemovedDisplayRow<T>[] => {
    const cached = removedCache;
    if (
      cached !== null &&
      cached.removedRecords === diff.rowChanges.removed &&
      cached.filterSortColumns === inputs.filterSortColumns &&
      cached.columnFilters === inputs.columnFilters &&
      cached.relativeDateKey === inputs.relativeDateKey &&
      cached.globalFilterColumns === inputs.globalFilterColumns &&
      cached.globalFilterMatch === inputs.globalFilterMatch &&
      cached.globalText === inputs.globalText
    ) {
      return cached.removed;
    }
    const all: RemovedDisplayRow<T>[] = diff.removedKeys.map((key) => ({
      key,
      row: (diff.rowChanges.removed.get(key) as { row: T }).row,
    }));
    const rows = all.map((item) => item.row);
    let order: RowOrder = createSourceOrder(rows.length);
    if (inputs.globalText.trim() !== '') {
      order = filterOrderByGlobalText(
        rows,
        order,
        toGlobalFilterColumns(inputs.globalFilterColumns, inputs.globalFilterMatch),
        inputs.globalText,
      );
    }
    if (filterRemovedColumns !== null && Object.keys(inputs.columnFilters).length > 0) {
      order = filterRemovedColumns(rows, order, inputs.filterSortColumns, inputs.columnFilters, inputs.relativeDateKey);
    }
    const removed = order.length === all.length ? all : Array.from(order, (index) => all[index] as RemovedDisplayRow<T>);
    removedCache = {
      removedRecords: diff.rowChanges.removed,
      filterSortColumns: inputs.filterSortColumns,
      columnFilters: inputs.columnFilters,
      relativeDateKey: inputs.relativeDateKey,
      globalFilterColumns: inputs.globalFilterColumns,
      globalFilterMatch: inputs.globalFilterMatch,
      globalText: inputs.globalText,
      removed,
    };
    return removed;
  };

  // 追加(1.13.0 のレビュー DB-3): 比べた結果が今の rows より古いとき(比べ終える前・描いた後に比べる間)、今の rows にある
  //   キーの削除の行を外した控え(外さないと同じキーの行が 2 つ出ていた)。
  let currentRemovedCache: {
    removed: RemovedDisplayRow<T>[];
    rows: readonly T[];
    result: RemovedDisplayRow<T>[];
  } | null = null;

  const excludeRemovedPresentInRows = (
    removed: RemovedDisplayRow<T>[],
    diff: RowDiffResult<T>,
    rows: readonly T[],
    rowKeyGetter: (row: T, index: number) => GridRowKey,
  ): RemovedDisplayRow<T>[] => {
    // セルを直しただけ(行のキーが同じ位置に同じ)なら、結果の削除の行のまま。
    if (hasSameKeysInPlace(diff.rows, rows, rowKeyGetter)) {
      return removed;
    }
    const cached = currentRemovedCache;
    if (cached !== null && cached.removed === removed && cached.rows === rows) {
      return cached.result;
    }
    const present = new Set<GridRowKey>();
    for (let index = 0; index < rows.length; index += 1) {
      present.add(rowKeyGetter(rows[index] as T, index));
    }
    const kept = removed.filter((item) => !present.has(item.key));
    const result = kept.length === removed.length ? removed : kept;
    currentRemovedCache = { removed, rows, result };
    return result;
  };

  let modelCache: {
    rows: readonly T[];
    order: RowOrder;
    removed: RemovedDisplayRow<T>[];
    sort: GridSortState;
    filterSortColumns: GridColumn<T>[];
    baselineIndex: BaselineIndex<T>;
    displayOrder: Int32Array;
    comparatorActive: boolean;
    result: DiffStageRemovedResolution<T>;
  } | null = null;

  const resolveRemoved: DiffStage<T>['resolveRemoved'] = (rows, order, rowKeyGetter, inputs) => {
    if (inputs === null || !inputs.showRemoved || inputs.diff === null || inputs.baselineIndex === null) {
      removedCache = null;
      currentRemovedCache = null;
      modelCache = null;
      return null;
    }
    const removed = excludeRemovedPresentInRows(resolveRemovedRows(inputs, inputs.diff), inputs.diff, rows, rowKeyGetter);
    if (removed.length === 0) {
      modelCache = null;
      return null;
    }
    const cached = modelCache;
    if (
      cached !== null &&
      cached.removed === removed &&
      cached.sort === inputs.sort &&
      cached.filterSortColumns === inputs.filterSortColumns &&
      cached.baselineIndex === inputs.baselineIndex
    ) {
      if (cached.rows === rows && cached.order === order) {
        return cached.result;
      }
      // 変更(1.13.0 のレビュー DB-5): 並べ替えていない表でセルを直しただけ(表示の並びが同じ・行のキーが同じ位置に同じ)なら、
      //   削除の行の置き場所はそのままで行モデルだけを作り直します(20 万行の表で直すたびに並びを作り直して 40ms ほど止まっていた)。
      if (
        !cached.comparatorActive &&
        isSameOrderContent(cached.order, order) &&
        hasSameKeysInPlace(cached.rows, rows, rowKeyGetter)
      ) {
        const result: DiffStageRemovedResolution<T> = {
          rowModel: createRemovedRowModel(cached.displayOrder, rows, removed, rowKeyGetter),
          removedViewIndexes: cached.result.removedViewIndexes,
        };
        modelCache = { ...cached, rows, order, result };
        return result;
      }
    }
    const comparator = resolveRemovedRowsComparator(inputs.filterSortColumns, inputs.sort);
    const displayOrder = mergeRemovedIntoOrder({
      rows,
      order,
      removed,
      rowKeyGetter,
      baselineIndex: inputs.baselineIndex,
      comparator,
    });
    const result: DiffStageRemovedResolution<T> = {
      rowModel: createRemovedRowModel(displayOrder, rows, removed, rowKeyGetter),
      removedViewIndexes: collectRemovedViewIndexes(displayOrder),
    };
    modelCache = {
      rows,
      order,
      removed,
      sort: inputs.sort,
      filterSortColumns: inputs.filterSortColumns,
      baselineIndex: inputs.baselineIndex,
      displayOrder,
      comparatorActive: comparator !== null,
      result,
    };
    return result;
  };

  return { filterChangedOnly, resolveRemoved };
};