// 追加(非依存化 ③-5): undo / redo 履歴のコントローラです(React 非依存。旧 hooks/useGridHistoryController の
//   本体を移設)。
//   - 履歴スタック本体は logic/history.ts(純関数)。本コントローラは「いつ積むか / 自己発行した rows の
//     識別 / UI スナップショットの復元 / 状態変化の通知抑止」を担います。
//   - update(args) はレンダー後に毎回呼ばれる前提です(hooks/useController)。最新の args を保持し、
//     rows の参照変化(自己発行でない = 外部からの差し替え)を検出したら履歴をリセットして通知します。
//     undo / redo / handleRowsChange は最新 args のスナップショット(rows / selection / activeCell)を使います。
//   - onUndoRedoStateChange は canUndo / canRedo のどちらかが変わったときだけ呼びます(初期状態
//     false / false は通知しない = 従来の契約)。
import { gridActions, type GridUiAction } from '../model/gridActions';
import type {
  CellCoord,
  GridRowKey,
  GridSelection,
  RowModel,
  UndoRedoState,
} from '../model/gridTypes.unbound';
import { findViewRowIndexByKey } from '../logic/detailRow';
import { revertRowsChange } from '../logic/historyRebase';
import {
  canRedoHistory,
  canUndoHistory,
  createHistoryStack,
  pushHistory,
  redoHistory,
  undoHistory,
  type HistoryStack,
} from '../logic/history';

export type GridHistoryEntry<T> = {
  // 変更の前の rows(元に戻すとこれに戻る)。
  rows: T[];
  // 追加(1.1.0 / AP-14): 変更の後の rows。外からの更新(applyRows の undoable: false)を挟んだときは、元に戻すで
  //   「rows → after の変更だけ」を今の rows から取り消す(logic/historyRebase)。
  after: T[];
  selection: GridSelection;
  activeCell: CellCoord | null;
  // 追加(1.19.0 / 複数の範囲): 足した範囲(最後の範囲 = selection より前。無ければ undefined)。元に戻す / やり直しで範囲も戻します。
  extraSelections?: readonly NonNullable<GridSelection>[] | undefined;
  // 追加(1.9.0 の点検 T1-03 / T4-01): アクティブセルと選択の行のキー(rowLocator があるときだけ)。元に戻す / やり直しの後、
  //   記録した表示の位置ではなく行のキーで今の並びへ付け替えます(閉じた親の中の行を直して閉じてから戻すと、閉じた後に
  //   その位置へ来た別の行へアクティブセルが飛んでいた)。
  rowKeys?: HistoryRowKeys | undefined;
};

type HistoryRowKeys = {
  active: GridRowKey | undefined;
  start: GridRowKey | undefined;
  end: GridRowKey | undefined;
};

// 追加(1.9.0 の点検 T1-03 / T4-01): 今の並びの行のキーと位置(シェルが描いた行モデルから作る)。
export type HistoryRowLocator = {
  getRowKey: (viewIndex: number) => GridRowKey | undefined;
  // 行のキーの今の位置(ツリーデータで閉じた親の中ならその親。見えなければ -1)。
  viewIndexOf: (rowKey: GridRowKey) => number;
};

// ツリーデータの段のうち、閉じた親をたどるのに使う部分(engine/treeStage の TreeStageResolution)。
type HistoryTreeLookup = {
  structure: { keyToIndex: ReadonlyMap<GridRowKey, number>; parent: Int32Array };
  display: { viewIndexOf: Int32Array };
};

export const createHistoryRowLocator = <T,>(
  rowModel: RowModel<T>,
  tree?: HistoryTreeLookup | null | undefined,
): HistoryRowLocator => {
  const cache = new Map<GridRowKey, number>();
  return {
    // 範囲の外(絞り込みで行が減った直後の位置など)は undefined。
    getRowKey: (viewIndex) =>
      viewIndex >= 0 && viewIndex < rowModel.getRowCount() ? rowModel.getRowKey(viewIndex) : undefined,
    viewIndexOf: (rowKey) => {
      if (tree) {
        let index = tree.structure.keyToIndex.get(rowKey);
        while (index !== undefined && index >= 0) {
          const view = tree.display.viewIndexOf[index];
          if (view >= 0) {
            return view;
          }
          index = tree.structure.parent[index];
        }
        return -1;
      }
      return findViewRowIndexByKey(rowModel, rowKey, cache);
    },
  };
};

// 追加(1.15.0 / ページ送り): ページ送りのときの位置の引き方。locator は区切る前の行モデルで作ったもの(通し番号)。記録する位置は
//   ページの中の番号なので pageStart を足して行のキーを引き、戻すときはその行のページへ替えて(reveal)ページの中の番号を返します。
export const pageHistoryRowLocator = (
  locator: HistoryRowLocator,
  pageStart: number,
  reveal: (absRow: number) => number,
): HistoryRowLocator => ({
  getRowKey: (viewIndex) => (viewIndex < 0 ? undefined : locator.getRowKey(viewIndex + pageStart)),
  viewIndexOf: (rowKey) => {
    const absolute = locator.viewIndexOf(rowKey);
    return absolute < 0 ? -1 : reveal(absolute);
  },
});

// 追加(1.1.0 / AP-14): applyRows のオプション(公開の型は GridApplyRowsOptions)。
export type HistoryApplyRowsOptions = { undoable?: boolean | undefined };

export type HistoryControllerArgs<T> = {
  rows: T[];
  selection: GridSelection;
  activeCell: CellCoord | null;
  // 追加(1.19.0 / 複数の範囲): 足した範囲(GridUiState.extraSelections)。
  extraSelections?: readonly NonNullable<GridSelection>[] | undefined;
  onRowsChange?: (nextRows: T[]) => void;
  dispatch: (action: GridUiAction) => void;
  enabled: boolean;
  limit: number;
  onUndoRedoStateChange?: (state: UndoRedoState) => void;
  onAfterRestore?: (activeCell: CellCoord | null) => void;
  // 追加(1.1.0 / AP-14): 外からの更新を挟んだ元に戻すで行を対応づけるキー(未指定なら位置)。
  rowKeyGetter?: ((row: T, index: number) => unknown) | undefined;
  // 追加(1.8.0 / 変更の追跡): グリッドが出す変更(編集・貼り付け・フィル・元に戻す / やり直す・applyRows)の前後の rows。
  //   onRowsChange の直前に呼びます。外からの更新(applyRows の undoable: false)では呼びません(controllers/changeTracker)。
  onGridRowsChange?: ((prevRows: T[], nextRows: T[]) => void) | undefined;
  // 追加(1.9.0 の点検 T1-03 / T4-01): 今の並びの行のキーと位置(無ければ記録した表示の位置のまま戻す = これまでどおり)。
  rowLocator?: HistoryRowLocator | undefined;
  // 追加(1.9.0 の点検 T6-02): 元に戻したアクティブセルは行のキーで付け替える(上の rowLocator)ので、並びに付いていく仕組み
  //   (activeCellFollows: 'row' = controllers/activeRowFollowController の noteFollowMove)にそう教えます。教えないと、戻した
  //   描画で「アクティブセルと並びが同時に変わった」とみなし、前の並びでその位置にあった別の行へ付いていっていた(1.8.0 から)。
  noteFollowMove?: ((cell: CellCoord) => void) | undefined;
  // 追加(1.10.0 の別視点のレビュー RA-6): 元に戻す / やり直すの前に呼びます(入力行の下書きを行にする = engine/newRowController
  //   の commitDraft。下書きは履歴に積まないので、先に行にして、元に戻すでその行から消す)。
  beforeRestore?: (() => void) | undefined;
};

export type HistoryController<T> = {
  update: (args: HistoryControllerArgs<T>) => void;
  // 行データ変更の履歴化ラッパ(有効時にスナップショットを積んでから onRowsChange へ委譲)。
  handleRowsChange: (nextRows: T[]) => void;
  // 追加(フィルハンドル 1A): 直前の handleRowsChange の結果を差し替えます(履歴は積まない = 元に戻す 1 回で
  //   変更前へ戻る)。埋めたあとのボタンで「連続データ / セルのコピー」を選び直すときに使います。
  amendRowsChange: (nextRows: T[]) => void;
  // 追加(1.1.0 / AP-14): 命令的 API の applyRows の本体。関数の形は最後に渡した rows(まだ描かれていなければそれ)を受け取る。
  //   undoable: false は履歴を消さず積みもしない(元に戻すは編集だけを今の rows から取り消す)。
  applyRows: (next: T[] | ((prev: T[]) => T[]), options?: HistoryApplyRowsOptions) => void;
  undo: () => void;
  redo: () => void;
  canUndo: () => boolean;
  canRedo: () => boolean;
  clearHistory: () => void;
};

export const createHistoryController = <T,>(): HistoryController<T> => {
  let args: HistoryControllerArgs<T> | null = null;
  let stack: HistoryStack<GridHistoryEntry<T>> = createHistoryStack();
  // handleRowsChange / undo / redo で自分が発行した rows(親から同じ参照が戻ってきてもリセットしない)。
  let selfEmittedRows: T[] | null = null;
  let lastRows: T[] | null = null;
  let lastNotified: UndoRedoState = { canUndo: false, canRedo: false };
  // 追加(1.1.0 / AP-14): 最後に onRowsChange へ渡した rows(次の描画で update が来るまで)。applyRows の関数の形の prev。
  let pendingRows: T[] | null = null;
  // 追加(1.1.0 / AP-14): 履歴を消さずに外からの更新(undoable: false)を入れたか。入れていない間の元に戻す / やり直しは
  //   これまでどおり履歴の rows をそのまま戻す(1.0 と同じ)。
  let rebaseNeeded = false;
  // 追加(1.9.0 の点検 T1-03 / T4-01): 元に戻した rows が描かれたら、アクティブセルと選択を行のキーで付け替える。
  let pendingFollow: { rows: T[]; entry: GridHistoryEntry<T> } | null = null;

  const isActive = () =>
    args !== null && args.enabled && args.onRowsChange != null;

  const canUndo = () => isActive() && canUndoHistory(stack);
  const canRedo = () => isActive() && canRedoHistory(stack);

  const notifyUndoRedoState = () => {
    const next: UndoRedoState = { canUndo: canUndo(), canRedo: canRedo() };
    if (
      next.canUndo === lastNotified.canUndo &&
      next.canRedo === lastNotified.canRedo
    ) {
      return;
    }
    lastNotified = next;
    args?.onUndoRedoStateChange?.(next);
  };

  const update = (next: HistoryControllerArgs<T>) => {
    const rowsChanged = lastRows !== null && next.rows !== lastRows;
    args = next;
    // 変更(1.1.0 / AP-14 の見直し): 最後に渡した行(pendingRows)は、親が新しい rows を描いたときだけ消します。rows の
    //   変わらない描き直し(スクロールなどでグリッドだけが先に描かれる)で消すと、続く関数の形の prev / 元に戻すが古い rows を
    //   見て、渡したばかりの更新を上書きしていました。
    if (next.rows !== lastRows) {
      pendingRows = null;
    }
    if (lastRows === null) {
      // 初回: 現在の rows を基準にするだけ(履歴は空のまま)。
      lastRows = next.rows;
    } else if (next.rows !== lastRows) {
      lastRows = next.rows;
      if (selfEmittedRows === next.rows) {
        // 自己発行した rows が親から戻ってきた(履歴は維持)。
        selfEmittedRows = null;
      } else {
        // 外部からの差し替え → 履歴をリセット。
        selfEmittedRows = null;
        stack = createHistoryStack();
        rebaseNeeded = false;
      }
    }
    // enabled / onRowsChange / onUndoRedoStateChange の変化やリセットを反映(変化時のみ通知)。
    notifyUndoRedoState();
    // 追加(1.9.0 の点検 T1-03 / T4-01): 元に戻した rows が描かれたら行のキーで付け替えてから見える所へ。親が別の rows を
    //   渡したら(元に戻した rows を採らなかった)やめます。前の rows のままの描き直し(親が描く前)は待ちます。
    const follow = pendingFollow;
    if (follow !== null) {
      if (next.rows === follow.rows) {
        pendingFollow = null;
        next.onAfterRestore?.(followRestoredRows(follow.entry));
      } else if (rowsChanged) {
        pendingFollow = null;
      }
    }
  };

  // 今のアクティブセルと選択の行のキー(rowLocator が無ければ undefined)。
  const captureRowKeys = (
    selection: GridSelection,
    activeCell: CellCoord | null,
  ): HistoryRowKeys | undefined => {
    const locator = args?.rowLocator;
    if (!locator) {
      return undefined;
    }
    const keyAt = (row: number | undefined) => (row === undefined || row < 0 ? undefined : locator.getRowKey(row));
    const range =
      selection?.type === 'cell'
        ? [selection.range.start.row, selection.range.end.row]
        : selection?.type === 'row'
          ? [selection.startRow, selection.endRow]
          : [undefined, undefined];
    return { active: keyAt(activeCell?.row), start: keyAt(range[0]), end: keyAt(range[1]) };
  };

  // 元に戻した rows を描いた後: 記録した行のキーの今の位置へアクティブセルと選択を付け替えます(キーで見つからない行 = 絞り込みで
  //   外れた行などは記録した位置のまま)。位置が記録と同じでも入れ直します(同じ描画でほかの仕組みが動かしていても、ここが最後)。
  const followRestoredRows = (entry: GridHistoryEntry<T>): CellCoord | null => {
    const locator = args?.rowLocator;
    const keys = entry.rowKeys;
    if (!args || !locator || !keys) {
      return entry.activeCell;
    }
    const { dispatch } = args;
    const viewOf = (key: GridRowKey | undefined) => (key === undefined ? -1 : locator.viewIndexOf(key));
    let active = entry.activeCell;
    const activeRow = viewOf(keys.active);
    if (active && activeRow >= 0 && activeRow !== active.row) {
      active = { row: activeRow, col: active.col };
    }
    const selection = entry.selection;
    const start = viewOf(keys.start);
    const end = viewOf(keys.end);
    // 追加(1.19.0 / 複数の範囲): 足した範囲があり、最後の範囲が記録の位置のままなら入れ直さない(入れ直すと足した範囲が外れる)。
    //   動いていたら最後の範囲だけを付け替える(足した範囲は外れる = 並びが変わったときと同じ)。
    const unmoved =
      selection?.type === 'cell'
        ? start === selection.range.start.row && end === selection.range.end.row
        : selection?.type === 'row' && start === selection.startRow && end === selection.endRow;
    if (entry.extraSelections !== undefined && unmoved) {
      // 何もしない。
    } else if (selection?.type === 'cell' && start >= 0 && end >= 0) {
      dispatch(gridActions.startSelection({ row: start, col: selection.range.start.col }));
      dispatch(gridActions.updateSelection({ row: end, col: selection.range.end.col }));
      dispatch(gridActions.endSelection());
    } else if (selection?.type === 'row' && start >= 0 && end >= 0) {
      dispatch(gridActions.startRowSelection(start));
      dispatch(gridActions.updateRowSelection(end));
      dispatch(gridActions.endSelection());
    }
    if (active !== null) {
      args.noteFollowMove?.(active);
    }
    dispatch(gridActions.activateCell(active));
    return active;
  };

  const restoreUiSnapshot = (entry: GridHistoryEntry<T>) => {
    if (args === null) {
      return;
    }
    const { dispatch } = args;
    const entrySelection = entry.selection;
    if (entrySelection?.type === 'cell') {
      dispatch(gridActions.startSelection(entrySelection.range.start));
      dispatch(gridActions.updateSelection(entrySelection.range.end));
      dispatch(gridActions.endSelection());
    } else if (entrySelection?.type === 'row') {
      dispatch(gridActions.startRowSelection(entrySelection.startRow));
      dispatch(gridActions.updateRowSelection(entrySelection.endRow));
      dispatch(gridActions.endSelection());
    } else if (entrySelection?.type === 'col') {
      dispatch(gridActions.startColumnSelection(entrySelection.startCol));
      dispatch(gridActions.updateColumnSelection(entrySelection.endCol));
      dispatch(gridActions.endSelection());
    } else {
      dispatch(gridActions.clearSelection());
    }
    // 追加(1.19.0 / 複数の範囲): 足した範囲も戻します(最後の範囲は上で入れたもの)。
    if (entry.extraSelections !== undefined && entrySelection) {
      dispatch(gridActions.setSelectionRanges([...entry.extraSelections, entrySelection], entry.activeCell));
    }
    dispatch(gridActions.activateCell(entry.activeCell));
  };

  const pushAndEmit = (prevRows: T[], nextRows: T[]) => {
    if (args === null || !args.onRowsChange) {
      return;
    }
    if (args.enabled) {
      stack = pushHistory(
        stack,
        {
          rows: prevRows,
          after: nextRows,
          selection: args.selection,
          activeCell: args.activeCell,
          extraSelections: args.extraSelections?.length ? args.extraSelections : undefined,
          rowKeys: captureRowKeys(args.selection, args.activeCell),
        },
        args.limit,
      );
      selfEmittedRows = nextRows;
      notifyUndoRedoState();
    }
    pendingRows = nextRows;
    args.onGridRowsChange?.(prevRows, nextRows);
    args.onRowsChange(nextRows);
  };

  const handleRowsChange = (nextRows: T[]) => {
    if (args === null || !args.onRowsChange) {
      return;
    }
    pushAndEmit(args.rows, nextRows);
  };

  const amendRowsChange = (nextRows: T[]) => {
    if (args === null || !args.onRowsChange) {
      return;
    }
    if (args.enabled) {
      selfEmittedRows = nextRows;
      const top = stack.past[stack.past.length - 1];
      if (top) {
        stack = { ...stack, past: [...stack.past.slice(0, -1), { ...top, after: nextRows }] };
      }
    }
    const amendedRows = pendingRows ?? args.rows;
    pendingRows = nextRows;
    args.onGridRowsChange?.(amendedRows, nextRows);
    args.onRowsChange(nextRows);
  };

  const applyRows = (next: T[] | ((prev: T[]) => T[]), options?: HistoryApplyRowsOptions) => {
    if (args === null || !args.onRowsChange) {
      return;
    }
    const prevRows = pendingRows ?? args.rows;
    const nextRows = Array.isArray(next) ? next : next(prevRows);
    if (options?.undoable !== false) {
      // 修正(1.14.0): 関数の形で同じ配列を返したとき(何も変えなかった)は、履歴に空の変更を積まず、onRowsChange も呼びません
      //   (元に戻すを押しても何も起きない 1 回ができていた。命令的 API の setCellValues もこれで「書かなかった」を表す)。
      if (!Array.isArray(next) && nextRows === prevRows) {
        return;
      }
      pushAndEmit(prevRows, nextRows);
      return;
    }
    if (args.enabled) {
      selfEmittedRows = nextRows;
      rebaseNeeded = true;
    }
    pendingRows = nextRows;
    args.onRowsChange(nextRows);
  };

  // 戻す先の rows。外からの更新(undoable: false)を挟んでいれば、その変更だけを今の rows から取り消す。
  const resolveTarget = (entry: GridHistoryEntry<T> | undefined, current: T[]): T[] | null => {
    if (!entry) {
      return null;
    }
    if (!rebaseNeeded || entry.after === current) {
      return entry.rows;
    }
    const rowKeyGetter = args?.rowKeyGetter;
    // 変更(1.1.0 / AP-14 の見直し): 行キーが無い表(位置で対応づける)で行の数が変わっていると、位置がずれて値が別の行へ
    //   移るので、1.0 と同じく編集の前の rows をそのまま戻します(外からの更新も戻る。ドキュメントに記載)。
    if (!rowKeyGetter && (entry.rows.length !== entry.after.length || entry.after.length !== current.length)) {
      return entry.rows;
    }
    return revertRowsChange(entry.rows, entry.after, current, rowKeyGetter ?? ((_row: T, index: number) => index));
  };

  const applyRestore = (
    result: { stack: HistoryStack<GridHistoryEntry<T>>; snapshot: GridHistoryEntry<T> } | null,
  ) => {
    if (result === null || args === null || !args.onRowsChange) {
      return;
    }
    stack = result.stack;
    selfEmittedRows = result.snapshot.rows;
    const currentRows = pendingRows ?? args.rows;
    pendingRows = result.snapshot.rows;
    args.onGridRowsChange?.(currentRows, result.snapshot.rows);
    args.onRowsChange(result.snapshot.rows);
    if (result.snapshot.rowKeys && args.rowLocator && result.snapshot.activeCell !== null) {
      args.noteFollowMove?.(result.snapshot.activeCell);
    }
    restoreUiSnapshot(result.snapshot);
    if (result.snapshot.rowKeys && args.rowLocator) {
      // 描いた後に行のキーで付け替えてから見える所へ(update)。
      pendingFollow = { rows: result.snapshot.rows, entry: result.snapshot };
    } else {
      args.onAfterRestore?.(result.snapshot.activeCell);
    }
    notifyUndoRedoState();
  };

  // 今の状態(やり直し / 元に戻すの反対側へ積む)。after は戻した後の rows。
  //   変更(1.1.0 / AP-14 の見直し): 今の rows は最後に渡した行(描き直しの前でも、渡したばかりの外からの更新を含む)。
  const currentSnapshot = (current: T[], after: T[]): GridHistoryEntry<T> | null =>
    args === null
      ? null
      : {
          rows: current,
          after,
          selection: args.selection,
          activeCell: args.activeCell,
          extraSelections: args.extraSelections?.length ? args.extraSelections : undefined,
          rowKeys: captureRowKeys(args.selection, args.activeCell),
        };

  const restoreWith = (
    entry: GridHistoryEntry<T> | undefined,
    move: (
      stack: HistoryStack<GridHistoryEntry<T>>,
      current: GridHistoryEntry<T>,
    ) => { stack: HistoryStack<GridHistoryEntry<T>>; snapshot: GridHistoryEntry<T> } | null,
  ) => {
    if (!isActive() || args === null) {
      return;
    }
    // 変更(1.1.0 / AP-14 の見直し): 外からの更新の直後(親が描き直す前)の元に戻すで、その更新を消さないよう
    //   最後に渡した行から戻します。
    const current = pendingRows ?? args.rows;
    const target = resolveTarget(entry, current);
    const snapshot = target === null ? null : currentSnapshot(current, target);
    if (target === null || snapshot === null) {
      return;
    }
    const result = move(stack, snapshot);
    applyRestore(result === null ? null : { stack: result.stack, snapshot: { ...result.snapshot, rows: target } });
  };

  const undo = () => {
    if (isActive()) {
      args?.beforeRestore?.();
    }
    restoreWith(stack.past[stack.past.length - 1], undoHistory);
  };

  const redo = () => {
    if (isActive()) {
      args?.beforeRestore?.();
    }
    restoreWith(stack.future[stack.future.length - 1], redoHistory);
  };

  const clearHistory = () => {
    stack = createHistoryStack();
    rebaseNeeded = false;
    notifyUndoRedoState();
  };

  return { update, handleRowsChange, amendRowsChange, applyRows, undo, redo, canUndo, canRedo, clearHistory };
};