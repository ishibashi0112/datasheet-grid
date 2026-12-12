import type { GridUiAction } from './gridActions';
import type { CellCoord, GridRowKey, GridSelection, GridUiState } from './gridTypes.unbound';
// 追加(監査 RD-5 / M-03): columns 変化時の列幅 state 整合(参照変化だけではエントリを消さない)。
import { reconcileColumnWidths } from '../logic/columnWidthState';
import { setAllTreeRowsOpenState, setTreeRowsOpenState, treeOpenStateFromClosedKeys } from '../logic/treeData';
// 追加(行選択): 初期状態と同値判定(同値 set は no-op 化して無駄な再レンダーを避ける)。
import {
  createEmptyRowSelection,
  rowSelectionStateEquals,
} from '../logic/rowSelection';
// 追加(監査 B-11): 列フィルター値 / ソートの構造等価(同値の set を no-op にする)。
import { isSameColumnFilterValue, isSameSortState } from '../logic/gridState';

// 追加: 列幅のデフォルト下限です。
const DEFAULT_MIN_WIDTH = 60;

// 追加: 値を min/max に収めるユーティリティです。
const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);

// 追加(監査 B-05 補足): 表示行数が減ったとき、はみ出した activeCell / selection(と選択ドラッグの起点)を
//   範囲内へ詰めます。行は最終行へ寄せ、範囲は切り詰めます(はみ出していない部分の選択は保持)。
//   0 行になったら activeCell とセル / 行選択を解除します(列選択は行に依存しないため保持)。
//   はみ出しが無ければ同一参照を返します(store は通知しない)。
const clampUiStateToRowCount = (state: GridUiState, rowCount: number): GridUiState => {
  const { activeCell, selection, dragState } = state;
  if (rowCount <= 0) {
    const clearSelection = selection !== null && selection.type !== 'col';
    const clearDrag =
      dragState?.type === 'selection' && dragState.selectionKind !== 'col';
    if (activeCell === null && !clearSelection && !clearDrag) {
      return state;
    }
    return {
      ...state,
      activeCell: null,
      selection: clearSelection ? null : selection,
      dragState: clearDrag ? null : dragState,
    };
  }
  const maxRow = rowCount - 1;
  let next = state;
  if (activeCell !== null && activeCell.row > maxRow) {
    next = { ...next, activeCell: { row: maxRow, col: activeCell.col } };
  }
  if (selection?.type === 'cell') {
    const { start, end } = selection.range;
    if (start.row > maxRow || end.row > maxRow) {
      next = {
        ...next,
        selection: {
          type: 'cell',
          range: {
            start: { row: Math.min(start.row, maxRow), col: start.col },
            end: { row: Math.min(end.row, maxRow), col: end.col },
          },
        },
      };
    }
  } else if (selection?.type === 'row') {
    if (selection.startRow > maxRow || selection.endRow > maxRow) {
      next = {
        ...next,
        selection: {
          type: 'row',
          startRow: Math.min(selection.startRow, maxRow),
          endRow: Math.min(selection.endRow, maxRow),
        },
      };
    }
  }
  if (dragState?.type === 'selection') {
    if (dragState.selectionKind === 'cell' && dragState.anchor.row > maxRow) {
      next = {
        ...next,
        dragState: { ...dragState, anchor: { row: maxRow, col: dragState.anchor.col } },
      };
    } else if (dragState.selectionKind === 'row' && dragState.anchorRow > maxRow) {
      next = { ...next, dragState: { ...dragState, anchorRow: maxRow } };
    }
  }
  return next;
};

// 追加(1.2.0 / 2026-11-09 実アプリの総点検 B-04): 並びが変わったとき(activeCellFollows: 'row')、アクティブセルを追っている行の
//   新しい位置(row)へ動かします(列はそのまま)。選択は、
//   - アクティブセルの行だけのセル範囲 / 行選択は、同じ形のまま一緒に動かす、
//   - 何行かにまたがる範囲は外して、アクティブセルの 1 セルにする(並びが変わると範囲の中の行が入れ替わり、選んだつもりの
//     無い行が入るため。2026-11-15 のユーザー判断の案 A)、
//   - 列選択は行に依らないのでそのまま。
//   - 変更(1.2.0 の見直し QG-1): 全部の行にまたがる範囲(Ctrl+A など。rowCount を渡したとき)は、中の行の集まりが変わらない
//     ので、範囲はそのままにしてアクティブセルだけ動かす(株価ボードで Ctrl+A → Ctrl+C の間に更新が来ると 1 セルに縮んでいた)。
//   選択のドラッグ中は呼ばない(controllers/activeRowFollowController)。同じ位置なら同一参照を返します。
// 変更(1.2.0 の確かめ直し J): 行だけでなく列も動く先(編集中のセルの付いていき = edit/retarget)にも使えるようにしました。
//   選択は、アクティブセルの行だけの範囲なら一緒に動き(列が変わるときは 1 セル)、全部の行にまたがる範囲と列選択はそのまま、
//   ほかは 1 セル。
const followActiveCellInUiState = (state: GridUiState, target: CellCoord, rowCount: number | undefined): GridUiState => {
  const { activeCell, selection } = state;
  if (activeCell === null || (activeCell.row === target.row && activeCell.col === target.col)) {
    return state;
  }
  const from = activeCell.row;
  const row = target.row;
  const sameCol = activeCell.col === target.col;
  const nextActive = { row, col: target.col };
  const single: GridSelection = { type: 'cell', range: { start: nextActive, end: nextActive } };
  const coversAllRows = (a: number, b: number): boolean =>
    rowCount !== undefined && rowCount > 0 && Math.min(a, b) <= 0 && Math.max(a, b) >= rowCount - 1;
  let nextSelection: GridSelection = selection;
  if (selection?.type === 'cell') {
    const { start, end } = selection.range;
    nextSelection =
      start.row === from && end.row === from && sameCol
        ? { type: 'cell', range: { start: { row, col: start.col }, end: { row, col: end.col } } }
        : coversAllRows(start.row, end.row) && sameCol
          ? selection
          : single;
  } else if (selection?.type === 'row') {
    nextSelection =
      selection.startRow === from && selection.endRow === from
        ? { type: 'row', startRow: row, endRow: row }
        : coversAllRows(selection.startRow, selection.endRow)
          ? selection
          : single;
  }
  return { ...state, activeCell: nextActive, selection: nextSelection };
};

// 追加(1.0.2 / 2026-11-09 実アプリの総点検 C-02): 列の数が減ったとき、はみ出した activeCell / selection(と選択ドラッグの起点)を
//   範囲内へ詰めます(行と同じ考え方。列は最終列へ寄せ、範囲は切り詰める)。0 列になったら activeCell とセル / 列選択を
//   解除します(行選択は列に依存しないため保持)。はみ出しが無ければ同一参照を返します。
const clampUiStateToColCount = (state: GridUiState, colCount: number): GridUiState => {
  const { activeCell, selection, dragState } = state;
  if (colCount <= 0) {
    const clearSelection = selection !== null && selection.type !== 'row';
    const clearDrag = dragState?.type === 'selection' && dragState.selectionKind !== 'row';
    if (activeCell === null && !clearSelection && !clearDrag) {
      return state;
    }
    return {
      ...state,
      activeCell: null,
      selection: clearSelection ? null : selection,
      dragState: clearDrag ? null : dragState,
    };
  }
  const maxCol = colCount - 1;
  let next = state;
  if (activeCell !== null && activeCell.col > maxCol) {
    next = { ...next, activeCell: { row: activeCell.row, col: maxCol } };
  }
  if (selection?.type === 'cell') {
    const { start, end } = selection.range;
    if (start.col > maxCol || end.col > maxCol) {
      next = {
        ...next,
        selection: {
          type: 'cell',
          range: {
            start: { row: start.row, col: Math.min(start.col, maxCol) },
            end: { row: end.row, col: Math.min(end.col, maxCol) },
          },
        },
      };
    }
  } else if (selection?.type === 'col') {
    if (selection.startCol > maxCol || selection.endCol > maxCol) {
      next = {
        ...next,
        selection: { type: 'col', startCol: Math.min(selection.startCol, maxCol), endCol: Math.min(selection.endCol, maxCol) },
      };
    }
  }
  if (dragState?.type === 'selection') {
    if (dragState.selectionKind === 'cell' && dragState.anchor.col > maxCol) {
      next = { ...next, dragState: { ...dragState, anchor: { row: dragState.anchor.row, col: maxCol } } };
    } else if (dragState.selectionKind === 'col' && dragState.anchorCol > maxCol) {
      next = { ...next, dragState: { ...dragState, anchorCol: maxCol } };
    }
  }
  return next;
};

// 追加(1.0.2 / 2026-11-09 実アプリの総点検 C-03): columns から消えた列(前の columns にあって今の columns に無い列)の
//   列フィルターとソートを捨てます(幅と同じ扱い。applyState とそろえる)。残すと、絞り込んでいないのに上部バーに
//   「絞り込み: 1 列」と出て、フィルターの管理画面からは外せず、列が戻ると黙って絞り込み直していた。前の columns に
//   無かった列(初めから無い列。initialState で先に入れた条件など)は触りません。変化が無ければ同一参照。
const dropRemovedColumnFiltersAndSort = (
  state: GridUiState,
  prevColumns: readonly { key: string }[] | null,
  nextColumns: readonly { key: string }[],
): GridUiState => {
  if (prevColumns === null) {
    return state;
  }
  const nextKeys = new Set(nextColumns.map((column) => column.key));
  const removed = new Set(prevColumns.filter((column) => !nextKeys.has(column.key)).map((column) => column.key));
  if (removed.size === 0) {
    return state;
  }
  let next = state;
  const columnFilters = state.filters.columnFilters;
  if (Object.keys(columnFilters).some((key) => removed.has(key))) {
    const kept: typeof columnFilters = {};
    for (const [key, value] of Object.entries(columnFilters)) {
      if (!removed.has(key)) {
        kept[key] = value;
      }
    }
    next = { ...next, filters: { ...next.filters, columnFilters: kept } };
  }
  if (state.sort.some((entry) => removed.has(entry.columnKey))) {
    next = { ...next, sort: state.sort.filter((entry) => !removed.has(entry.columnKey)) };
  }
  return next;
};

// 追加(1.19.0 / 複数の範囲): 範囲の数の上限(足した範囲 + 最後の範囲)。超えたら一番古い範囲を外します(描く重ねの数を抑える)。
export const MAX_SELECTION_RANGES = 100;

// 範囲の始まり(アクティブセルを置く所)。行の範囲は今のアクティブセルの列、列の範囲は今のアクティブセルの行。
const selectionStartCell = (range: NonNullable<GridSelection>, activeCell: CellCoord | null): CellCoord =>
  range.type === 'cell'
    ? range.range.start
    : range.type === 'row'
      ? { row: range.startRow, col: activeCell?.col ?? 0 }
      : { row: activeCell?.row ?? 0, col: range.startCol };

const withoutExtraSelections = (state: GridUiState): GridUiState => {
  const next = { ...state };
  delete next.extraSelections;
  return next;
};

// 範囲を maxRow / maxCol へ詰めます(始まりからはみ出した範囲は null。はみ出しが無ければ同じ参照)。
const clampRangeTo = (
  range: NonNullable<GridSelection>,
  maxRow: number,
  maxCol: number,
): NonNullable<GridSelection> | null => {
  if (range.type === 'cell') {
    const { start, end } = range.range;
    if (Math.min(start.row, end.row) > maxRow || Math.min(start.col, end.col) > maxCol) {
      return null;
    }
    return Math.max(start.row, end.row) <= maxRow && Math.max(start.col, end.col) <= maxCol
      ? range
      : {
          type: 'cell',
          range: {
            start: { row: Math.min(start.row, maxRow), col: Math.min(start.col, maxCol) },
            end: { row: Math.min(end.row, maxRow), col: Math.min(end.col, maxCol) },
          },
        };
  }
  const [a, b, max] =
    range.type === 'row' ? [range.startRow, range.endRow, maxRow] : [range.startCol, range.endCol, maxCol];
  if (Math.min(a, b) > max) {
    return null;
  }
  if (Math.max(a, b) <= max) {
    return range;
  }
  return range.type === 'row'
    ? { type: 'row', startRow: Math.min(a, max), endRow: Math.min(b, max) }
    : { type: 'col', startCol: Math.min(a, max), endCol: Math.min(b, max) };
};

// 足した範囲を行・列の数へ詰めます(列の数を渡さなければ列は詰めない)。
const clampExtraSelections = (state: GridUiState, rowCount: number, colCount: number | undefined): GridUiState => {
  const extras = state.extraSelections;
  if (extras === undefined) {
    return state;
  }
  const kept: NonNullable<GridSelection>[] = [];
  let changed = false;
  for (const range of extras) {
    const clamped = clampRangeTo(range, rowCount - 1, colCount === undefined ? Infinity : colCount - 1);
    changed ||= clamped !== range;
    if (clamped !== null) {
      kept.push(clamped);
    }
  }
  if (!changed) {
    return state;
  }
  return kept.length > 0 ? { ...state, extraSelections: kept } : withoutExtraSelections(state);
};

// 範囲を始める action の足した範囲の扱い('add' は今の範囲を足した範囲へ移す。選択が無ければ普通のクリックと同じ)。
const startWithExtras = (
  state: GridUiState,
  extra: 'add' | 'keep' | undefined,
  next: GridUiState,
): GridUiState => {
  if (extra !== 'add' || state.selection === null) {
    return next;
  }
  const extras = [...(state.extraSelections ?? []), state.selection].slice(1 - MAX_SELECTION_RANGES);
  const drag = next.dragState;
  return {
    ...next,
    extraSelections: extras,
    dragState: drag?.type === 'selection' ? { ...drag, adding: true } : drag,
  };
};

// 足した範囲を残す action(ほかの action は足した範囲を外す = 並べ替え・絞り込み・ページ替え・ほかの選択の操作)。
const KEEPS_EXTRA_SELECTIONS: ReadonlySet<string> = /* @__PURE__ */ new Set([
  'cell/activate',
  'selection/update',
  'rowSelection/update',
  'columnSelection/update',
  'selection/end',
  'selection/clear',
  'selection/clampToRowCount',
  'selection/setRanges',
  'edit/start',
  'edit/stop',
  'column/resizeStart',
  'column/resizeUpdate',
  'column/resizeEnd',
  'columnWidths/sync',
  'columnWidths/reset',
  'columnWidths/reconcile',
  'rowSelect/set',
  'detail/toggle',
  'detail/setExpanded',
  'detail/setKeys',
  'cellSpan/follow',
]);

// 追加: reducer 初期 state を生成します。
// 変更(監査 RD-5 / M-03): 列幅 state を空で始めるため columns 引数は不要になりました。
export const createInitialGridUiState = (): GridUiState => ({
  activeCell: null,
  selection: null,
  // 追加(行選択): 空(未選択)で開始します。
  rowSelection: createEmptyRowSelection(),
  editingCell: null,
  dragState: null,
  // 変更(監査 RD-5 / M-03): 列幅 state は手動リサイズ / autosize / applyState で決まった列だけを持ちます
  //   (従来は全非 flex 列の column.width で初期化していたため、getState() が既定幅を焼き込んでいました)。
  //   エントリの無い列は column.width(flex 列は flex 算出)で描画されます。
  columnWidths: {},
  filters: {
    globalText: '',
    columnFilters: {},
  },
  // 変更(MS-1): 単一オブジェクト → エントリ配列。[] = ソートなし。
  sort: [],
  // 追加(grouping ②): グループ開閉状態です(空集合 = 全展開で開始)。
  collapsedGroupKeys: new Set<string>(),
  // 追加(detail ②): 展開行の開閉状態です(空集合 = すべて閉で開始)。
  expandedDetailRowKeys: new Set<GridRowKey>(),
});

// 追加: Grid の UI state reducer 本体です。
// 変更(1.19.0 / 複数の範囲): 足した範囲(extraSelections)は、残す action(KEEPS_EXTRA_SELECTIONS と、足す / 残すと書いた範囲の
//   始まり)のほかは外します。何も変えない action は同じ参照のまま(足した範囲も残る)。
export const gridUiReducer = (
  state: GridUiState,
  action: GridUiAction,
): GridUiState => {
  const next = reduceGridUiState(state, action);
  return next === state ||
    next.extraSelections === undefined ||
    KEEPS_EXTRA_SELECTIONS.has(action.type) ||
    ('extra' in action && action.extra !== undefined)
    ? next
    : withoutExtraSelections(next);
};

const reduceGridUiState = (
  state: GridUiState,
  action: GridUiAction,
): GridUiState => {
  switch (action.type) {
    case 'cell/activate':
      // 追加(監査 B-11): 同じ座標(または null → null)なら no-op として state をそのまま返します。
      //   列操作の後始末(discardSelectionState)や端でのキー操作で同じセルを指し直しても、購読者へ通知しません。
      //   アクティブセルの可視化スクロール(viewportSyncController)/ onActiveCellChange は元から座標で比べるため
      //   挙動は変わりません。
      if (
        action.cell === state.activeCell ||
        (action.cell !== null &&
          state.activeCell !== null &&
          action.cell.row === state.activeCell.row &&
          action.cell.col === state.activeCell.col)
      ) {
        return state;
      }
      return {
        ...state,
        activeCell: action.cell,
      };

    case 'selection/start':
      return startWithExtras(state, action.extra, {
        ...state,
        activeCell: action.cell,
        selection: {
          type: 'cell',
          range: {
            start: action.cell,
            end: action.cell,
          },
        },
        dragState: {
          type: 'selection',
          selectionKind: 'cell',
          anchor: action.cell,
        },
      });

    case 'rowSelection/start':
      return startWithExtras(state, action.extra, {
        ...state,
        activeCell: {
          row: action.row,
          // 変更(段階 2 の確かめ直し S-N3): アクティブセルが無ければ渡された列(最初のデータの列)。
          col: state.activeCell?.col ?? action.col ?? 0,
        },
        selection: {
          type: 'row',
          startRow: action.row,
          endRow: action.row,
        },
        dragState: {
          type: 'selection',
          selectionKind: 'row',
          anchorRow: action.row,
        },
      });

    case 'rowSelection/update':
      if (
        state.dragState?.type !== 'selection' ||
        state.dragState.selectionKind !== 'row'
      ) {
        return state;
      }

      // 追加(11-B1): 終端行が変わらない update は no-op として state をそのまま返します。
      // 変更理由: ドラッグ中の pointermove は同一行内でも毎フレーム発火し、
      //           毎回新しい state を返すと無意味な再レンダーが走るためです。
      // 注意: 比較基準は selection.endRow です(11-B2 で dragState.currentRow を
      //       削除済み。ドラッグ中の現在位置の正は selection 側に一本化されています)。
      if (
        state.selection?.type === 'row' &&
        state.selection.endRow === action.row
      ) {
        return state;
      }

      return {
        ...state,
        selection: {
          type: 'row',
          startRow: state.dragState.anchorRow,
          endRow: action.row,
        },
      };

    case 'selection/update':
      if (
        state.dragState?.type !== 'selection' ||
        state.dragState.selectionKind !== 'cell'
      ) {
        return state;
      }

      // 追加(11-B1): 終端セルが変わらない update は no-op として state をそのまま返します。
      // 注意: 比較基準は selection.range.end です(11-B2 で dragState.current を削除済み)。
      if (
        state.selection?.type === 'cell' &&
        state.selection.range.end.row === action.cell.row &&
        state.selection.range.end.col === action.cell.col
      ) {
        return state;
      }

      return {
        ...state,
        selection: {
          type: 'cell',
          range: {
            start: state.dragState.anchor,
            end: action.cell,
          },
        },
      };

    case 'columnSelection/start':
      return startWithExtras(state, action.extra, {
        ...state,
        activeCell: {
          // 変更(段階 2 の確かめ直し S-N3): アクティブセルが無ければ渡された行(最初のデータ行)。
          row: state.activeCell?.row ?? action.row ?? 0,
          col: action.col,
        },
        selection: {
          type: 'col',
          startCol: action.col,
          endCol: action.col,
        },
        dragState: {
          type: 'selection',
          selectionKind: 'col',
          anchorCol: action.col,
        },
      });

    case 'columnSelection/update':
      if (
        state.dragState?.type !== 'selection' ||
        state.dragState.selectionKind !== 'col'
      ) {
        return state;
      }

      // 追加(11-B1): 終端列が変わらない update は no-op として state をそのまま返します。
      // 注意: 比較基準は selection.endCol です(11-B2 で dragState.currentCol を削除済み)。
      if (
        state.selection?.type === 'col' &&
        state.selection.endCol === action.col
      ) {
        return state;
      }

      return {
        ...state,
        selection: {
          type: 'col',
          startCol: state.dragState.anchorCol,
          endCol: action.col,
        },
      };

    case 'selection/end':
      // 変更(11-A2): selection ドラッグ中でなければ state をそのまま返します。
      // 変更理由: window の pointerup は画面上のあらゆるクリックで発火し、
      //           endSelection / endColumnResize が毎回 dispatch されます。
      //           旧実装は no-op でも常に新しい state オブジェクトを返していたため、
      //           無関係なクリックでも親の再レンダーが余分に発生していました。
      if (state.dragState?.type !== 'selection') {
        return state;
      }
      return {
        ...state,
        dragState: null,
      };

    case 'selection/clear': {
      // 追加(1.19.0 / 複数の範囲): 範囲を足しているドラッグの間は、足していた範囲だけを外します(ほかの範囲は残す)。
      const extras = state.extraSelections;
      if (state.dragState?.type === 'selection' && state.dragState.adding === true && extras !== undefined) {
        const last = extras[extras.length - 1]!;
        const restored: GridUiState = {
          ...state,
          activeCell: selectionStartCell(last, state.activeCell),
          selection: last,
          dragState: null,
          extraSelections: extras.slice(0, -1),
        };
        return extras.length > 1 ? restored : withoutExtraSelections(restored);
      }
      // 追加(監査 B-11): 選択もドラッグも無ければ no-op。
      if (state.selection === null && state.dragState === null && extras === undefined) {
        return state;
      }
      return withoutExtraSelections({
        ...state,
        selection: null,
        dragState: null,
      });
    }

    case 'selection/setRanges': {
      const ranges = action.ranges.slice(-MAX_SELECTION_RANGES);
      const last = ranges[ranges.length - 1] ?? null;
      const next: GridUiState = {
        ...state,
        activeCell:
          action.active !== undefined ? action.active : last === null ? state.activeCell : selectionStartCell(last, state.activeCell),
        selection: last,
        dragState: state.dragState?.type === 'selection' ? null : state.dragState,
        extraSelections: ranges.slice(0, -1),
      };
      return ranges.length > 1 ? next : withoutExtraSelections(next);
    }

    case 'selection/followActiveRow':
      return state.activeCell === null
        ? state
        : followActiveCellInUiState(state, { row: action.row, col: state.activeCell.col }, action.rowCount);

    case 'selection/collapseToActiveCell': {
      const { activeCell, selection } = state;
      if (
        activeCell === null ||
        (selection?.type === 'cell' &&
          selection.range.start.row === activeCell.row &&
          selection.range.end.row === activeCell.row &&
          selection.range.start.col === activeCell.col &&
          selection.range.end.col === activeCell.col)
      ) {
        return state;
      }
      return { ...state, selection: { type: 'cell', range: { start: activeCell, end: activeCell } } };
    }

    case 'selection/clampToRowCount': {
      const rowClamped = clampUiStateToRowCount(state, action.rowCount);
      return clampExtraSelections(
        action.colCount === undefined ? rowClamped : clampUiStateToColCount(rowClamped, action.colCount),
        action.rowCount,
        action.colCount,
      );
    }

    case 'edit/start':
      return {
        ...state,
        editingCell: action.cell,
        activeCell: action.cell,
      };

    case 'edit/retarget': {
      const followed = followActiveCellInUiState(state, action.cell, action.rowCount);
      const editing = state.editingCell;
      if (editing !== null && editing.row === action.cell.row && editing.col === action.cell.col && followed === state) {
        return state;
      }
      return { ...followed, editingCell: action.cell, activeCell: followed.activeCell ?? action.cell };
    }

    case 'edit/stop':
      // 追加(監査 B-11): 編集中でなければ no-op。
      if (state.editingCell === null) {
        return state;
      }
      return {
        ...state,
        editingCell: null,
      };

    case 'column/resizeStart':
      return {
        ...state,
        dragState: {
          type: 'columnResize',
          columnKey: action.columnKey,
          startX: action.startX,
          startWidth: action.startWidth,
          // 修正(audit B-12): `minWidth: 0` を明示した列は 0 を下限にします(autosize / flex と同じ規則。|| だと 60 に倒れていた)。
          minWidth: action.minWidth ?? DEFAULT_MIN_WIDTH,
          // 変更(②-S4): 既定の上限(旧 DEFAULT_MAX_WIDTH=1000)を撤廃。列が maxWidth を明示した時だけ
          //   上限を課し、未指定なら上限なし(手動リサイズを既定で縛りません)。下限 minWidth は従来どおり。
          maxWidth: action.maxWidth ?? Number.POSITIVE_INFINITY,
          // 追加(1.6.0 / 列見出しの多段化): グループの幅を変えるときの中の列の幅の決め方。
          ...(action.resolveWidths !== undefined ? { resolveWidths: action.resolveWidths } : {}),
        },
      };

    case 'column/resizeUpdate': {
      if (state.dragState?.type !== 'columnResize') {
        return state;
      }

      const nextWidth = clamp(
        state.dragState.startWidth + (action.clientX - state.dragState.startX),
        state.dragState.minWidth,
        state.dragState.maxWidth,
      );

      // 追加(1.6.0 / 列見出しの多段化): グループの幅(nextWidth は中の列の合計)は、中の列を決める関数に任せます。
      //   どの列も変わらなければ no-op です。
      const resolveWidths = state.dragState.resolveWidths;
      if (resolveWidths !== undefined) {
        const widths = resolveWidths(nextWidth);
        const keys = Object.keys(widths);
        return keys.every((key) => state.columnWidths[key] === widths[key])
          ? state
          : { ...state, columnWidths: { ...state.columnWidths, ...widths } };
      }

      // 追加(11-B1): clamp 後の幅が現在値と同じなら no-op として state をそのまま返します。
      // 変更理由: min/max に張り付いている間や、縦方向のみのポインタ移動でも
      //           pointermove は発火し続けるため、同値更新を弾くことで
      //           ライブリサイズ中の無駄な全体再レンダーを抑止します。
      if (state.columnWidths[state.dragState.columnKey] === nextWidth) {
        return state;
      }

      return {
        ...state,
        columnWidths: {
          ...state.columnWidths,
          [state.dragState.columnKey]: nextWidth,
        },
      };
    }

    case 'column/resizeEnd':
      // 変更(11-A2): columnResize ドラッグ中でなければ state をそのまま返します(no-op)。
      if (state.dragState?.type !== 'columnResize') {
        return state;
      }
      return {
        ...state,
        dragState: null,
      };

    case 'columnWidths/sync':
      return {
        ...state,
        columnWidths: {
          ...state.columnWidths,
          ...action.widths,
        },
      };

    // 追加(B3): columns 同期用のフル置換です。merge ではなく置き換えるため、widths に無いキー
    //   (= flex 列や除去された列)は捨てられます。これにより flex 列が固定エントリを持ち続けて
    //   flex が効かなくなるのを防ぎます(autosize 経路の merge=columnWidths/sync とは別物)。
    case 'columnWidths/reset':
      return {
        ...state,
        columnWidths: action.widths,
      };

    case 'columnWidths/reconcile': {
      const columnWidths = reconcileColumnWidths(
        state.columnWidths,
        action.prevColumns,
        action.nextColumns,
      );
      const withWidths = columnWidths === state.columnWidths ? state : { ...state, columnWidths };
      return dropRemovedColumnFiltersAndSort(withWidths, action.prevColumns, action.nextColumns);
    }

    case 'filter/setGlobal':
      // 追加(監査 B-11): 同じ文字列なら no-op。
      if (state.filters.globalText === action.value) {
        return state;
      }
      return {
        ...state,
        filters: {
          ...state.filters,
          globalText: action.value,
        },
      };

    case 'filter/setColumn': {
      // 追加(監査 B-11): 同じ中身の値(構造等価。onFiltersChange と同じ判定)なら no-op。列フィルターの参照が
      //   保たれるため、行の絞り込み(とその下流)も再計算されません。
      const currentValue = state.filters.columnFilters[action.columnKey];
      if (
        currentValue !== undefined &&
        (currentValue === action.value || isSameColumnFilterValue(currentValue, action.value))
      ) {
        return state;
      }
      return {
        ...state,
        filters: {
          ...state.filters,
          columnFilters: {
            ...state.filters.columnFilters,
            [action.columnKey]: action.value,
          },
        },
      };
    }

    case 'filter/clearColumn': {
      // 追加(監査 B-11): その列にフィルターが無ければ no-op。
      if (!(action.columnKey in state.filters.columnFilters)) {
        return state;
      }
      const nextColumnFilters = { ...state.filters.columnFilters };
      delete nextColumnFilters[action.columnKey];

      return {
        ...state,
        filters: {
          ...state.filters,
          columnFilters: nextColumnFilters,
        },
      };
    }

    case 'filter/resetAll':
      // 追加(監査 B-11): 既に何も掛かっていなければ no-op。
      if (state.filters.globalText === '' && Object.keys(state.filters.columnFilters).length === 0) {
        return state;
      }
      return {
        ...state,
        filters: {
          globalText: '',
          columnFilters: {},
        },
      };

    // 追加(state #1): filters 全体のフル置換です(applyState 用)。merge ではなく丸ごと差し替え、
    //   action.filters は呼び出し側(migrateGridState)が新規オブジェクトとして渡す前提です
    //   (columnWidths/reset・sort/set と同じく payload を直接採用します)。
    case 'filter/setAll':
      return {
        ...state,
        filters: action.filters,
      };

    case 'sort/set':
      // 変更(MS-1): 受け取ったエントリ配列をそのまま採用します。
      // 追加(監査 B-11): 同じ中身(順序 + 列 + 方向)なら no-op。
      if (isSameSortState(state.sort, action.entries)) {
        return state;
      }
      return {
        ...state,
        sort: action.entries,
      };

    case 'sort/clear':
      // 変更(MS-1): 空配列でソートなしに正規化します。
      // 追加(監査 B-11): 既にソートなしなら no-op。
      if (state.sort.length === 0) {
        return state;
      }
      return {
        ...state,
        sort: [],
      };

    // 追加(行選択): 算出済みの行選択状態を採用します。同値なら no-op(参照維持で
    //   ドラッグ中などの無駄な再レンダーを抑止)。次状態の生成は logic/rowSelection.ts。
    case 'rowSelect/set':
      if (rowSelectionStateEquals(state.rowSelection, action.state)) {
        return state;
      }
      return {
        ...state,
        rowSelection: action.state,
      };

    // 追加(grouping ②): グループ開閉の 1 キー反転です。Set は immutable 扱い(コピーして
    //   反転)で、参照変化が flatten(flattenGroupTree)の再実行トリガーになります。
    case 'group/toggleCollapsed': {
      const nextKeys = new Set(state.collapsedGroupKeys);
      if (nextKeys.has(action.groupKey)) {
        nextKeys.delete(action.groupKey);
      } else {
        nextKeys.add(action.groupKey);
      }
      return {
        ...state,
        collapsedGroupKeys: nextKeys,
      };
    }

    // 追加(grouping ④): 1 キーの明示開閉です。現在集合に対して合成するため、同一イベント内の
    //   連続 dispatch(命令的 API の複数呼び出し)でも正しく積み重なります。同値は no-op。
    case 'group/setCollapsed': {
      if (state.collapsedGroupKeys.has(action.groupKey) === action.collapsed) {
        return state;
      }
      const nextKeys = new Set(state.collapsedGroupKeys);
      if (action.collapsed) {
        nextKeys.add(action.groupKey);
      } else {
        nextKeys.delete(action.groupKey);
      }
      return {
        ...state,
        collapsedGroupKeys: nextKeys,
      };
    }

    // 追加(grouping ②): グループ開閉の丸ごと置換です(すべて展開 / すべて折りたたみ用)。
    //   「空 → 空」は no-op として参照を維持します(連打でも flatten を再実行させない)。
    case 'group/setCollapsedKeys':
      if (
        action.keys === state.collapsedGroupKeys ||
        (action.keys.size === 0 && state.collapsedGroupKeys.size === 0)
      ) {
        return state;
      }
      return {
        ...state,
        collapsedGroupKeys: action.keys,
      };

    // 追加(1.6.0 / 列見出しの多段化): 列のグループの 1 つの開閉です。同値は no-op(参照維持)。
    case 'columnGroup/setOpen': {
      const current = state.closedColumnGroupKeys;
      if ((current?.has(action.groupKey) ?? false) === !action.open) {
        return state;
      }
      const nextKeys = new Set(current);
      if (action.open) {
        nextKeys.delete(action.groupKey);
      } else {
        nextKeys.add(action.groupKey);
      }
      return {
        ...state,
        closedColumnGroupKeys: nextKeys,
      };
    }

    // 追加(1.6.0 / 列見出しの多段化): 閉じている列のグループの丸ごと置換です(applyState / initialState)。中身が同じなら no-op。
    // 追加(1.9.0 / ツリーデータ): 木の行の開閉。同値は no-op(参照維持。logic/treeData)。
    case 'tree/setOpen': {
      const treeOpen = setTreeRowsOpenState(state.treeOpen, action.rowKeys, action.open, action.filterSignature);
      return treeOpen === state.treeOpen ? state : { ...state, treeOpen };
    }
    case 'tree/setAll': {
      const treeOpen = setAllTreeRowsOpenState(state.treeOpen, action.open, action.filterSignature);
      return treeOpen === state.treeOpen ? state : { ...state, treeOpen };
    }
    case 'tree/setClosedKeys':
      return { ...state, treeOpen: treeOpenStateFromClosedKeys(action.keys) };

    // 追加(1.15.0 / ページ送り): ページと 1 ページの行の数。同じなら no-op。変わったら、アクティブセルを新しいページの activeRow 行
    //   (省略 = 先頭)・同じ列へ移し、選択はその 1 セルに、編集とドラッグは終えます(ページの中の番号は別の行を指すため)。
    case 'pagination/set': {
      const page = Math.max(0, Math.floor(action.page));
      if ((state.page ?? 0) === page && state.pageSize === action.pageSize) {
        return state;
      }
      const next: GridUiState = { ...state, page, pageSize: action.pageSize };
      // keepEdit のときは編集を残します(editController が行のキーで付いていく / ほかのページへ出たら打ちかけを確定する)。
      const editingCell = action.keepEdit === true ? state.editingCell : null;
      if (state.activeCell === null) {
        return { ...next, selection: null, editingCell, dragState: null };
      }
      const cell = { row: Math.max(0, action.activeRow ?? 0), col: state.activeCell.col };
      return {
        ...next,
        activeCell: cell,
        selection: { type: 'cell', range: { start: cell, end: cell } },
        editingCell,
        dragState: null,
      };
    }

    case 'columnGroup/setClosedKeys': {
      const current = state.closedColumnGroupKeys;
      if (
        action.keys === current ||
        ((current?.size ?? 0) === action.keys.size && [...action.keys].every((key) => current?.has(key) === true))
      ) {
        return state;
      }
      return {
        ...state,
        closedColumnGroupKeys: action.keys,
      };
    }

    // 追加(detail ②): 展開行の 1 キー反転です(group/toggleCollapsed と同じ immutable Set 運用)。
    case 'detail/toggle': {
      const nextKeys = new Set(state.expandedDetailRowKeys);
      if (nextKeys.has(action.rowKey)) {
        nextKeys.delete(action.rowKey);
      } else {
        nextKeys.add(action.rowKey);
      }
      return {
        ...state,
        expandedDetailRowKeys: nextKeys,
      };
    }

    // 追加(detail ②): 1 キーの明示開閉です。同値は no-op(参照維持)。
    case 'detail/setExpanded': {
      if (state.expandedDetailRowKeys.has(action.rowKey) === action.expanded) {
        return state;
      }
      const nextKeys = new Set(state.expandedDetailRowKeys);
      if (action.expanded) {
        nextKeys.add(action.rowKey);
      } else {
        nextKeys.delete(action.rowKey);
      }
      return {
        ...state,
        expandedDetailRowKeys: nextKeys,
      };
    }

    // 追加(detail ②): 展開行の丸ごと置換です(すべて閉じる用)。「空 → 空」は no-op。
    case 'detail/setKeys':
      if (
        action.keys === state.expandedDetailRowKeys ||
        (action.keys.size === 0 && state.expandedDetailRowKeys.size === 0)
      ) {
        return state;
      }
      return {
        ...state,
        expandedDetailRowKeys: action.keys,
      };

    default:
      return state;
  }
};