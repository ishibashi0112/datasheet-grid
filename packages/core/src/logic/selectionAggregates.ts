// 追加(選択範囲の集計): 2 セル以上を選んだときに下部バーへ出す「平均 / データの個数 / 合計」の純ロジックです。
//   - 対象レンジは Delete クリアと同じ解決(resolveClearTarget: cell / row / col 選択をビューへクランプ)。
//   - 数えるのはデータ行 × データ列のセルだけです。グループ行 / ラベル行(getRow が undefined)と合成列
//     (行ドラッグ / 展開トグル / 自動グループ列)は飛ばします。SSRM の未読み込み行(getRow が undefined で
//     グループ行でもラベル行でもない)は飛ばして partial を立てます。
//   - 数値の判定はグループ集計と同じ toAggregatableNumber(audit L-10)。空(null / undefined / '')は
//     「データの個数」にも数えません。
//   - 行単位で加算できる形(アキュムレータ)にして、大きな選択は controllers/selectionAggregatesRunner が
//     時間分割で回します。
import type { GridColumn, GridSelection, GridSelectionAggregates, RowModel } from '../model/gridTypes.unbound';
import { resolveClearTarget } from './clearCells';
import { toAggregatableNumber } from './aggregation';
import { isSyntheticColumnKey } from './detailRow';
import { getCellValue } from '../utils/permissions';

export type SelectionAggregateTarget<T> = {
  startRow: number;
  endRow: number;
  // 範囲内のデータ列(合成列を除く)。
  columns: GridColumn<T>[];
  // 追加(1.19.0 / 複数の範囲): 範囲を足したときの重ならない帯(行の区間ごとのデータ列。offset = それより前の帯の行の数)。
  //   あれば startRow / endRow / columns の代わりに帯を順に数えます(重なったセルは 1 回)。
  parts?: readonly SelectionAggregatePart<T>[] | undefined;
};

export type SelectionAggregatePart<T> = { startRow: number; endRow: number; columns: GridColumn<T>[]; offset: number };

// 選択から集計対象を求めます。選択のデータ列のセルが 2 つ未満(データ列が無いときを含む)は null(集計しない)。
export const resolveSelectionAggregateTarget = <T,>(
  selection: GridSelection,
  viewRowCount: number,
  orderedColumns: GridColumn<T>[],
): SelectionAggregateTarget<T> | null => {
  const range = resolveClearTarget(selection, null, viewRowCount, orderedColumns.length);
  if (!range) {
    return null;
  }
  const columns = orderedColumns
    .slice(range.startCol, range.endCol + 1)
    .filter((column) => !isSyntheticColumnKey(column.key));
  // 変更(英語対応の確かめ直し): 2 セル以上かどうかはデータ列のセルで数えます(下部バーのセルの数と同じ)。これまでは合成列も
  //   数えていて、行ドラッグのハンドル列からデータ列 1 つまで広げると「1 セル」なのに集計が出ていました。
  if ((range.endRow - range.startRow + 1) * columns.length < 2) {
    return null;
  }
  return { startRow: range.startRow, endRow: range.endRow, columns };
};

// 2 つの集計対象が同じ範囲・同じ列か。集計が列から読むのは key と getValue と selectionAggregate だけなので、
//   それ以外の列定義の違い(幅 / title など)は同じとみなします。
const isSameAggregateColumns = <T,>(a: GridColumn<T>[], b: GridColumn<T>[]): boolean =>
  a.length === b.length &&
  a.every((column, index) => {
    const other = b[index];
    return (
      other !== undefined &&
      column.key === other.key &&
      column.getValue === other.getValue &&
      column.selectionAggregate === other.selectionAggregate
    );
  });

export const isSameSelectionAggregateTarget = <T,>(
  a: SelectionAggregateTarget<T>,
  b: SelectionAggregateTarget<T>,
): boolean =>
  a.startRow === b.startRow &&
  a.endRow === b.endRow &&
  isSameAggregateColumns(a.columns, b.columns) &&
  // 変更(1.19.0 / 複数の範囲): 帯も同じか。
  (a.parts === b.parts ||
    (a.parts !== undefined &&
      b.parts !== undefined &&
      a.parts.length === b.parts.length &&
      a.parts.every((part, index) => {
        const other = b.parts![index]!;
        return part.startRow === other.startRow && part.endRow === other.endRow && isSameAggregateColumns(part.columns, other.columns);
      })));

// 追加(見直し): 同じ範囲・同じ列なら前回の対象(参照)を返す関数を作ります。columns を毎回新しい配列で渡す
//   (インライン指定)と対象の参照が毎レンダー変わり、大きな選択の時間分割の計算が最初からやり直しになって
//   「集計中」に戻っていたため。null(集計しない)を受けたら前回の対象も忘れます。
export const createSelectionAggregateTargetStabilizer = <T,>() => {
  let last: SelectionAggregateTarget<T> | null = null;
  return (next: SelectionAggregateTarget<T> | null): SelectionAggregateTarget<T> | null => {
    if (next !== null && last !== null && isSameSelectionAggregateTarget(last, next)) {
      return last;
    }
    last = next;
    return next;
  };
};

// 走査するセル数の見積もり(同期で計算するか時間分割にするかの判定用)。
export const estimateSelectionAggregateCells = <T,>(target: SelectionAggregateTarget<T>): number =>
  target.parts === undefined
    ? (target.endRow - target.startRow + 1) * target.columns.length
    : target.parts.reduce((sum, part) => sum + (part.endRow - part.startRow + 1) * part.columns.length, 0);

// 追加(1.19.0 / 複数の範囲): 数える行の数(帯があれば帯の行の和)。
export const countSelectionAggregateRows = <T,>(target: SelectionAggregateTarget<T>): number => {
  const parts = target.parts;
  if (parts === undefined) {
    return target.endRow - target.startRow + 1;
  }
  const last = parts[parts.length - 1];
  return last === undefined ? 0 : last.offset + last.endRow - last.startRow + 1;
};

// 追加(1.19.0 / 複数の範囲): offset 番目(0 から)の行を加算します(帯があれば帯を二分探索)。
export const accumulateSelectionAggregateAt = <T,>(
  accumulator: SelectionAggregateAccumulator,
  rowModel: RowModel<T>,
  target: SelectionAggregateTarget<T>,
  offset: number,
): void => {
  const parts = target.parts;
  if (parts === undefined) {
    accumulateSelectionAggregateRow(accumulator, rowModel, target.startRow + offset, target.columns);
    return;
  }
  let lo = 0;
  let hi = parts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (parts[mid]!.offset <= offset) {
      lo = mid;
    } else {
      hi = mid - 1;
    }
  }
  const part = parts[lo]!;
  accumulateSelectionAggregateRow(accumulator, rowModel, part.startRow + offset - part.offset, part.columns);
};

export type SelectionAggregateAccumulator = {
  cellCount: number;
  count: number;
  numericCount: number;
  sum: number;
  min: number;
  max: number;
  partial: boolean;
};

export const createSelectionAggregateAccumulator = (): SelectionAggregateAccumulator => ({
  cellCount: 0,
  count: 0,
  numericCount: 0,
  sum: 0,
  min: Infinity,
  max: -Infinity,
  partial: false,
});

// ビュー行 1 行ぶんを加算します(割り当てなしの in-place 更新)。
export const accumulateSelectionAggregateRow = <T,>(
  accumulator: SelectionAggregateAccumulator,
  rowModel: RowModel<T>,
  viewIndex: number,
  columns: GridColumn<T>[],
): void => {
  const row = rowModel.getRow(viewIndex) as T | undefined;
  if (row === undefined) {
    // 変更(1.10.0 の実アプリの点検 E1-06): 入力行(newRow)も未読み込みの行ではありません(列を丸ごと選ぶと範囲に入る)。
    if (!rowModel.getGroupRow?.(viewIndex) && !rowModel.getLabelRow?.(viewIndex) && rowModel.newRow?.index !== viewIndex) {
      accumulator.partial = true;
    }
    return;
  }
  // 追加(1.9.0 / ツリーデータ): 子を持つ行の集計のある列(集計値)は数えません(子と二重に数えない)。
  const treeAggregates = rowModel.getTreeRow?.(viewIndex)?.aggregates;
  for (const column of columns) {
    accumulator.cellCount += 1;
    if (treeAggregates !== undefined && column.key in treeAggregates) {
      continue;
    }
    const value = getCellValue(row, column);
    // 変更(1.11.0 / 複数選択): 何も選んでいない複数選択のセル([])も空として数えません。
    if (value === null || value === undefined || value === '' || (Array.isArray(value) && value.length === 0)) {
      continue;
    }
    accumulator.count += 1;
    // 追加(1.2.0 / E-09): selectionAggregate: false の列(JAN など数字の文字列でも数ではない列)は個数だけ数えます。
    if (column.selectionAggregate === false) {
      continue;
    }
    const numeric = toAggregatableNumber(value);
    if (numeric === undefined) {
      continue;
    }
    accumulator.numericCount += 1;
    accumulator.sum += numeric;
    if (numeric < accumulator.min) {
      accumulator.min = numeric;
    }
    if (numeric > accumulator.max) {
      accumulator.max = numeric;
    }
  }
};

export const finalizeSelectionAggregates = (
  accumulator: SelectionAggregateAccumulator,
): GridSelectionAggregates => {
  const hasNumber = accumulator.numericCount > 0;
  return {
    status: 'ready',
    progress: 1,
    cellCount: accumulator.cellCount,
    count: accumulator.count,
    numericCount: accumulator.numericCount,
    sum: hasNumber ? accumulator.sum : undefined,
    average: hasNumber ? accumulator.sum / accumulator.numericCount : undefined,
    min: hasNumber ? accumulator.min : undefined,
    max: hasNumber ? accumulator.max : undefined,
    partial: accumulator.partial,
  };
};

// 計算中の値(未確定)。
export const createComputingSelectionAggregates = (progress: number): GridSelectionAggregates => ({
  status: 'computing',
  progress,
  cellCount: 0,
  count: 0,
  numericCount: 0,
  sum: undefined,
  average: undefined,
  min: undefined,
  max: undefined,
  partial: false,
});

// 同期で一括計算します(小さな選択用)。
export const computeSelectionAggregates = <T,>(
  rowModel: RowModel<T>,
  target: SelectionAggregateTarget<T>,
): GridSelectionAggregates => {
  const accumulator = createSelectionAggregateAccumulator();
  const rowCount = countSelectionAggregateRows(target);
  for (let offset = 0; offset < rowCount; offset += 1) {
    accumulateSelectionAggregateAt(accumulator, rowModel, target, offset);
  }
  return finalizeSelectionAggregates(accumulator);
};

// 下部バー用の数値表示です(浮動小数の誤差を丸め、小数は 4 桁まで。桁区切りあり)。
// 変更(1.0 前の最終チェック FC-16 / FC-19): 誤差の丸めを有効数字 15 桁にします(整数はそのまま)。旧実装の
//   Math.round(v * 1e6) / 1e6 は約 90 億を超えると v * 1e6 が整数で正確に表せず、586260659877 が
//   「586,260,659,876.9999」と出ていた。表示の桁(小数 4 桁)で 0 になる値は 0 にします(「-0」を出さない)。
const FRACTION_DIGITS = 4;
const ZERO_THRESHOLD = 0.5 / 10 ** FRACTION_DIGITS;
export const formatSelectionAggregateNumber = (value: number): string => {
  const cleaned = Number.isInteger(value) ? value : Number(value.toPrecision(15));
  const shown = Math.abs(cleaned) < ZERO_THRESHOLD ? 0 : cleaned;
  return shown.toLocaleString(undefined, { maximumFractionDigits: FRACTION_DIGITS });
};