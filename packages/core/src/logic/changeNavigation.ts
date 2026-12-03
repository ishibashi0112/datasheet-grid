// 追加(1.13.0 / 差分の表示): 変更を順に回る(goToNextChange / goToPrevChange・下部バーの ▲ ▼)の純粋な関数です。
//   - 回る所は表示の順に、変更のセル(行の中は列の順)・追加の行・削除の行(行は 1 つ)。
//   - 次 / 前は、今いる所(アクティブセル、または直前に回った所)より後 / 前の最初の所。端まで行ったら最初 / 最後へ。
import type { GridColumn, GridRowKey, RowModel } from '../model/gridTypes.unbound';
import { isUnsavedCell, type UnsavedCells } from './changeTracking';

// col が -1 の所は行(追加の行・削除の行)。
export type ChangeTarget = { row: number; col: number; kind: 'cell' | 'added' | 'removed' };

export type ChangeTargetSource = {
  getUnsavedCells: (rowKey: GridRowKey) => UnsavedCells | undefined;
  isAddedRow: (rowKey: GridRowKey) => boolean;
};

export const collectChangeTargets = <T,>(
  rowModel: RowModel<T>,
  orderedColumns: readonly GridColumn<T>[],
  source: ChangeTargetSource,
): ChangeTarget[] => {
  const targets: ChangeTarget[] = [];
  const rowCount = rowModel.getRowCount();
  for (let row = 0; row < rowCount; row += 1) {
    if (rowModel.getRemovedRow?.(row) !== undefined) {
      targets.push({ row, col: -1, kind: 'removed' });
      continue;
    }
    const data = rowModel.getRow(row);
    if (data == null || rowModel.getLabelRow?.(row) !== undefined || rowModel.getGroupRow?.(row) !== undefined) {
      continue;
    }
    const key = rowModel.getRowKey(row);
    if (source.isAddedRow(key)) {
      targets.push({ row, col: -1, kind: 'added' });
      continue;
    }
    const saved = source.getUnsavedCells(key);
    if (saved === undefined) {
      continue;
    }
    orderedColumns.forEach((column, col) => {
      if (isUnsavedCell(data, column, saved)) {
        targets.push({ row, col, kind: 'cell' });
      }
    });
  }
  return targets;
};

const compare = (a: { row: number; col: number }, b: { row: number; col: number }): number => a.row - b.row || a.col - b.col;

// 次 / 前の所の位置(targets の添え字。所が無ければ -1)。from が null なら最初 / 最後。
export const resolveChangeTargetIndex = (
  targets: readonly ChangeTarget[],
  from: { row: number; col: number } | null,
  direction: 1 | -1,
): number => {
  if (targets.length === 0) {
    return -1;
  }
  if (from === null) {
    return direction === 1 ? 0 : targets.length - 1;
  }
  if (direction === 1) {
    const index = targets.findIndex((target) => compare(target, from) > 0);
    return index === -1 ? 0 : index;
  }
  for (let index = targets.length - 1; index >= 0; index -= 1) {
    if (compare(targets[index] as ChangeTarget, from) < 0) {
      return index;
    }
  }
  return targets.length - 1;
};