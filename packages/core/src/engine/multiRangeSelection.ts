// 追加(1.19.0 / 複数の範囲 multiRangeSelection): 範囲を足した表のエンジンの部品です(React 非依存。機能の部品が持つ)。
//   - 足した範囲の見張り(MultiRangeSelectionController): 描くたびに update を受け、足した範囲が指す行・列が変わったら
//     (行の差し替えで範囲の端の行のキーが変わった・列の並びや隠し方が変わった)足した範囲を外します(最後の範囲は今の決まりのまま)。
//     並べ替え・絞り込み・ページ替えなどの状態の操作は reducer が外します(model/gridReducer)。グリッドの書き込み(Delete など)は
//     行のキーを変えないので外れません。
//   - つなぎ方・帯・下部バーの数は logic/multiRangeSelection(コピー・エクスポート・AI の道具・集計・描き方が読む)。
import { gridActions, type GridUiAction } from '../model/gridActions';
import type { GridRowKey, GridSelection, GridUiState, RowModel } from '../model/gridTypes.unbound';
import {
  findRangeBand,
  isAddRangeEvent,
  isInRuns,
  planRangeJoin,
  splitRangesIntoBands,
  summarizeSelectionRanges,
  formatSelectionRangesLabel,
  toRangeRects,
  toRangesAggregateTarget,
  summarizeSelectionRangesForBar,
} from '../logic/multiRangeSelection';
import { fillRangesWithText } from '../logic/multiRangeWrites';

export type MultiRangeSelectionArgs<T> = {
  // 足した範囲(model の GridUiState.extraSelections)。
  extraSelections: readonly NonNullable<GridSelection>[] | undefined;
  rowModel: RowModel<T>;
  // 表の並びの列のキー(合成列を含む。範囲の列の index と同じ並び)。
  columnKeys: readonly string[];
  getUiState: () => GridUiState;
  dispatch: (action: GridUiAction) => void;
};

export type MultiRangeSelectionController<T> = {
  update: (args: MultiRangeSelectionArgs<T>) => void;
  dispose: () => void;
};

const NO_ROW: unique symbol = Symbol('no-row');

const rowKeyAt = <T,>(rowModel: RowModel<T>, row: number): GridRowKey | typeof NO_ROW =>
  row >= 0 && row < rowModel.getRowCount() && (rowModel.getRow(row) != null || rowModel.getLabelRow?.(row) !== undefined)
    ? rowModel.getRowKey(row)
    : NO_ROW;

const sameKeys = (a: readonly string[], b: readonly string[]): boolean =>
  a === b || (a.length === b.length && a.every((key, index) => key === b[index]));

// 範囲の端の行が前と同じ行か(行の範囲とセルの範囲だけ。列の範囲はすべての行)。
const rangeRowsKept = <T,>(range: NonNullable<GridSelection>, before: RowModel<T>, after: RowModel<T>): boolean => {
  if (range.type === 'col') {
    return true;
  }
  const rows = range.type === 'row' ? [range.startRow, range.endRow] : [range.range.start.row, range.range.end.row];
  return rows.every((row) => rowKeyAt(before, row) === rowKeyAt(after, row));
};

export const createMultiRangeSelectionController = <T,>(): MultiRangeSelectionController<T> => {
  let previous: { extras: readonly NonNullable<GridSelection>[]; rowModel: RowModel<T>; columnKeys: readonly string[] } | null =
    null;
  return {
    update: (args) => {
      const extras = args.extraSelections;
      const before = previous;
      previous = extras === undefined ? null : { extras, rowModel: args.rowModel, columnKeys: args.columnKeys };
      if (extras === undefined || before === null || before.extras !== extras) {
        return;
      }
      if (
        sameKeys(before.columnKeys, args.columnKeys) &&
        (before.rowModel === args.rowModel || extras.every((range) => rangeRowsKept(range, before.rowModel, args.rowModel)))
      ) {
        return;
      }
      previous = null;
      const state = args.getUiState();
      args.dispatch(gridActions.setSelectionRanges(state.selection === null ? [] : [state.selection], state.activeCell));
    },
    dispose: () => {
      previous = null;
    },
  };
};

// 機能の部品(core の GridCoreFeatures.multiRangeSelection。React 版・Solid 版の機能の部品もこれを持つ)。
export const multiRangeSelectionCore = {
  createMultiRangeSelectionController,
  isAddRangeEvent,
  toRangeRects,
  splitRangesIntoBands,
  findRangeBand,
  isInRuns,
  planRangeJoin,
  summarizeSelectionRanges,
  formatSelectionRangesLabel,
  fillRangesWithText,
  toRangesAggregateTarget,
  summarizeSelectionRangesForBar,
};

export type MultiRangeSelectionCore = typeof multiRangeSelectionCore;