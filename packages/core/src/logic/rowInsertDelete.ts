// 追加(1.18.0 / 右クリックの標準の項目): 「上に / 下に行を挿入」「行を削除」の rows の作り方です(React 非依存)。
//   範囲は表示の行(ページの中の番号。行モデル rowModel の並び)の startRow..endRow で、数えるのはデータの行だけです(ラベル行・
//   グループ行・入力行・差分の表示の削除の行は数えない・消さない)。
//   - 挿入: 足す数は範囲のデータの行の数。位置は上 = 表で一番上のデータの行の rows の中の位置の前、下 = 表で一番下のデータの行の
//     位置の後(並べ替え・絞り込みの間も rows の中ではそこへ足し、表では並べ替えの位置に出る)。
//   - 削除: 範囲のデータの行の rows の中の位置(昇順)。
import type { RowModel } from '../model/gridTypes.unbound';

// 一度に足せる行の上限(誤って Ctrl+A の範囲で 100 万回 createRow を呼ばないため)。
export const MAX_INSERT_ROWS = 1000;

// その表示の行がデータの行なら rows の中の位置、そうでなければ undefined。
export const resolveDataRowSource = <T,>(rowModel: RowModel<T>, viewIndex: number): number | undefined => {
  if (
    rowModel.getLabelRow?.(viewIndex) !== undefined ||
    rowModel.getGroupRow?.(viewIndex) !== undefined ||
    rowModel.getRemovedRow?.(viewIndex) !== undefined ||
    (rowModel.newRow !== undefined && rowModel.newRow.index === viewIndex)
  ) {
    return undefined;
  }
  if (rowModel.getRow(viewIndex) == null) {
    return undefined;
  }
  return rowModel.getSourceIndex(viewIndex);
};

const hasNonDataRows = <T,>(rowModel: RowModel<T>): boolean =>
  rowModel.getLabelRow !== undefined ||
  rowModel.getGroupRow !== undefined ||
  rowModel.getRemovedRow !== undefined ||
  rowModel.newRow !== undefined;

const clampRange = <T,>(rowModel: RowModel<T>, startRow: number, endRow: number): [number, number] => {
  const last = rowModel.getRowCount() - 1;
  return [Math.max(0, Math.min(startRow, endRow)), Math.min(last, Math.max(startRow, endRow))];
};

// 範囲のデータの行の数(ラベル行などが無ければ範囲の行の数そのもの)。
export const countDataRowsInRange = <T,>(rowModel: RowModel<T>, startRow: number, endRow: number): number => {
  const [from, to] = clampRange(rowModel, startRow, endRow);
  if (to < from) {
    return 0;
  }
  if (!hasNonDataRows(rowModel)) {
    return to - from + 1;
  }
  let count = 0;
  for (let view = from; view <= to; view += 1) {
    if (resolveDataRowSource(rowModel, view) !== undefined) {
      count += 1;
    }
  }
  return count;
};

export type RowInsertPlan = {
  // rows の中の足す位置(この位置の前に足す)。
  position: number;
  // 足す行の数。
  count: number;
};

export const resolveRowInsertPlan = <T,>(
  rowModel: RowModel<T>,
  rowCount: number,
  startRow: number,
  endRow: number,
  direction: 'above' | 'below',
): RowInsertPlan | null => {
  const [from, to] = clampRange(rowModel, startRow, endRow);
  if (to < from) {
    return null;
  }
  const count = countDataRowsInRange(rowModel, from, to);
  if (count === 0) {
    return null;
  }
  if (direction === 'above') {
    for (let view = from; view <= to; view += 1) {
      const source = resolveDataRowSource(rowModel, view);
      if (source !== undefined) {
        return { position: Math.min(source, rowCount), count };
      }
    }
    return null;
  }
  for (let view = to; view >= from; view -= 1) {
    const source = resolveDataRowSource(rowModel, view);
    if (source !== undefined) {
      return { position: Math.min(source + 1, rowCount), count };
    }
  }
  return null;
};

export const insertRowsAt = <T,>(rows: readonly T[], position: number, newRows: readonly T[]): T[] => {
  const at = Math.max(0, Math.min(position, rows.length));
  return [...rows.slice(0, at), ...newRows, ...rows.slice(at)];
};

// 範囲のデータの行の rows の中の位置(昇順・重なりなし)。
export const resolveRowDeleteSources = <T,>(rowModel: RowModel<T>, startRow: number, endRow: number): number[] => {
  const [from, to] = clampRange(rowModel, startRow, endRow);
  const sources = new Set<number>();
  for (let view = from; view <= to; view += 1) {
    const source = resolveDataRowSource(rowModel, view);
    if (source !== undefined) {
      sources.add(source);
    }
  }
  return [...sources].sort((left, right) => left - right);
};

export const deleteRowsAt = <T,>(rows: readonly T[], sources: readonly number[]): T[] => {
  if (sources.length === 0) {
    return rows.slice();
  }
  const removed = new Set(sources);
  return rows.filter((_row, index) => !removed.has(index));
};