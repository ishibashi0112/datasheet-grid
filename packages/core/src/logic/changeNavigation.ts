// 追加(1.13.0 / 差分の表示): 変更を順に回る(goToNextChange / goToPrevChange・下部バーの ▲ ▼)の純粋な関数です。
//   - 回る所は表示の順に、変更のセル(行の中は列の順)・追加の行・削除の行(行は 1 つ)。
//   - 次 / 前は、今いる所(アクティブセル、または直前に回った所)より後 / 前の最初の所。端まで行ったら最初 / 最後へ。
import type { CellCoord, GridColumn, GridRowKey, RowModel } from '../model/gridTypes.unbound';
import { isUnsavedCell, type UnsavedCells } from './changeTracking';
import { findViewRowIndexByKey } from './detailRow';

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

// 追加(1.13.0 のレビュー DB-2): アクティブセルの行が削除の行になったとき(アクティブセルの行を消した・削除の行を見せ始めた)に
//   移す先のデータの行(下を先に、無ければ上。移さなくてよければ null)。削除の行はセルを持たず、セルの無い行に枠が
//   乗っていた。シェルが本体で使うので、差分の表示の部品(logic/rowDiff)ではなくここに置く。
export const resolveRowOffRemovedRow = <T,>(rowModel: RowModel<T>, row: number): number | null => {
  if (rowModel.getRemovedRow?.(row) === undefined) {
    return null;
  }
  const count = rowModel.getRowCount();
  const isDataRow = (index: number) => rowModel.getLabelRow?.(index) === undefined;
  for (let index = row + 1; index < count; index += 1) {
    if (isDataRow(index)) {
      return index;
    }
  }
  for (let index = row - 1; index >= 0; index -= 1) {
    if (isDataRow(index)) {
      return index;
    }
  }
  return null;
};

// 追加(1.13.0 のレビュー DB-7): 変更を回って削除の行に付けた印を、今のアクティブセルで消すか(印を付けたときのアクティブセルと
//   違えば消す)。シェルがアクティブセルの変わった描画で呼ぶ。
export const shouldClearChangeNavMark = (
  view: { changeNavRowKey?: GridRowKey | null; changeNavActiveCell?: CellCoord | null },
  activeCell: CellCoord | null,
): boolean => {
  if ((view.changeNavRowKey ?? null) === null) {
    return false;
  }
  const marked = view.changeNavActiveCell ?? null;
  return marked === null || activeCell === null
    ? marked !== activeCell
    : marked.row !== activeCell.row || marked.col !== activeCell.col;
};

// 追加(1.13.0 の実アプリでの点検 RD3-05 / RD5-07): 変更を回って削除の行に着いた後の ↑ ↓ の起点。印がまだ付いていれば(アクティブ
//   セルを動かしていなければ)その削除の行の表示の位置、無ければ null(今のアクティブセルから)。前は削除の行に着いた後の ↓ が
//   前のアクティブセル(画面の外のこともある)から動き、表が戻っていた。
export const resolveChangeNavOrigin = <T,>(
  view: { changeNavRowKey?: GridRowKey | null; changeNavActiveCell?: CellCoord | null },
  activeCell: CellCoord | null,
  rowModel: RowModel<T>,
): number | null => {
  const rowKey = view.changeNavRowKey ?? null;
  if (rowKey === null || shouldClearChangeNavMark(view, activeCell)) {
    return null;
  }
  const index = findViewRowIndexByKey(rowModel, rowKey, new Map());
  return index >= 0 && rowModel.getRemovedRow?.(index) !== undefined ? index : null;
};