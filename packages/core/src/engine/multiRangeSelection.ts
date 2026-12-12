// 追加(1.19.0 / 複数の範囲 multiRangeSelection): 範囲を足した表のエンジンの部品です(React 非依存。機能の部品が持つ)。
//   - 足した範囲の見張り(MultiRangeSelectionController): 描くたびに update を受け、足した範囲が指す行・列が変わったら
//     (行の差し替えで範囲の端の行のキーが変わった・列の並びや隠し方が変わった)足した範囲を外します(最後の範囲は今の決まりのまま)。
//     並べ替え・絞り込み・ページ替えなどの状態の操作は reducer が外します(model/gridReducer)。グリッドの書き込み(Delete など)は
//     行のキーを変えないので外れません。
//   - つなぎ方・帯・下部バーの数は logic/multiRangeSelection(コピー・エクスポート・AI の道具・集計・描き方が読む)。
import { gridActions, type GridUiAction } from '../model/gridActions';
import type { CellCoord, GridRowKey, GridSelection, GridUiState, RowModel } from '../model/gridTypes.unbound';
import { showGridNotice } from '../controllers/gridNotice';
import { findBodyCellElement } from '../utils/bodyCellElement';
import type { FeatureLocaleText } from '../logic/localeText';
import type { DEFAULT_MULTI_RANGE_SELECTION_LOCALE_TEXT } from '../logic/localeTextFeatures';
import {
  createSelectionRangesLookup,
  findRangeBand,
  classifyRangeClick,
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
import { resolveSelectionsPaneRects } from '../logic/selectionOverlayGeometry';

export type MultiRangeSelectionArgs<T> = {
  // 範囲を足せる表か(multiRangeSelection の prop。false にしたら足した範囲を外す)。
  enabled: boolean;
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
      if (!args.enabled) {
        previous = null;
        if (extras !== undefined) {
          const state = args.getUiState();
          args.dispatch(gridActions.setSelectionRanges(state.selection === null ? [] : [state.selection], state.activeCell));
        }
        return;
      }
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

// 複数の範囲でコピー / 切り取り / 貼り付けができなかったときの案内(アクティブセルの下。描かれていなければ器の左上。
//   クリップボードと点線は変えない)。React 版・Solid 版のシェルが clipboardController の onMultiRangeUnavailable で呼びます。
export const showMultiRangeUnavailableNotice = <T,>(params: {
  root: HTMLElement | null;
  kind: 'copy' | 'cut' | 'paste';
  activeCell: CellCoord | null;
  rowModel: RowModel<T>;
  columns: readonly { key: string }[];
  texts: FeatureLocaleText<typeof DEFAULT_MULTI_RANGE_SELECTION_LOCALE_TEXT>;
}): void => {
  const { root, activeCell } = params;
  if (root === null) {
    return;
  }
  const rowKey = activeCell === null ? undefined : params.rowModel.getRowKey(activeCell.row);
  const column = activeCell === null ? undefined : params.columns[activeCell.col];
  const anchor = rowKey !== undefined && rowKey !== null && column ? findBodyCellElement(root, rowKey, column.key) : null;
  const text =
    params.kind === 'copy'
      ? params.texts.copyMultipleRangesUnavailable
      : params.kind === 'cut'
        ? params.texts.cutMultipleRangesUnavailable
        : params.texts.pasteMultipleRangesUnavailable;
  showGridNotice(root, anchor, text);
};

// 機能の部品の型(core の GridCoreFeatures.multiRangeSelection。React 版・Solid 版の機能の部品もこれを持つ)。
//   typeof で書いた型にするのは、推論のままだと d.ts に `import("..")`(core の入口のフォルダ)が出て、利用側の
//   moduleResolution: nodenext で読めなかったため(types:check)。
export type MultiRangeSelectionCore = {
  createMultiRangeSelectionController: typeof createMultiRangeSelectionController;
  classifyRangeClick: typeof classifyRangeClick;
  toRangeRects: typeof toRangeRects;
  splitRangesIntoBands: typeof splitRangesIntoBands;
  findRangeBand: typeof findRangeBand;
  isInRuns: typeof isInRuns;
  planRangeJoin: typeof planRangeJoin;
  summarizeSelectionRanges: typeof summarizeSelectionRanges;
  formatSelectionRangesLabel: typeof formatSelectionRangesLabel;
  fillRangesWithText: typeof fillRangesWithText;
  toRangesAggregateTarget: typeof toRangesAggregateTarget;
  summarizeSelectionRangesForBar: typeof summarizeSelectionRangesForBar;
  createSelectionRangesLookup: typeof createSelectionRangesLookup;
  resolveSelectionsPaneRects: typeof resolveSelectionsPaneRects;
  showMultiRangeUnavailableNotice: typeof showMultiRangeUnavailableNotice;
};

export const multiRangeSelectionCore: MultiRangeSelectionCore = {
  createMultiRangeSelectionController,
  classifyRangeClick,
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
  createSelectionRangesLookup,
  resolveSelectionsPaneRects,
  showMultiRangeUnavailableNotice,
};
