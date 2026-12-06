// 追加(本体分解 E-6a): 外部通知(onXxx コールバック)の配線です(React 非依存。旧 SpreadsheetGrid.tsx の
//   「行ホバーの optionally controlled 化」「展開行キー集合の変更通知」「onStateChange」の latest-ref + effect を移設)。
//   いずれも update(args) が旧 effect の deps に相当する値の変化を Object.is で検出し、変化したときだけ判定 / 通知
//   します。コールバック(onXxx)は update のたびに最新を保持するため、インライン関数を渡されても再通知しません。
//   - createHoverRowNotifier: pointer 由来のホバー行の正本(同値抑止)と、uncontrolled 表示用 state の更新 +
//     onHoveredRowChange 通知。applyHoveredRowChange は恒久安定(行 memo の prop 依存に入るため)。
//   - createDetailKeysNotifier: 展開行キー集合の変更通知(初回 = マウント時は通知しない)。
//   - createStateChangeNotifier: 永続スライス(幅 / フィルター / ソート)+ 列メタの変化通知。判定は純ロジック
//     decideStateChangeEmit(ドラッグ中保留 / 初回非発火 / 同値非発火)。onStateChange 未指定なら snapshot も作らない。
//   - createCellEventNotifier(追加 G-1): データセルのクリック / ダブルクリックの通知(onCellClick / onCellDoubleClick)。
//     イベント時点の最新 args を読むため、接続はレイアウト effect(既定)で行います。
//   - createActiveCellNotifier(追加 G-1): アクティブセルの変化通知(onActiveCellChange。passive)。
import type {
  CellCoord,
  ColumnGroupOpenChangeParams,
  GridCellDoubleClickParams,
  GridCellEventParams,
  GridCellRef,
  GridColumn,
  GridFilterState,
  GridRowKey,
  GridSortState,
  GridState,
  GridUiState,
  RowModel,
  TreeRowOpenChangeParams,
} from '../model/gridTypes.unbound';
import { isSameGridCellRef, resolveGridCellRef } from '../logic/cellRef';
import {
  buildGridState,
  cloneFilterState,
  cloneSortState,
  decideStateChangeEmit,
  extractColumnState,
  isSameFilterState,
  isSameGridState,
  isSameSortState,
  resolveClosedColumnGroupsForState,
} from '../logic/gridState';
import type { ColumnGroupTree } from '../logic/columnGroups';

// ── 行ホバー ───────────────────────────────────────────

export type HoverRowNotifierArgs = {
  enableRowHover: boolean;
  // hoveredRowIndex prop 指定(controlled)。controlled では内部 state を更新しない(無駄な親再レンダー回避)。
  isHoverControlled: boolean;
  onHoveredRowChange: ((index: number | null, meta: { source: 'pointer' }) => void) | undefined;
  // uncontrolled 表示用の内部 state setter(view スライス)。
  setHoveredRowIndex: (index: number | null) => void;
  // 追加(1.15.0 / ページ送り): ページの最初の行の通し番号。行の番号はページの中の番号で受け取り、通知だけ通し番号にします。
  rowOffset?: number | undefined;
};

export type HoverRowAction = number | null | ((current: number | null) => number | null);

export type HoverRowNotifier = {
  update: (args: HoverRowNotifierArgs) => void;
  applyHoveredRowChange: (action: HoverRowAction) => void;
};

export const createHoverRowNotifier = (): HoverRowNotifier => {
  let args: HoverRowNotifierArgs | null = null;
  // pointer 由来の現在値(pointerenter は同一行内のセル跨ぎでも来るため同値抑止の正本)。
  let pointerHoveredRow: number | null = null;
  // 最後に通知したときのページの最初の行(ページが替わったら同じ番号の行でも別の行として通知する)。
  let pointerRowOffset = 0;
  return {
    update: (next) => {
      args = next;
    },
    applyHoveredRowChange: (action) => {
      if (args === null || !args.enableRowHover) {
        return;
      }
      const offset = args.rowOffset ?? 0;
      const current = pointerHoveredRow;
      const next = typeof action === 'function' ? action(current) : action;
      if (next === current && (next === null || offset === pointerRowOffset)) {
        return;
      }
      pointerHoveredRow = next;
      pointerRowOffset = offset;
      if (!args.isHoverControlled) {
        args.setHoveredRowIndex(next);
      }
      args.onHoveredRowChange?.(next === null ? null : next + offset, { source: 'pointer' });
    },
  };
};

// ── 展開行キー集合 ───────────────────────────────────────

export type DetailKeysNotifierArgs = {
  expandedKeys: ReadonlySet<GridRowKey>;
  onChange: ((keys: GridRowKey[]) => void) | undefined;
};

export type DetailKeysNotifier = {
  update: (args: DetailKeysNotifierArgs) => void;
};

export const createDetailKeysNotifier = (): DetailKeysNotifier => {
  let lastKeys: ReadonlySet<GridRowKey> | null = null;
  return {
    update: ({ expandedKeys, onChange }) => {
      if (lastKeys === null) {
        // 初回(マウント時の空集合)は通知しません。
        lastKeys = expandedKeys;
        return;
      }
      if (Object.is(lastKeys, expandedKeys)) {
        return;
      }
      lastKeys = expandedKeys;
      onChange?.(Array.from(expandedKeys));
    },
  };
};

// ── onStateChange ──────────────────────────────────────

export type StateChangeNotifierArgs<T> = {
  columnWidths: GridUiState['columnWidths'];
  filters: GridUiState['filters'];
  sort: GridSortState;
  // 列リサイズ / 選択のドラッグ中は確定前(確定後にまとめて評価)。
  dragState: GridUiState['dragState'];
  // 列メタ(可視 / 順序 / ピン)の変化検出用(snapshot にも含める)。
  columns: GridColumn<T>[];
  // 追加(1.2.0 / H-04): 折りたたんだグループと、それを(列の rowGroup と一緒に)状態に入れるか(includeGroupingInState)。
  collapsedGroupKeys?: GridUiState['collapsedGroupKeys'];
  includeGroupingInState?: boolean;
  // 追加(1.6.0 / 列見出しの多段化): 閉じている列のグループと、列のグループの定義(開閉できるグループがあれば状態に入れる)。
  closedColumnGroupKeys?: GridUiState['closedColumnGroupKeys'];
  columnGroupTree?: ColumnGroupTree | null | undefined;
  // 追加(1.9.0 / ツリーデータ): 閉じている親の行のキー(ツリーデータのときだけ。行パイプラインの memo なので開閉が変わらなければ同じ参照)。
  closedTreeRows?: GridRowKey[] | null | undefined;
  // 追加(1.15.0 / ページ送り): 描いたページ(ページ送りが効いているときだけ)。
  page?: number | undefined;
  pageSize?: number | undefined;
  // 追加(1.15.0 のレビュー): ページが autoPageSize の仮のページか(大きさがまだ決まらない間)。仮のページから決まったページへ移った
  //   ときは、ページと 1 ページの行の数だけが変わったなら呼ばずに控え直します(マウントの直後に呼ばない)。
  pageProvisional?: boolean | undefined;
  onStateChange: ((state: GridState) => void) | undefined;
  // 追加(change-callbacks): フィルター / ソートのスライスだけを追う通知です(onStateChange は列幅 / 列メタでも
  //   呼ばれるため)。直前の update 引数と構造比較し、実際に変化したときだけ複製を渡します。初回は非発火。
  //   ドラッグ中保留は無し(フィルター / ソートはドラッグで変わらない)。
  onFiltersChange?: ((filters: GridFilterState) => void) | undefined;
  onSortChange?: ((sort: GridSortState) => void) | undefined;
};

export type StateChangeNotifier<T> = {
  update: (args: StateChangeNotifierArgs<T>) => void;
};

export const createStateChangeNotifier = <T,>(): StateChangeNotifier<T> => {
  let last: StateChangeNotifierArgs<T> | null = null;
  let lastEmitted: GridState | null = null;
  const sameDeps = (a: StateChangeNotifierArgs<T>, b: StateChangeNotifierArgs<T>) =>
    Object.is(a.columnWidths, b.columnWidths) &&
    Object.is(a.filters, b.filters) &&
    Object.is(a.sort, b.sort) &&
    Object.is(a.dragState, b.dragState) &&
    Object.is(a.columns, b.columns) &&
    Object.is(a.collapsedGroupKeys, b.collapsedGroupKeys) &&
    a.includeGroupingInState === b.includeGroupingInState &&
    Object.is(a.closedColumnGroupKeys, b.closedColumnGroupKeys) &&
    Object.is(a.columnGroupTree, b.columnGroupTree) &&
    Object.is(a.closedTreeRows, b.closedTreeRows) &&
    a.page === b.page &&
    a.pageSize === b.pageSize &&
    a.pageProvisional === b.pageProvisional;
  return {
    update: (next) => {
      const prev = last;
      const changed = prev === null || !sameDeps(prev, next);
      last = next;
      if (!changed) {
        return;
      }
      // 追加(change-callbacks): スライス単位の通知。参照が変わったときだけ構造比較し、同値なら非発火。
      if (prev !== null) {
        if (next.onFiltersChange && !Object.is(prev.filters, next.filters) && !isSameFilterState(prev.filters, next.filters)) {
          next.onFiltersChange(cloneFilterState(next.filters));
        }
        if (next.onSortChange && !Object.is(prev.sort, next.sort) && !isSameSortState(prev.sort, next.sort)) {
          next.onSortChange(cloneSortState(next.sort));
        }
      }
      // onStateChange 未指定なら何もしません(snapshot 組み立て / 比較すら省略)。
      if (!next.onStateChange) {
        return;
      }
      const includeGrouping = next.includeGroupingInState === true;
      const current = buildGridState(
        next.columnWidths,
        next.filters,
        next.sort,
        extractColumnState(next.columns, includeGrouping),
        undefined,
        includeGrouping ? (next.collapsedGroupKeys ?? []) : undefined,
        resolveClosedColumnGroupsForState(next.columnGroupTree, next.closedColumnGroupKeys),
        next.closedTreeRows ?? undefined,
        next.page !== undefined && next.pageSize !== undefined ? { page: next.page, pageSize: next.pageSize } : null,
      );
      // 仮のページから決まったページへ移った: ページだけの違いなら控え直すだけ。
      if (
        prev?.pageProvisional === true &&
        next.pageProvisional !== true &&
        lastEmitted !== null &&
        next.dragState === null &&
        isSameGridState({ ...lastEmitted, page: current.page, pageSize: current.pageSize }, current)
      ) {
        lastEmitted = current;
        return;
      }
      const decision = decideStateChangeEmit(lastEmitted, current, next.dragState !== null);
      lastEmitted = decision.nextLast;
      if (decision.emit) {
        next.onStateChange(current);
      }
    },
  };
};

// ── ツリーデータの行の開閉 ── 追加(1.9.0)
//   開閉した行を積んでおき、描いた後(passive)に onTreeRowOpenChange へ順に渡します。開閉の印・キー・setTreeRowOpen・revealRow・検索の
//   移動で開いた行を積みます(すべて開く / 閉じると applyState では呼ばない。行の数だけ呼ぶことになるため)。

export type TreeRowOpenNotifier = {
  push: (rowKey: GridRowKey, open: boolean) => void;
  update: (args: { onTreeRowOpenChange: ((params: TreeRowOpenChangeParams) => void) | undefined }) => void;
};

export const createTreeRowOpenNotifier = (): TreeRowOpenNotifier => {
  let queue: TreeRowOpenChangeParams[] = [];
  return {
    push: (rowKey, open) => {
      queue.push({ rowKey, open });
    },
    update: ({ onTreeRowOpenChange }) => {
      if (queue.length === 0) {
        return;
      }
      const pending = queue;
      queue = [];
      if (!onTreeRowOpenChange) {
        return;
      }
      for (const params of pending) {
        onTreeRowOpenChange(params);
      }
    },
  };
};

// ── 列のグループの開閉 ── 追加(1.6.0 / 列見出しの多段化)

export type ColumnGroupOpenNotifierArgs = {
  closedColumnGroupKeys: GridUiState['closedColumnGroupKeys'];
  columnGroupTree: ColumnGroupTree | null | undefined;
  onColumnGroupOpenChange: ((params: ColumnGroupOpenChangeParams) => void) | undefined;
};

export type ColumnGroupOpenNotifier = {
  update: (args: ColumnGroupOpenNotifierArgs) => void;
};

// 開閉できるグループの開閉が変わったときだけ、変わったグループごとに呼びます(最初の update では呼ばない。applyState でも呼ぶ)。
export const createColumnGroupOpenNotifier = (): ColumnGroupOpenNotifier => {
  let lastClosed: ReadonlySet<string> | null | undefined = null;
  let initialized = false;
  return {
    update: (next) => {
      const closed = next.closedColumnGroupKeys;
      if (initialized && Object.is(closed, lastClosed)) {
        return;
      }
      const prev = lastClosed;
      const first = !initialized;
      initialized = true;
      lastClosed = closed;
      const tree = next.columnGroupTree;
      if (first || !next.onColumnGroupOpenChange || !tree) {
        return;
      }
      const closedGroups = resolveClosedColumnGroupsForState(tree, closed) ?? [];
      tree.groups.forEach((group) => {
        if (!group.collapsible) return;
        const wasOpen = !(prev?.has(group.key) ?? false);
        const isOpen = !(closed?.has(group.key) ?? false);
        if (wasOpen !== isOpen) {
          next.onColumnGroupOpenChange?.({ groupKey: group.key, open: isOpen, closedGroups: [...closedGroups] });
        }
      });
    },
  };
};

// ── セル操作(クリック / ダブルクリック)── 追加(G-1)

export type CellEventNotifierArgs<T> = {
  rowModel: RowModel<T>;
  // 論理列 index 空間(視覚順 左→中央→右)の列。
  orderedColumns: readonly GridColumn<T>[];
  onCellClick: ((params: GridCellEventParams<T>) => void) | undefined;
  onCellDoubleClick: ((params: GridCellDoubleClickParams<T>) => void) | undefined;
};

export type CellEventNotifier<T> = {
  update: (args: CellEventNotifierArgs<T>) => void;
  // セルの click から呼びます(恒久安定 = 行 memo の prop に入れられる)。対象外のセル / 未指定なら何もしません。
  handleCellClick: (cell: CellCoord, event: MouseEvent) => void;
  // セルのダブルクリック(タッチのダブルタップ含む)から、既定の動作(編集開始)の前に呼びます。
  //   戻り値 true = 利用側が preventDefault() した(既定の動作を行わない)。
  notifyCellDoubleClick: (cell: CellCoord, event: MouseEvent) => boolean;
};

export const createCellEventNotifier = <T,>(): CellEventNotifier<T> => {
  let args: CellEventNotifierArgs<T> | null = null;
  return {
    update: (next) => {
      args = next;
    },
    handleCellClick: (cell, event) => {
      const onCellClick = args?.onCellClick;
      if (args === null || !onCellClick) {
        return;
      }
      const ref = resolveGridCellRef(args.rowModel, args.orderedColumns, cell);
      if (ref === null) {
        return;
      }
      onCellClick({ ...ref, event });
    },
    notifyCellDoubleClick: (cell, event) => {
      const onCellDoubleClick = args?.onCellDoubleClick;
      if (args === null || !onCellDoubleClick) {
        return false;
      }
      const ref = resolveGridCellRef(args.rowModel, args.orderedColumns, cell);
      if (ref === null) {
        return false;
      }
      let prevented = false;
      onCellDoubleClick({
        ...ref,
        event,
        preventDefault: () => {
          prevented = true;
        },
      });
      return prevented;
    },
  };
};

// ── アクティブセル ── 追加(G-1)

export type ActiveCellNotifierArgs<T> = {
  activeCell: CellCoord | null;
  // 追加(dogfood DF-15): 編集中のセル(編集中の行が動いたとき、editController が付いていく前の途中の位置を通知しないため)。
  editingCell?: CellCoord | null;
  rowModel: RowModel<T>;
  orderedColumns: readonly GridColumn<T>[];
  onActiveCellChange: ((cell: GridCellRef<T> | null) => void) | undefined;
  // 追加(1.2.0 / 2026-11-09 実アプリの総点検 B-04): activeCellFollows: 'row' のとき true。並びが変わってアクティブセルが行に
  //   付いて動いた(行キーと列キーが同じ)ときは通知しません(位置だけ動いたのはセルを動かしたことにならない)。
  followsRow?: boolean;
  // 追加(1.2.0 / B-04): この描画で、アクティブセルを行の新しい位置へ動かすと決めたか(controllers/activeRowFollowController。
  //   次の描画で動く)。そのときは、動く前の途中の位置(同じ位置に来た別の行)を通知しません。
  isRowFollowPending?: () => boolean;
};

export type ActiveCellNotifier<T> = {
  update: (args: ActiveCellNotifierArgs<T>) => void;
};

// 追加(dogfood DF-15): 編集中(アクティブセル = 編集中のセル)に行 / 列の並びが外から変わったとき、editController は編集中の
//   セルを行キー / 列キーで探して付いていきます(次のレイアウト effect で startEdit = アクティブセルも動く)。その前の描画では
//   アクティブセルが同じ位置の別の行を指すため、これまでは「別の行 → 編集中の行」と 2 回通知していました。編集中のセル
//   (= 前回通知したセル)が今の並びにまだあるとき(= editController が付いていくとき)は、途中の位置を通知しません。
const willFollowEditingCell = <T,>(
  next: ActiveCellNotifierArgs<T>,
  lastRef: GridCellRef<T> | null,
): boolean => {
  const { activeCell, editingCell, rowModel, orderedColumns } = next;
  if (
    lastRef === null ||
    activeCell === null ||
    editingCell == null ||
    activeCell.row !== editingCell.row ||
    activeCell.col !== editingCell.col ||
    !orderedColumns.some((column) => column.key === lastRef.columnKey)
  ) {
    return false;
  }
  // 変更(別視点のレビュー): 編集中の行が同じ位置のままなら(よくある場合)、全行を探さずに済ませます(同じセルなので
  //   通知も無い)。SSRM のブロックの到着や clientSide の外からの更新のたびに、全行を走査していました。
  if (activeCell.row < rowModel.getRowCount() && Object.is(rowModel.getRowKey(activeCell.row), lastRef.rowKey)) {
    return false;
  }
  const rowCount = rowModel.getRowCount();
  for (let row = 0; row < rowCount; row += 1) {
    if (rowModel.getRow(row) !== undefined && Object.is(rowModel.getRowKey(row), lastRef.rowKey)) {
      return true;
    }
  }
  return false;
};

// 追加(1.2.0 / B-04): 行キーと列キーが同じか(activeCellFollows: 'row' で、位置だけ動いたときを同じセルとみなす)。
const isSameCellByKey = <T,>(a: GridCellRef<T> | null, b: GridCellRef<T> | null): boolean =>
  a === null || b === null ? a === b : Object.is(a.rowKey, b.rowKey) && a.columnKey === b.columnKey;

// 由来(クリック / キー操作 / handle / 表示行数の減少による詰め)を問わず、update の時点のアクティブセルを
//   セル参照へ解決し、前回と「別のセル」(isSameGridCellRef)になったときだけ通知します。
//   - 初回(マウント)は基準を記録するだけで通知しません。
//   - activeCell / rowModel / 列の参照が前回と同じなら解決もしません(毎レンダーの update を安く保つ)。
//     rowModel は行データの変化(clientSide の rows / SSRM のブロック到着)で参照が変わるため、未ロード行が
//     ロードされた / ソートで同じ座標の行が入れ替わった、といった変化もここで拾えます。
//   - 追跡はコールバックの有無に関わらず行います(後からコールバックが付いても過去の変化を通知しない)。
export const createActiveCellNotifier = <T,>(): ActiveCellNotifier<T> => {
  let lastInputs: Pick<ActiveCellNotifierArgs<T>, 'activeCell' | 'rowModel' | 'orderedColumns'> | null = null;
  let lastRef: GridCellRef<T> | null = null;
  return {
    update: (next) => {
      const prevInputs = lastInputs;
      if (
        prevInputs !== null &&
        Object.is(prevInputs.activeCell, next.activeCell) &&
        Object.is(prevInputs.rowModel, next.rowModel) &&
        Object.is(prevInputs.orderedColumns, next.orderedColumns)
      ) {
        return;
      }
      lastInputs = {
        activeCell: next.activeCell,
        rowModel: next.rowModel,
        orderedColumns: next.orderedColumns,
      };
      if (
        prevInputs !== null &&
        Object.is(prevInputs.activeCell, next.activeCell) &&
        (willFollowEditingCell(next, lastRef) || next.isRowFollowPending?.() === true)
      ) {
        return;
      }
      const current =
        next.activeCell === null
          ? null
          : resolveGridCellRef(next.rowModel, next.orderedColumns, next.activeCell);
      const changed =
        prevInputs !== null &&
        !(next.followsRow === true ? isSameCellByKey(lastRef, current) : isSameGridCellRef(lastRef, current));
      lastRef = current;
      if (changed) {
        next.onActiveCellChange?.(current);
      }
    },
  };
};