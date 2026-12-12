// 追加(非依存化 ③-17): セル / 行ヘッダー / 列ヘッダーのポインタ操作(クリック選択・ドラッグ範囲選択・
//   端 auto-scroll・タッチのタップ確定 / ダブルタップ・Shift+クリックの複数ソート)のコントローラです
//   (React 非依存。旧 hooks/useGridPointerInteractions の本体を移設)。
//   - window の pointermove / pointerup / pointercancel は最初の update で付け、dispose で外します
//     (仮想化 DOM 上のドラッグは要素直付けにしない作法。CLAUDE.md 参照)。
//   - 範囲選択ドラッグ中(dragState.type === 'selection')だけ端 auto-scroll の rAF ループを回します
//     (update で dragState の遷移を検出して開始 / 停止)。ガター行選択ドラッグは別ループ。
//   - 引数の ref(スクロール要素 / ポインタ位置 / rAF id / ダブルクリックのコールバック)は本体と共有する
//     latest-ref のため { current } の構造的型で受けます。イベントも構造的型(React 合成イベントを
//     そのまま渡せます)。
import { gridActions, type GridUiAction } from '../model/gridActions';
import type { CellCoord, GridColumn, GridUiState } from '../model/gridTypes.unbound';
import { nextSortEntries } from '../logic/sorting';
import { readLiveUiState } from './liveUiState';
import { isSyntheticColumnKey } from '../logic/detailRow';
import { mayHaveEditorType } from '../logic/columnEditor';
import {
  clamp,
  findLogicalIndexFromPaneOffset,
  type GridPaneLayout,
} from '../logic/geometry';
import { clientYToRowIndex, type RowMetrics } from '../logic/verticalGeometry';
import { resolveElementScale } from '../logic/elementScale';
import {
  AUTO_SCROLL_ACTIVATION_DISTANCE,
  AUTO_SCROLL_EDGE_THRESHOLD,
  AUTO_SCROLL_STEP,
  clampClientYAboveFooter,
  clampClientYBelowHeader,
  computeNextScrollPosition,
  hasPointerLeftActivationRadius,
  resolveAutoScrollAxisDirection,
  resolveTopAutoScrollStart,
  resolveScrollContentBox,
} from '../logic/autoScrollGeometry';

// タッチのタップ確定: pointerdown から pointerup までの許容移動量(px)と、ダブルタップ判定の間隔(ms)。
export const TOUCH_TAP_SLOP_PX = 10;
export const TOUCH_DOUBLE_TAP_MS = 300;

type MutableRef<V> = { current: V };
type ReadonlyRef<V> = { readonly current: V };

export type GridPointerEventLike = {
  button: number;
  pointerType: string;
  pointerId: number;
  clientX: number;
  clientY: number;
  shiftKey: boolean;
  // 追加(1.19.0 / 複数の範囲): Ctrl / ⌘ で範囲を足す(multiRangeSelection の表だけ。addsSelectionRange が読む)。
  ctrlKey?: boolean | undefined;
  metaKey?: boolean | undefined;
  preventDefault: () => void;
};

type PendingTouchTap = {
  pointerId: number;
  x: number;
  y: number;
  target:
    | { kind: 'cell'; cell: CellCoord }
    | { kind: 'row'; rowIndex: number }
    // 変更(1.6.0 / 列見出しの多段化): lastColIndex = 列のグループの見出し(最初の列から最後の列までを選ぶ)。
    | { kind: 'col'; colIndex: number; lastColIndex?: number };
};

export type PointerInteractionsArgs<T> = {
  gridRootRef: ReadonlyRef<HTMLElement | null>;
  bodyScrollRef: ReadonlyRef<HTMLElement | null>;
  scrollContainerRef: ReadonlyRef<HTMLElement | null>;
  leftPaneScrollRef: ReadonlyRef<HTMLElement | null>;
  rightPaneScrollRef: ReadonlyRef<HTMLElement | null>;
  // 本体と共有する最新ポインタ位置 / auto-scroll の rAF id。
  pointerClientRef: MutableRef<{ x: number; y: number } | null>;
  autoScrollFrameRef: MutableRef<number | null>;
  uiState: GridUiState;
  // 追加(Solid 版 段階 0-1): イベントの時点の状態(store の getState。controllers/liveUiState)。省略は uiState。
  getUiState?: (() => GridUiState) | undefined;
  dispatch: (action: GridUiAction) => void;
  enableRangeSelection: boolean;
  enableSorting: boolean;
  orderedColumns: GridColumn<T>[];
  // 追加(段階 2 の確かめ直し S-N3): 最初のデータのセル(ラベル行と操作用の合成列を飛ばす)。アクティブセルが無いときに行番号 /
  //   列見出しを押したときのアクティブセルの列 / 行に使います(これまでは 0 で、枠が展開トグル列やラベル行に乗っていた)。
  resolveFirstDataCell?: () => CellCoord;
  filteredRowsLength: number;
  visibleColumnsLength: number;
  paneLayout: GridPaneLayout<T>;
  leftLeadingWidth: number;
  centerLeadingWidth: number;
  rightLeadingWidth: number;
  headerHeight: number;
  // 追加(合計行 3A): 下端に固定する行(合計行)の高さ。端の自動スクロールの下の帯をその上端へ寄せ、ヒットテストは
  //   合計行の上を本体の見えている最後の行として扱います。既定 0(従来どおり)。
  footerHeight?: number;
  // 追加(1.1.0 / 固定行): 上端に固定する高さ(列見出し + 上の固定行)。上の固定行があるときだけ渡します(既定 0 = 従来どおり)。
  //   ヒットテストは固定行の上を本体の見えている最初の行として扱い、上の自動スクロールの帯を本体の行が見え始める位置まで広げます。
  stickyTopHeight?: number;
  rowMetrics: RowMetrics;
  verticalScaleFactor: number;
  setHoveredRowIndex: (value: number | null) => void;
  setHoveredColumnIndex: (value: number | null) => void;
  enableRowHover: boolean;
  enableColumnHeaderHover: boolean;
  // 追加(motion-5 / M-6): 本体セルのホバーで列もホバー扱いにする(hoverHighlight='cross')。既定 false(ヘッダー
  //   3 ペインが列をまたぐたびに再レンダーされるため、クロスヘアのときだけ)。
  enableColumnHover?: boolean;
  enableRowSelection: boolean;
  onGutterRowSelect: (viewIndex: number, opts: { shiftKey: boolean }) => void;
  onGutterRowSelectDrag: (viewIndex: number) => void;
  // 変更(G-1): ダブルクリック元のイベント(mouse = dblclick / touch = ダブルタップを離した pointerup)も渡します
  //   (onCellDoubleClick の params.event)。
  onCellDoubleClickRef: ReadonlyRef<(cell: CellCoord, event: MouseEvent) => void>;
  // 追加(1.4.1 / 2026-11-09 実アプリの総点検 AP-11): セル・行番号・列見出しを押してフォーカスをルートへ移した直後に呼びます
  //   (core editController の endEditLeftOpen。開いたままの custom エディタの編集を終える)。省略は何もしない。
  endEditLeftOpen?: (() => void) | undefined;
  // 追加(1.19.0 / 複数の範囲): 押したイベントが範囲を足す操作か(Windows / Linux は Ctrl、Mac は ⌘)。multiRangeSelection の表だけ
  //   渡します(無い = 範囲は 1 つ = 今までどおり)。渡したときは Shift で広げても足した範囲を残します。
  addsSelectionRange?: ((event: GridPointerEventLike) => 'add' | 'menu' | undefined) | undefined;
};

export type PointerInteractionsController<T> = {
  update: (args: PointerInteractionsArgs<T>) => void;
  // 追加(フィルハンドル 1A): クライアント座標 → セル座標(3 ペインのヒットテスト。表が空なら null)。
  getCellCoordFromClientPoint: (clientX: number, clientY: number) => CellCoord | null;
  updateSelectionFromPointer: (clientX: number, clientY: number) => void;
  handleCellPointerDown: (cell: CellCoord, event: GridPointerEventLike) => void;
  handleCellDoubleClick: (cell: CellCoord, event: MouseEvent) => void;
  handleCellPointerEnter: (cell: CellCoord, event: GridPointerEventLike) => void;
  handleNativeDragStart: (event: { preventDefault: () => void }) => void;
  handleRowHeaderPointerDown: (rowIndex: number, event: GridPointerEventLike) => void;
  handleRowHeaderPointerEnter: (rowIndex: number, event: GridPointerEventLike) => void;
  handleColumnHeaderPointerDown: (colIndex: number, event: GridPointerEventLike) => void;
  handleColumnHeaderPointerEnter: (colIndex: number, event: GridPointerEventLike) => void;
  // 追加(1.6.0 / 列見出しの多段化): 列のグループの見出し(中の列 firstCol〜lastCol を選ぶ。Shift で今の列の選択から広げる)。
  handleColumnGroupHeaderPointerDown: (firstCol: number, lastCol: number, event: GridPointerEventLike) => void;
  dispose: () => void;
};

export const createPointerInteractionsController = <T,>(): PointerInteractionsController<T> => {
  let args: PointerInteractionsArgs<T> | null = null;
  let listenersAttached = false;
  let rowSelectionDragging = false;
  let pendingTouchTap: PendingTouchTap | null = null;
  let lastTouchTap: { cell: CellCoord; time: number } | null = null;
  let lastPointerType = 'mouse';
  let gutterAutoScrollFrame: number | null = null;
  let autoScrollOrigin: { x: number; y: number } | null = null;
  let autoScrollArmed = false;
  let selectionAutoScrollActive = false;

  // 変更(Solid 版 段階 0-1): 状態はイベントの時点の store から読みます(getUiState が無いときは update で受けた値)。
  const dragState = () => (args === null ? null : readLiveUiState(args).dragState ?? null);
  // 追加(1.0.1 / AP-29): 列幅のドラッグの倍率(ドラッグの始めの dragState ごとに 1 回測る。pointermove ごとにレイアウトを読まない)。
  let resizeScale: { drag: object; x: number } | null = null;

  // 追加(合計行 3A): 合計行の上のポインタは、本体の見えている最後の位置として扱います(合計行が無ければそのまま)。
  //   変更(1.1.0 / 固定行): 上の固定行の上のポインタは、本体の見えている最初の位置として扱います(固定行が無ければそのまま)。
  const clampFooterClientY = (clientY: number): number => {
    const footerHeight = args?.footerHeight ?? 0;
    const stickyTopHeight = args?.stickyTopHeight ?? 0;
    const scrollElement = args?.scrollContainerRef.current ?? null;
    if ((footerHeight <= 0 && stickyTopHeight <= 0) || !scrollElement) {
      return clientY;
    }
    const rect = scrollElement.getBoundingClientRect();
    // 変更(1.0.1 / AP-29): 祖先の transform: scale() の中では、レイアウトの px を画面の px へ直して比べます。
    const scale = resolveElementScale(scrollElement, rect);
    return clampClientYBelowHeader(
      clampClientYAboveFooter(
        clientY,
        rect.top + (scrollElement.clientTop + scrollElement.clientHeight) * scale.y,
        footerHeight * scale.y,
      ),
      rect.top + scrollElement.clientTop * scale.y,
      stickyTopHeight * scale.y,
    );
  };

  // クライアント座標 → セル座標(3 ペインのヒットテスト。行は縦ジオメトリへ委譲)。
  const getCellCoordFromClientPoint = (clientX: number, clientY: number): CellCoord | null => {
    if (args === null) {
      return null;
    }
    const {
      bodyScrollRef,
      scrollContainerRef,
      leftPaneScrollRef,
      rightPaneScrollRef,
      filteredRowsLength,
      visibleColumnsLength,
      paneLayout,
      leftLeadingWidth,
      centerLeadingWidth,
      rightLeadingWidth,
      headerHeight,
      rowMetrics,
      verticalScaleFactor,
    } = args;
    const centerEl = bodyScrollRef.current;
    if (!centerEl || filteredRowsLength === 0 || visibleColumnsLength === 0) {
      return null;
    }
    const centerRect = centerEl.getBoundingClientRect();
    // 追加(1.0.1 / 2026-11-09 実アプリの総点検 AP-29): 祖先の transform: scale() の倍率で、画面の px をレイアウトの px へ戻す
    //   (ペインの中の位置は倍率で縮んでいるため。倍率 1 のときは今までどおり)。
    const scale = resolveElementScale(centerEl, centerRect);
    const y = centerEl.scrollTop + (clampFooterClientY(clientY) - centerRect.top) / scale.y - headerHeight;
    const row = clientYToRowIndex(
      y,
      scrollContainerRef.current?.scrollTop ?? 0,
      verticalScaleFactor,
      rowMetrics,
    );

    let col: number | null = null;
    const leftEl = leftPaneScrollRef.current;
    if (col === null && leftEl && paneLayout.left.entries.length > 0) {
      const leftRect = leftEl.getBoundingClientRect();
      if (clientX < leftRect.right) {
        const localX = (clientX - leftRect.left) / scale.x - leftLeadingWidth;
        col = findLogicalIndexFromPaneOffset(paneLayout.left, localX);
      }
    }
    const rightEl = rightPaneScrollRef.current;
    if (col === null && rightEl && paneLayout.right.entries.length > 0) {
      const rightRect = rightEl.getBoundingClientRect();
      if (clientX >= rightRect.left) {
        const localX = (clientX - rightRect.left) / scale.x - rightLeadingWidth;
        col = findLogicalIndexFromPaneOffset(paneLayout.right, localX);
      }
    }
    if (col === null && paneLayout.center.entries.length > 0) {
      // 変更(段階 2 DU-22): 行ヘッダーだけの左ペインの上は、その右端(見えている先頭の列)として扱います(横にスクロール
      //   した表で、行ヘッダーの下に隠れた列を拾わない)。左ペインは sticky; left: 0 なので右端は左端 + 行ヘッダーの幅。
      const visibleClientX =
        leftEl && paneLayout.left.entries.length === 0
          ? Math.max(clientX, leftEl.getBoundingClientRect().left + leftLeadingWidth * scale.x)
          : clientX;
      const localX = centerEl.scrollLeft + (visibleClientX - centerRect.left) / scale.x - centerLeadingWidth;
      col = findLogicalIndexFromPaneOffset(paneLayout.center, Math.max(localX, 0));
    }
    if (col === null) {
      return null;
    }
    return { row, col: clamp(col, 0, visibleColumnsLength - 1) };
  };

  // 追加(1.6.0 のレビュー): 列のグループの見出しを押して始めた列の選択(押したまま動かしても、グループの列は選んだままにする。
  //   これまでは動かすとポインタの下の 1 列まで縮んでいた)。lo..hi = グループの列、fixedAnchor = Shift で広げたときの起点
  //   (null = グループだけを選んだ = 起点はグループの外へ出た側と反対の端)。マウスで押したときだけ。
  let columnGroupSpan: { lo: number; hi: number; anchor: number; fixedAnchor: number | null } | null = null;
  // 追加(1.6.0 の実アプリの点検 G1-02): 最後に見出しを押して(Shift なしで)選んだグループの列。Shift で広げるとき、今の列の
  //   選択がこのグループを含み起点がその中にあれば、起点をこのグループ丸ごとにします。
  let columnGroupAnchorBlock: { lo: number; hi: number } | null = null;

  const updateColumnSelectionTo = (col: number) => {
    if (args === null) {
      return;
    }
    const span = columnGroupSpan;
    if (span === null) {
      args.dispatch(gridActions.updateColumnSelection(col));
      return;
    }
    const inGroup = col >= span.lo && col <= span.hi;
    if (span.fixedAnchor !== null) {
      const anchor = span.fixedAnchor;
      const farEnd = Math.abs(span.hi - anchor) >= Math.abs(span.lo - anchor) ? span.hi : span.lo;
      args.dispatch(gridActions.updateColumnSelection(inGroup ? farEnd : col));
      return;
    }
    // グループの外へ出たら、出た側と反対の端を起点にしてグループを含めたまま広げます(中へ戻ればグループだけ)。
    const anchor = col < span.lo ? span.hi : span.lo;
    if (anchor !== span.anchor) {
      span.anchor = anchor;
      args.dispatch(gridActions.startColumnSelection(anchor, args.resolveFirstDataCell?.().row));
    }
    args.dispatch(gridActions.updateColumnSelection(col < span.lo ? col : Math.max(span.hi, col)));
  };

  const updateSelectionFromPointer = (clientX: number, clientY: number) => {
    const current = dragState();
    if (args === null || !current || current.type !== 'selection') {
      return;
    }
    const cell = getCellCoordFromClientPoint(clientX, clientY);
    if (!cell) {
      return;
    }
    if (current.selectionKind === 'cell') {
      args.dispatch(gridActions.updateSelection(cell));
      return;
    }
    if (current.selectionKind === 'row') {
      args.dispatch(gridActions.updateRowSelection(cell.row));
      return;
    }
    if (current.selectionKind === 'col') {
      updateColumnSelectionTo(cell.col);
    }
  };

  // タッチのタップ確定(pointerup 時)。同一セルの連続タップはダブルクリック相当。
  const commitTouchTap = (pending: PendingTouchTap, event: PointerEvent) => {
    const time = event.timeStamp;
    if (args === null) {
      return;
    }
    const {
      gridRootRef,
      dispatch,
      enableRangeSelection,
      enableRowSelection,
      onGutterRowSelect,
      onCellDoubleClickRef,
      resolveFirstDataCell,
    } = args;
    gridRootRef.current?.focus({ preventScroll: true });
    // 追加(1.4.1 / AP-11): タップでも、開いたままの custom エディタの編集を終えます(マウスの beginPointerDown と同じ)。
    args.endEditLeftOpen?.();
    const { target } = pending;
    if (target.kind === 'cell') {
      const last = lastTouchTap;
      if (
        last &&
        last.cell.row === target.cell.row &&
        last.cell.col === target.cell.col &&
        time - last.time < TOUCH_DOUBLE_TAP_MS
      ) {
        lastTouchTap = null;
        onCellDoubleClickRef.current(target.cell, event);
        return;
      }
      lastTouchTap = { cell: target.cell, time };
      dispatch(gridActions.activateCell(target.cell));
      if (enableRangeSelection) {
        dispatch(gridActions.startSelection(target.cell));
        dispatch(gridActions.endSelection());
      }
      return;
    }
    lastTouchTap = null;
    if (target.kind === 'row') {
      if (enableRowSelection) {
        onGutterRowSelect(target.rowIndex, { shiftKey: false });
        return;
      }
      dispatch(gridActions.startRowSelection(target.rowIndex, resolveFirstDataCell?.().col));
      dispatch(gridActions.endSelection());
      return;
    }
    dispatch(gridActions.startColumnSelection(target.colIndex, resolveFirstDataCell?.().row));
    if (target.lastColIndex !== undefined) {
      dispatch(gridActions.updateColumnSelection(target.lastColIndex));
    }
    dispatch(gridActions.endSelection());
  };

  const endAllDrags = () => {
    if (args === null) {
      return;
    }
    rowSelectionDragging = false;
    columnGroupSpan = null;
    args.dispatch(gridActions.endSelection());
    args.dispatch(gridActions.endColumnResize());
  };

  const handleWindowPointerMove = (event: PointerEvent) => {
    if (args === null) {
      return;
    }
    args.pointerClientRef.current = { x: event.clientX, y: event.clientY };
    const drag = dragState();
    if (drag?.type === 'columnResize') {
      // 変更(1.0.1 / AP-29): 祖先の transform: scale() の中では、動かした量(画面の px)を倍率で割って列幅(レイアウトの px)に
      //   します(倍率 0.8 では 100px 引いても 80px しか広がらなかった)。倍率はドラッグの始めに 1 回だけ測ります。
      if (resizeScale === null || resizeScale.drag !== drag) {
        resizeScale = { drag, x: resolveElementScale(args.scrollContainerRef.current).x };
      }
      const clientX =
        resizeScale.x === 1 ? event.clientX : drag.startX + (event.clientX - drag.startX) / resizeScale.x;
      args.dispatch(gridActions.updateColumnResize(clientX));
    }
  };
  const handleWindowPointerUp = (event: PointerEvent) => {
    const pending = pendingTouchTap;
    if (pending) {
      pendingTouchTap = null;
      if (
        event.pointerId === pending.pointerId &&
        Math.abs(event.clientX - pending.x) < TOUCH_TAP_SLOP_PX &&
        Math.abs(event.clientY - pending.y) < TOUCH_TAP_SLOP_PX
      ) {
        commitTouchTap(pending, event);
      }
    }
    endAllDrags();
  };
  const handleWindowPointerCancel = () => {
    pendingTouchTap = null;
    endAllDrags();
  };

  const attachListeners = () => {
    if (listenersAttached) {
      return;
    }
    listenersAttached = true;
    window.addEventListener('pointermove', handleWindowPointerMove);
    window.addEventListener('pointerup', handleWindowPointerUp);
    window.addEventListener('pointercancel', handleWindowPointerCancel);
  };
  const detachListeners = () => {
    if (!listenersAttached) {
      return;
    }
    listenersAttached = false;
    window.removeEventListener('pointermove', handleWindowPointerMove);
    window.removeEventListener('pointerup', handleWindowPointerUp);
    window.removeEventListener('pointercancel', handleWindowPointerCancel);
  };

  // 範囲選択ドラッグ中の端 auto-scroll(rAF ループ。押下位置から一定距離動くまで armed しない)。
  const stopSelectionAutoScroll = () => {
    selectionAutoScrollActive = false;
    if (args !== null && args.autoScrollFrameRef.current !== null) {
      cancelAnimationFrame(args.autoScrollFrameRef.current);
      args.autoScrollFrameRef.current = null;
    }
  };
  const selectionAutoScrollTick = () => {
    if (args === null || !selectionAutoScrollActive) {
      return;
    }
    const { scrollContainerRef, pointerClientRef, autoScrollFrameRef } = args;
    const scrollElement = scrollContainerRef.current;
    const pointer = pointerClientRef.current;
    if (!scrollElement || !pointer) {
      autoScrollFrameRef.current = requestAnimationFrame(selectionAutoScrollTick);
      return;
    }
    if (!autoScrollArmed) {
      const origin = autoScrollOrigin;
      if (origin && !hasPointerLeftActivationRadius(origin, pointer, AUTO_SCROLL_ACTIVATION_DISTANCE)) {
        autoScrollFrameRef.current = requestAnimationFrame(selectionAutoScrollTick);
        return;
      }
      autoScrollArmed = true;
    }
    const rect = scrollElement.getBoundingClientRect();
    const scale = resolveElementScale(scrollElement, rect);
    const contentBox = resolveScrollContentBox({
      rectLeft: rect.left,
      rectTop: rect.top,
      clientLeft: scrollElement.clientLeft,
      clientTop: scrollElement.clientTop,
      clientWidth: scrollElement.clientWidth,
      clientHeight: scrollElement.clientHeight,
      scale,
    });
    const current = dragState();
    const isColumnSelection = current?.type === 'selection' && current.selectionKind === 'col';
    const isRowSelection = current?.type === 'selection' && current.selectionKind === 'row';
    // 変更(合計行 3A): 下の帯は合計行の上端から(既定 footerHeight 0 = 従来どおり)。
    //   変更(1.1.0 / 固定行): 上の固定行があるときは、上の帯を本体の行が見え始める位置まで広げます。
    const verticalDirection = isColumnSelection
      ? 0
      : resolveAutoScrollAxisDirection(
          pointer.y,
          resolveTopAutoScrollStart(contentBox.top, (args.stickyTopHeight ?? 0) * scale.y, AUTO_SCROLL_EDGE_THRESHOLD),
          contentBox.bottom - (args.footerHeight ?? 0),
          AUTO_SCROLL_EDGE_THRESHOLD,
        );
    const horizontalDirection = isRowSelection
      ? 0
      : resolveAutoScrollAxisDirection(pointer.x, contentBox.left, contentBox.right, AUTO_SCROLL_EDGE_THRESHOLD);
    const nextScrollTop = computeNextScrollPosition(
      scrollElement.scrollTop,
      verticalDirection,
      AUTO_SCROLL_STEP,
      scrollElement.scrollHeight - scrollElement.clientHeight,
    );
    const nextScrollLeft = computeNextScrollPosition(
      scrollElement.scrollLeft,
      horizontalDirection,
      AUTO_SCROLL_STEP,
      scrollElement.scrollWidth - scrollElement.clientWidth,
    );
    if (nextScrollTop !== scrollElement.scrollTop || nextScrollLeft !== scrollElement.scrollLeft) {
      scrollElement.scrollTo({ top: nextScrollTop, left: nextScrollLeft, behavior: 'auto' });
      updateSelectionFromPointer(pointer.x, pointer.y);
    }
    autoScrollFrameRef.current = requestAnimationFrame(selectionAutoScrollTick);
  };
  const syncSelectionAutoScroll = () => {
    const active = dragState()?.type === 'selection';
    if (active && !selectionAutoScrollActive) {
      selectionAutoScrollActive = true;
      if (args !== null) {
        args.autoScrollFrameRef.current = requestAnimationFrame(selectionAutoScrollTick);
      }
    } else if (!active && selectionAutoScrollActive) {
      stopSelectionAutoScroll();
    }
  };

  // ガター行選択ドラッグ中の縦 auto-scroll(別ループ。行選択ドラッグが終わると自己停止)。
  const startGutterRowSelectionAutoScroll = () => {
    if (gutterAutoScrollFrame !== null) {
      return;
    }
    const tick = () => {
      if (!rowSelectionDragging || args === null) {
        gutterAutoScrollFrame = null;
        return;
      }
      const { scrollContainerRef, pointerClientRef, onGutterRowSelectDrag } = args;
      const scrollElement = scrollContainerRef.current;
      const pointer = pointerClientRef.current;
      if (!scrollElement || !pointer) {
        gutterAutoScrollFrame = requestAnimationFrame(tick);
        return;
      }
      if (!autoScrollArmed) {
        const origin = autoScrollOrigin;
        if (origin && !hasPointerLeftActivationRadius(origin, pointer, AUTO_SCROLL_ACTIVATION_DISTANCE)) {
          gutterAutoScrollFrame = requestAnimationFrame(tick);
          return;
        }
        autoScrollArmed = true;
      }
      const rect = scrollElement.getBoundingClientRect();
      const scale = resolveElementScale(scrollElement, rect);
      const contentBox = resolveScrollContentBox({
        rectLeft: rect.left,
        rectTop: rect.top,
        clientLeft: scrollElement.clientLeft,
        clientTop: scrollElement.clientTop,
        clientWidth: scrollElement.clientWidth,
        clientHeight: scrollElement.clientHeight,
        scale,
      });
      const verticalDirection = resolveAutoScrollAxisDirection(
        pointer.y,
        resolveTopAutoScrollStart(contentBox.top, (args.stickyTopHeight ?? 0) * scale.y, AUTO_SCROLL_EDGE_THRESHOLD),
        contentBox.bottom - (args.footerHeight ?? 0),
        AUTO_SCROLL_EDGE_THRESHOLD,
      );
      const nextScrollTop = computeNextScrollPosition(
        scrollElement.scrollTop,
        verticalDirection,
        AUTO_SCROLL_STEP,
        scrollElement.scrollHeight - scrollElement.clientHeight,
      );
      if (nextScrollTop !== scrollElement.scrollTop) {
        scrollElement.scrollTo({ top: nextScrollTop, left: scrollElement.scrollLeft, behavior: 'auto' });
        const cell = getCellCoordFromClientPoint(pointer.x, pointer.y);
        if (cell) {
          onGutterRowSelectDrag(cell.row);
        }
      }
      gutterAutoScrollFrame = requestAnimationFrame(tick);
    };
    gutterAutoScrollFrame = requestAnimationFrame(tick);
  };

  // pointerdown 共通の前処理(主ボタンのみ / タッチはタップ保留 / フォーカスとポインタ位置の記録)。
  //   戻り値 false = 以降の処理を行わない。
  const beginPointerDown = (event: GridPointerEventLike, target: PendingTouchTap['target']): boolean => {
    event.preventDefault();
    // 追加(1.19.0 / 複数の範囲): Mac の Ctrl + クリック('menu')は右クリックと同じく選択を変えません(範囲を足せる表だけ。
    //   足した範囲を外してからメニューが開くと、メニューの操作が押したセルだけに効いていた)。
    if (args === null || event.button !== 0 || args.addsSelectionRange?.(event) === 'menu') {
      return false;
    }
    // 追加(1.4.1 / AP-11 のレビュー): custom エディタで編集中のセルそのもの(エディタの中身が覆わない余白)を押したときは
    //   何もしません(フォーカスもエディタに残す。押しただけで編集を終えて打ちかけを捨てない)。
    // 変更(1.11.0 / 行ごとのエディタ): editorForRow のある列も同じにします(組み込みのエディタは入力欄がセルを覆うので、セルそのものを
    //   押せるのは custom エディタのときだけ)。
    const editing = readLiveUiState(args).editingCell;
    if (
      target.kind === 'cell' &&
      editing !== null &&
      editing.row === target.cell.row &&
      editing.col === target.cell.col &&
      mayHaveEditorType(args.orderedColumns[editing.col] ?? {}, 'custom')
    ) {
      return false;
    }
    lastPointerType = event.pointerType;
    if (event.pointerType === 'touch') {
      pendingTouchTap = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, target };
      return false;
    }
    columnGroupSpan = null;
    args.gridRootRef.current?.focus({ preventScroll: true });
    // 追加(1.4.1 / AP-11): フォーカスを移した(エディタの blur の確定は済んだ)後も custom エディタが開いていれば終えます。
    args.endEditLeftOpen?.();
    args.pointerClientRef.current = { x: event.clientX, y: event.clientY };
    autoScrollOrigin = { x: event.clientX, y: event.clientY };
    autoScrollArmed = false;
    return true;
  };

  // 追加(1.19.0 / 複数の範囲): 範囲を足すか('add')・Shift で最後の範囲を広げるときに足した範囲を残すか('keep')。範囲を足せない表
  //   (addsSelectionRange が無い)では undefined = 今までどおり。
  const addsRange = (event: GridPointerEventLike): 'add' | undefined =>
    args?.addsSelectionRange?.(event) === 'add' ? 'add' : undefined;
  const keepsRanges = (): 'keep' | undefined => (args?.addsSelectionRange ? 'keep' : undefined);

  const handleCellPointerDown = (cell: CellCoord, event: GridPointerEventLike) => {
    if (!beginPointerDown(event, { kind: 'cell', cell }) || args === null) {
      return;
    }
    // 追加(dogfood DU-15): Shift+クリックは、今の範囲の起点(無ければアクティブセル)から押したセルまでを選びます
    //   (起点からそのセルまでドラッグしたのと同じ。そのまま動かせば範囲が広がる。Shift+矢印と同じ起点)。
    //   これまでは Shift を見ず、押したセルだけの選択になっていました。
    if (event.shiftKey && args.enableRangeSelection) {
      const { selection, activeCell } = readLiveUiState(args);
      const anchor = selection?.type === 'cell' ? selection.range.start : activeCell;
      if (anchor) {
        args.dispatch(gridActions.startSelection(anchor, keepsRanges()));
        args.dispatch(gridActions.updateSelection(cell));
        return;
      }
    }
    args.dispatch(gridActions.activateCell(cell));
    if (args.enableRangeSelection) {
      args.dispatch(gridActions.startSelection(cell, addsRange(event)));
    }
  };

  const handleCellPointerEnter = (cell: CellCoord, event: GridPointerEventLike) => {
    if (args === null) {
      return;
    }
    if (args.enableRowHover) {
      args.setHoveredRowIndex(cell.row);
    }
    // 追加(motion-5 / M-6): クロスヘアでは本体セルの列もホバー列にする(列ヘッダー / 列の帯の描画元)。
    if (args.enableColumnHover) {
      args.setHoveredColumnIndex(cell.col);
    }
    if (!args.enableRangeSelection) {
      return;
    }
    const current = dragState();
    if (current?.type !== 'selection' || current.selectionKind !== 'cell') {
      return;
    }
    args.pointerClientRef.current = { x: event.clientX, y: event.clientY };
    args.dispatch(gridActions.updateSelection(cell));
  };

  const handleRowHeaderPointerDown = (rowIndex: number, event: GridPointerEventLike) => {
    if (!beginPointerDown(event, { kind: 'row', rowIndex }) || args === null) {
      return;
    }
    if (args.enableRowSelection) {
      rowSelectionDragging = true;
      args.onGutterRowSelect(rowIndex, { shiftKey: event.shiftKey });
      startGutterRowSelectionAutoScroll();
      return;
    }
    // 追加(段階 2 の確かめ直し): Shift+クリックは、今の行の範囲の起点(無ければアクティブセルの行)から押した行までを選びます
    //   (起点からドラッグしたのと同じ。セルの Shift+クリック = DU-15 と同じ考え方)。これまでは押した行だけでした。
    if (event.shiftKey) {
      const { selection, activeCell } = readLiveUiState(args);
      const anchorRow = selection?.type === 'row' ? selection.startRow : activeCell?.row;
      if (anchorRow !== undefined) {
        args.dispatch(gridActions.startRowSelection(anchorRow, args.resolveFirstDataCell?.().col, keepsRanges()));
        args.dispatch(gridActions.updateRowSelection(rowIndex));
        return;
      }
    }
    args.dispatch(
      gridActions.startRowSelection(rowIndex, args.resolveFirstDataCell?.().col, event.shiftKey ? undefined : addsRange(event)),
    );
  };

  const handleRowHeaderPointerEnter = (rowIndex: number, event: GridPointerEventLike) => {
    if (args === null) {
      return;
    }
    if (args.enableRowHover) {
      args.setHoveredRowIndex(rowIndex);
    }
    if (rowSelectionDragging) {
      args.pointerClientRef.current = { x: event.clientX, y: event.clientY };
      args.onGutterRowSelectDrag(rowIndex);
      return;
    }
    const current = dragState();
    if (current?.type !== 'selection' || current.selectionKind !== 'row') {
      return;
    }
    args.pointerClientRef.current = { x: event.clientX, y: event.clientY };
    args.dispatch(gridActions.updateRowSelection(rowIndex));
  };

  const handleColumnHeaderPointerDown = (colIndex: number, event: GridPointerEventLike) => {
    if (!beginPointerDown(event, { kind: 'col', colIndex }) || args === null) {
      return;
    }
    // Shift+クリックは複数ソートのトグル(合成列は対象外)。
    if (event.shiftKey && args.enableSorting) {
      const column = args.orderedColumns[colIndex];
      if (column && !isSyntheticColumnKey(column.key)) {
        const current = readLiveUiState(args).sort;
        const existingDir = current.find((entry) => entry.columnKey === column.key)?.direction;
        const direction: 'asc' | 'desc' = existingDir ? 'desc' : 'asc';
        const next = nextSortEntries(current, column.key, direction, true);
        args.dispatch(next.length === 0 ? gridActions.clearSort() : gridActions.setSort(next));
      }
      return;
    }
    // 変更(1.19.0 / 複数の範囲): Ctrl / ⌘ + Shift も Shift の道(並べ替えの無い表では今までどおり押した列だけ)で、範囲は足しません。
    args.dispatch(
      gridActions.startColumnSelection(colIndex, args.resolveFirstDataCell?.().row, event.shiftKey ? undefined : addsRange(event)),
    );
  };

  const handleColumnGroupHeaderPointerDown = (firstCol: number, lastCol: number, event: GridPointerEventLike) => {
    if (!beginPointerDown(event, { kind: 'col', colIndex: firstCol, lastColIndex: lastCol }) || args === null) {
      return;
    }
    // Shift+クリックは、今の選択の起点からこのグループの遠い方の端まで(選択もアクティブセルも無ければグループだけ)。
    //   変更(1.6.0 の実アプリの点検 G1-02): 起点がグループの見出しで選んだグループなら、そのグループを丸ごと残します(左へ
    //   広げると起点のグループの残りの列が抜けていた)。セルの選択・アクティブセルからも、その列を起点に列の選択で広げます
    //   (これまではグループだけを選び直していた)。
    const { selection, activeCell } = readLiveUiState(args);
    const cellAnchor = selection?.type === 'cell' ? selection.range.start.col : (activeCell?.col ?? null);
    if (event.shiftKey && (selection?.type === 'col' || cellAnchor !== null)) {
      let anchorLo: number;
      let anchorHi: number;
      const block = columnGroupAnchorBlock;
      if (selection?.type === 'col') {
        const selectedLo = Math.min(selection.startCol, selection.endCol);
        const selectedHi = Math.max(selection.startCol, selection.endCol);
        const keepsBlock =
          block !== null &&
          selectedLo <= block.lo &&
          block.hi <= selectedHi &&
          selection.startCol >= block.lo &&
          selection.startCol <= block.hi;
        anchorLo = keepsBlock ? block.lo : selection.startCol;
        anchorHi = keepsBlock ? block.hi : selection.startCol;
      } else {
        columnGroupAnchorBlock = null;
        anchorLo = cellAnchor ?? firstCol;
        anchorHi = anchorLo;
      }
      const leftward = firstCol < anchorLo;
      const start = leftward ? Math.max(anchorHi, lastCol) : Math.min(anchorLo, firstCol);
      const end = leftward ? firstCol : Math.max(anchorHi, lastCol);
      columnGroupSpan = { lo: firstCol, hi: lastCol, anchor: start, fixedAnchor: start };
      args.dispatch(gridActions.startColumnSelection(start, args.resolveFirstDataCell?.().row, keepsRanges()));
      args.dispatch(gridActions.updateColumnSelection(end));
      return;
    }
    columnGroupAnchorBlock = { lo: firstCol, hi: lastCol };
    columnGroupSpan = { lo: firstCol, hi: lastCol, anchor: firstCol, fixedAnchor: null };
    args.dispatch(gridActions.startColumnSelection(firstCol, args.resolveFirstDataCell?.().row, addsRange(event)));
    args.dispatch(gridActions.updateColumnSelection(lastCol));
  };

  const handleColumnHeaderPointerEnter = (colIndex: number, event: GridPointerEventLike) => {
    if (args === null) {
      return;
    }
    args.setHoveredRowIndex(null);
    if (args.enableColumnHeaderHover) {
      args.setHoveredColumnIndex(colIndex);
    }
    const current = dragState();
    if (current?.type !== 'selection' || current.selectionKind !== 'col') {
      return;
    }
    args.pointerClientRef.current = { x: event.clientX, y: event.clientY };
    updateColumnSelectionTo(colIndex);
  };

  const handleCellDoubleClick = (cell: CellCoord, event: MouseEvent) => {
    // タッチ由来の native dblclick は無視(タップ確定側でダブルタップを処理済み)。
    if (lastPointerType === 'touch' || args === null) {
      return;
    }
    args.onCellDoubleClickRef.current(cell, event);
  };

  return {
    update: (next) => {
      args = next;
      attachListeners();
      syncSelectionAutoScroll();
    },
    getCellCoordFromClientPoint,
    updateSelectionFromPointer,
    handleCellPointerDown,
    handleCellDoubleClick,
    handleCellPointerEnter,
    handleNativeDragStart: (event) => {
      event.preventDefault();
    },
    handleRowHeaderPointerDown,
    handleRowHeaderPointerEnter,
    handleColumnHeaderPointerDown,
    handleColumnHeaderPointerEnter,
    handleColumnGroupHeaderPointerDown,
    dispose: () => {
      detachListeners();
      stopSelectionAutoScroll();
      if (gutterAutoScrollFrame !== null) {
        cancelAnimationFrame(gutterAutoScrollFrame);
        gutterAutoScrollFrame = null;
      }
    },
  };
};