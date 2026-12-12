// Solid 2.0 版のシェル。React 版の GridShell.tsx を、同じ core(createGridEngine と各コントローラ)の上に Solid で
//   組み直したもの。DOM と class は React 版と同じなので、styles.css をそのまま使います。
//   段階 1 の範囲は React 版の機能なしの構成(`/lite` の createSpreadsheetGrid({ features: {} }))と同じで、
//   React 版と並べて DOM と通知を比べるテスト(src/parity/)で確かめます。
//
//   作り:
//   - 派生値は createMemo で、engine のリゾルバ(同じ入力なら同じ参照)を呼ぶだけ。React 版の useMemo の外皮と同じ並び。
//   - コントローラは connectController(primitives/controller.ts)で update を描画の段の effect から呼ぶ
//     (React 版の useControllerLifecycle。'effect' は React の passive effect)。
//   - store は primitives/gridStoreSignals.ts で signal にする(購読は onSettled の中)。
//   - 部品の本体では props を直接読まない(Solid 2.0 は本体での読み取りを警告する)。props は関数や memo の中で読む。
//   - React の onXxxCapture / onBlur / onFocus(子孫からも上がってくる)は、Solid では capture のリスナーを自分で付ける /
//     onFocusOut / onFocusIn にします。
import { For, Match, NoHydration, Show, Switch, createEffect, createMemo, createSignal, createUniqueId, flush, isHydrating, latest, onCleanup, runWithOwner, untrack } from 'solid-js';
import type { Ref } from 'solid-js';
// 追加(1.16.0 / セルの結合): 結合を外した表(行を引いている間)。
import { INERT_CELL_SPAN_INDEX } from '@ishibashi0112/spreadsheet-grid-core/internal/engine/features';
import type { JSX } from '@solidjs/web';
import { isServer } from '@solidjs/web';
import type {
  CellCoord,
  CellDetailContext,
  ColumnFilterValue,
  EditorCommitDirection,
  GridChangesSummary,
  GridContextMenuItem,
  GridContextMenuItemName,
  GridContextMenuTarget,
  GridLabelRow,
  GridRangeDecoration,
  GridPaginationContext,
  GridRowKey,
  GridSelection,
  GridSelectEditorOption,
  CellTreeContext,
  RowSelectionModel,
  SpreadsheetGridDerivedSummary,
} from '@ishibashi0112/spreadsheet-grid-core';
import { createGridEngine } from '@ishibashi0112/spreadsheet-grid-core/internal/engine/createGridEngine';
import type { GridColumn as UnboundGridColumn, GridUiState, RowModel } from '@ishibashi0112/spreadsheet-grid-core/internal/model/gridTypes.unbound';
import type { FindRange } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/find';
import type { RangeDecorationFrame } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/rangeDecorations';
import type { AutosizeChipOf, AutosizeTotalRowText } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/columnAutosize';
import { gridActions } from '@ishibashi0112/spreadsheet-grid-core/internal/model/gridActions';
// 追加(1.17.0 / 見出しのフィルター欄)
import type {
  HeaderFilterColumnInfo,
  HeaderFilterFieldPart,
  HeaderFilterGridTarget,
} from '@ishibashi0112/spreadsheet-grid-core/internal/controllers/headerFilterController';
import {
  findHeaderFilterFocusTarget,
  releaseHeaderFilterCaret,
} from '@ishibashi0112/spreadsheet-grid-core/internal/utils/headerFilterFocus';
import {
  resolveChangeNavOrigin,
  resolveRowOffRemovedRow,
  shouldClearChangeNavMark,
  type ChangeTarget,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/changeNavigation';
import { isCopiedRangeCurrent } from '@ishibashi0112/spreadsheet-grid-core/internal/model/gridStore';
// 追加(1.18.0 / 右クリックの標準の項目・画面で書けるメモ)
import type { StandardContextMenu } from '@ishibashi0112/spreadsheet-grid-core/internal/engine/standardContextMenu';
import type { StandardContextMenuAvailability } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/contextMenuItems';
import type { NoteEditorSnapshot } from '@ishibashi0112/spreadsheet-grid-core/internal/controllers/noteEditorController';
import type { GridCutSource } from '@ishibashi0112/spreadsheet-grid-core/internal/model/gridStore';
import {
  resolveExcelShortcuts,
  usesExcelShortcutCommands,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/excelShortcuts';
import { buildSelectionSnapshot, getSelectionRanges, selectGlobalFilter } from '@ishibashi0112/spreadsheet-grid-core/internal/model/gridSelectors';
import {
  buildColumnMeasurements,
  computeSinglePaneColumnExtent,
  getColumnPane,
  type ColumnPane,
  type PaneColumnEntry,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/geometry';
import { ROW_DRAG_HANDLE_COLUMN_KEY, moveArrayItem } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/rowReorder';
import {
  resolveSelectionBand,
  resolveSelectionBandSegments,
  resolveSelectionExtents,
  resolveRowRunsPaneRects,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/selectionOverlayGeometry';
import { findScopeParts, findScopeRowRuns } from '@ishibashi0112/spreadsheet-grid-core/internal/controllers/findController';
import {
  isActiveCellRendered,
  placementRectInPane,
  resolveCellPlacement,
  resolveColumnHoverRect,
  resolvePaneBandRect,
  resolvePaneSegmentRects,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/cellPlacement';
import { GRID_DENSITY_DIMENSIONS } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/density';
import { resolveGridHeightLayout } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/gridHeight';
import { resolveGridThemeClassName } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/theme';
import { MOTION_OFF_CLASS_NAME, resolveGridMotion } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/motion';
import { systemColorSchemeStore } from '@ishibashi0112/spreadsheet-grid-core/internal/controllers/systemColorSchemeStore';
import { reducedMotionStore } from '@ishibashi0112/spreadsheet-grid-core/internal/controllers/reducedMotionStore';
import { createLocaleTextResolver, formatLocaleText, type FeatureLocaleText } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeText';
import type {
  DEFAULT_COLUMN_GROUPS_LOCALE_TEXT,
  DEFAULT_MULTI_RANGE_SELECTION_LOCALE_TEXT,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeTextFeatures';
import { EMPTY_TOTAL_ROW_CELLS } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/totalRow';
import {
  resolveSlotFromSignature,
  resolveSlotProps,
  resolveSlotMapFromSignature,
  serializeSlotValue,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/slotProps';
import {
  buildGridDerivedSummary,
  createDataColumnNamer,
  createDataRowNumberer,
  formatGridCellLabel,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/gridBarSummary';
import { isCheckboxChecked } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/checkboxEditor';
import {
  MAX_BODY_PX,
  physicalToLogicalScrollTop,
  resolvePageTargetRow,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/verticalGeometry';
import type { StickyTopInset } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/scrollTargets';
import {
  DEFAULT_DETAIL_ROW_HEIGHT,
  DETAIL_TOGGLE_COLUMN_KEY,
  isControlColumnKey,
  isDetailRowExpandable,
  isInsideDetailCardOf,
  isSyntheticColumnKey,
  resolveFirstDataColIndex,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/detailRow';
import { resolveDataRowNumber } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/labelRows';
import {
  createSelectedRowsInOrderCounter,
  getSelectAllState,
  resolveSelectAllState,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/rowSelection';
import { createDetailRowController } from '@ishibashi0112/spreadsheet-grid-core/internal/controllers/detailRowController';
import {
  registerPopupContainer,
  resolvePopupContainer,
} from '@ishibashi0112/spreadsheet-grid-core/internal/utils/popupContainer';
import { createCellCommands, writeCellValueTo } from '@ishibashi0112/spreadsheet-grid-core/internal/engine/cellCommands';
import { getCellValue, resolveCanEditCellContext } from '@ishibashi0112/spreadsheet-grid-core/internal/utils/permissions';
import {
  getSelectableRowCount,
  NEW_ROW_KEY,
  peekEditRow,
  resolveFirstEditableColIndex,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/newRow';
import {
  hasRowEditor,
  mayHaveEditorType,
  resolveColumnEditor,
  resolveStaticColumnEditor,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/columnEditor';
import { IME_INPUT_ATTRIBUTE, isImeComposingKeyEvent } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/domGuards';
import {
  createKeyboardController,
  resolveFirstDataCell,
} from '@ishibashi0112/spreadsheet-grid-core/internal/controllers/keyboardController';
import { createEditController } from '@ishibashi0112/spreadsheet-grid-core/internal/controllers/editController';
import {
  computeIsWholeGridSelected,
  createClipboardController,
} from '@ishibashi0112/spreadsheet-grid-core/internal/controllers/clipboardController';
import { createPointerInteractionsController } from '@ishibashi0112/spreadsheet-grid-core/internal/controllers/pointerInteractionsController';
import {
  createHistoryController,
  createHistoryRowLocator,
  pageHistoryRowLocator,
} from '@ishibashi0112/spreadsheet-grid-core/internal/controllers/historyController';
// 追加(1.15.0 / ページ送り): ページの中の番号と通し番号の読み替え・読み込み中の骨組みの行・ページをまたぐラベル行の固定(React 版と同じ)。
import {
  createLoadingPlaceholderRowModel,
  resolveCarriedLabelIndex,
  resolveLoadingPlaceholderRows,
  resolvePagedStickyLabel,
  resolveStatePage,
  shiftRowRunsToPage,
  shiftSelectionRows,
  sliceLabelDisplayForPage,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/pagination';
import {
  createScrollScaleAnchor,
  createViewportSyncController,
} from '@ishibashi0112/spreadsheet-grid-core/internal/controllers/viewportSyncController';
import {
  acquireTooltipController,
  hideActiveCellTooltip,
  scheduleActiveCellTooltip,
  type TooltipController,
} from '@ishibashi0112/spreadsheet-grid-core/internal/controllers/tooltipController';
import {
  GRID_POPUP_SELECTOR,
  createEscapeClaimController,
  isClearableSelection,
  isEscapeClaimedByGrid,
} from '@ishibashi0112/spreadsheet-grid-core/internal/controllers/escapeClaimController';
import type {
  CellRenderContext,
  GridClassNames,
  GridColumn,
  GridColumnEditor,
  GridContextMenuParams,
  SolidGridTypes,
  SpreadsheetGridProps,
  SpreadsheetGridSlotContext,
} from './model/gridTypes';
import { GridLocaleTextContext, mergeFeatureLocaleDefaults } from './context/localeText';
import { createUserCallbacks, runHandleCall } from './primitives/userCallback';
import { createPlainRows } from './primitives/storeRows';
import { createGridStoreSignals } from './primitives/gridStoreSignals';
import { createExternalStoreSignal } from './primitives/externalStore';
import { createGridViewSetters } from './primitives/viewSetters';
import { connectController } from './primitives/controller';
import { closeMountGateOnSettled, createMountGate, flushMountGate, onGridMounted, runInMountGate, type MountGate } from './primitives/mountGate';
import { createColumnVirtualizer } from './primitives/columnVirtualizer';
import type { SolidGridFeatures } from './features/types';
import { px, toSolidStyle } from './primitives/style';
import { createLiveObject } from './primitives/liveObject';
import { readEventKey } from './primitives/eventKey';
import { createSnapshotProps, revealServerFrame } from './primitives/serverSnapshot';
import { outsideGraphApply } from './primitives/effectApply';
import { GridHeaderRow } from './view/GridHeaderRow';
import {
  GridBodyLayer,
  type GridBodyLabelRowLayer,
  type GridBodyRowItem,
  type GridBodyNewRowLayer,
  type GridCellContentContext,
  type GridUnsavedTracking,
  type GridBodyRemovedRowLayer,
} from './view/GridBodyLayer';
import type { GridLabelRowRenderContent } from './view/GridBodyLabelRow';
// 追加(1.15.0 / loading): 行が無い読み込み中の骨組みの行(serverSide の機能が無い構成でも描くので本体で読み込む。React 版と同じ)。
import { GridBodySkeletonRow } from './view/GridBodySkeletonRow';
import type { GridStickyLabelEntry } from './view/GridStickyLabelLayer';
import { Overlay, type OverlayRect } from './view/Overlay';
import { GridDetailLayer } from './view/GridDetailLayer';
import { DetailToggleButton } from './view/DetailToggleButton';
import { CheckboxCell } from './editors/CheckboxCell';
import { CellEditorLayer, type CellEditorSession } from './editors/CellEditorLayer';
import { GridPortalContext } from './context/portal';
import { DefaultGridTopBar } from './view/DefaultGridTopBar';
import { DefaultGridBottomBar } from './view/DefaultGridBottomBar';
// 切り取り(Ctrl+X)の点線は本体で描く(motionExtras はコピーの点線を足す。1.10.0 の点検 E2-05)。
import { CopyRangeOverlay as CutRangeOverlay } from './view/CopyRangeOverlay';
import { createShellDevWarnings, warnHandleCallBeforeMount, warnMoveRowOnServerSide, withOpenToolPanelWarnings } from './devWarnings';
import { formatCellText } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/cellText';
import {
  describeMultiSelectColumnProblems,
  mayBeMultiSelectColumn,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/multiSelect';

const EMPTY_ROWS: never[] = [];
// 追加(1.13.0 / 範囲の飾り): 飾りが無いときの空の並び(参照を変えない)。
const EMPTY_RANGE_DECORATIONS: readonly GridRangeDecoration[] = [];
const EMPTY_DECORATION_FRAMES: readonly RangeDecorationFrame[] = [];
// 追加(1.13.0 のレビュー DB-5): 差分の段の入力の空の条件(参照を変えない = 削除の行の控えを使い回す)。
const EMPTY_DIFF_COLUMN_FILTERS: Record<string, never> = {};
const EMPTY_DIFF_SORT: never[] = [];
const NEVER_EDITABLE = () => false;
// 追加(1.9.0 / ツリーデータ): 子を持つ行の集計のセルの値(あるか・値。読んだときに引く)。
type TreeCellAggregate = { has: () => boolean; value: () => unknown };
// 追加(1.9.0 / ツリーデータ): ツリーデータの警告が無いとき(開発時の警告の入力)。
const NO_TREE_DATA_WARNINGS: readonly { id: string; message: string }[] = [];
const NO_COLUMNS: never[] = [];
const NO_COLUMN_FILTERS: Record<string, never> = {};
const EMPTY_HEADER_FILTER_COLUMNS: HeaderFilterColumnInfo[] = [];
// 追加(1.18.0 / 画面で書けるメモ): メモの機能が無いときの画面の状態(閉じたまま)。
const CLOSED_NOTE_EDITOR_SNAPSHOT: NoteEditorSnapshot = { target: null, layout: null };
// 追加(1.18.0 / 右クリックの標準の項目): 機能が無い構成の代わりの値(部品が無いので使われない)。
const NO_STANDARD_MENU_AVAILABILITY: StandardContextMenuAvailability = {
  write: false,
  insertRows: false,
  deleteRows: false,
  note: false,
  filterByValue: false,
  sort: false,
  revert: false,
};
// 欄のある列の表が同じか(打っている間に列フィルターや行が変わって作り直しても、同じなら欄の段を描き直さない)。
const sameHeaderFilterColumns = (a: HeaderFilterColumnInfo[], b: HeaderFilterColumnInfo[]): boolean =>
  a === b ||
  (a.length === b.length &&
    a.every((info, index) => {
      const other = b[index];
      return (
        other !== undefined &&
        info.key === other.key &&
        info.field === other.field &&
        info.filterType === other.filterType &&
        info.withOperators === other.withOperators
      );
    }));
// 展開トグル列(合成列)の列定義の renderCell は印として置くだけで、ボタンは renderCellContent が描きます(読み上げの名前に
//   行見出しと同じ番号を入れるため。番号はラベル行を数えないので行の並びが要る。React 版の renderDetailToggleCell と同じ)。
const renderDetailToggleCell = (): JSX.Element => null;
const noop = () => {};
// 追加(1.10.0): trackChanges を指定したか(true か、オブジェクトの形 = { rows: true } / {})。React 版と同じ。
const isTrackChangesOn = (value: unknown): boolean => value === true || (typeof value === 'object' && value !== null);
// 追加(段階 3-3 のレビュー): ref(solid-js の Ref)へハンドルを渡します。関数はそのまま呼び、配列は中の関数を順に呼ぶ
//   (@solidjs/web の applyRef と同じ。変数の ref はコンパイラが代入の関数に書き換えて渡す)。関数でない値は何もしない。
//   変更(段 3-1): ref の関数は部品の外(owner の無いところ)で呼びます。`ref={setGrid}`(signal の setter)で受けると、部品の
//   本体の中で signal へ書くことになり、Solid の開発ビルドが REACTIVE_WRITE_IN_OWNED_SCOPE で止めていました(DOM の要素の
//   ref は @solidjs/web が同じ書き込みを許す形で呼ぶので、`<div ref={setEl}>` は通る)。呼ぶ時点は今までどおり部品を作った
//   とき(利用者の最初の effect より前。S5-01)。
const applyHandleRef = <H,>(ref: Ref<H> | undefined, handle: H): void => {
  if (typeof ref === 'function') {
    runWithOwner(null, () => untrack(() => (ref as (value: H) => void)(handle)));
  } else if (Array.isArray(ref)) {
    for (const item of ref) applyHandleRef(item, handle);
  }
};

// 追加(0.1.0 の前の実アプリ点検 S5-01): ハンドルのメソッドを、呼ぶ前に before を走らせる形で包みます(1 回だけ作る。
//   同じメソッドはいつも同じ関数)。
const exposeHandle = <H extends object,>(handle: H, before: (method: string) => void): H => {
  const exposed: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(handle)) {
    exposed[key] =
      typeof value === 'function'
        ? (...args: unknown[]) =>
            runHandleCall(() => {
              before(key);
              return (value as (...a: unknown[]) => unknown)(...args);
            })
        : value;
  }
  return exposed as H;
};

type MutableRef<V> = { current: V };

type EditorIdentity = { row: number; col: number; rowKey: GridRowKey | undefined; columnKey: string | undefined };
// identity が null = 編集を始めたときに行がまだ無かった(最初に取れた位置とキーを、セッションを変えずに覚える)。
type EditorSession = { id: number; identity: EditorIdentity | null };

// 利用側のバーへ渡す文脈のキー(SpreadsheetGridSlotContext のすべて。足りないと型で分かる)。
const SLOT_CONTEXT_KEYS = Object.keys({
  rows: true,
  columns: true,
  visibleColumns: true,
  filteredRows: true,
  globalFilterText: true,
  setGlobalFilterText: true,
  columnFilterValues: true,
  sortState: true,
  activeCell: true,
  selection: true,
  derivedSummary: true,
  globalFilterStatus: true,
  globalFilterProgress: true,
  selectionAggregates: true,
  unsavedChanges: true,
  // 追加(1.15.0): ページ送り(効いていなければ null)と読み込み中。
  pagination: true,
  loading: true,
  // 追加(1.19.0): 複数の範囲(足した順。最後が selection)。
  selectionRanges: true,
} satisfies Record<keyof SpreadsheetGridSlotContext<unknown>, true>) as (keyof SpreadsheetGridSlotContext<unknown>)[];
// 追加(段 3-3 / S1-21): バーの文脈の derivedSummary も項目ごとに読んだときに引く(1 つの値のままだと、本体で並びの要約だけを
//   読んでも、アクティブセルの番地など要約のどれかが変わるたびにバーを作り直していた)。
const DERIVED_SUMMARY_KEYS = Object.keys({
  rowSummaryText: true,
  columnSummaryText: true,
  filterSummaryText: true,
  sortSummaryText: true,
  activeCellLabel: true,
  selectionLabel: true,
  selectionStatsText: true,
  selectedColumnsText: true,
  selectionStats: true,
  hasGlobalFilter: true,
  globalFilterPreview: true,
  activeColumnFilterCount: true,
  hasAnyFilter: true,
  hasSorting: true,
  sortedColumnLabel: true,
} satisfies Record<keyof SpreadsheetGridDerivedSummary, true>) as (keyof SpreadsheetGridDerivedSummary)[];

// シェルの本体です。機能セット(features)は createSpreadsheetGrid が渡します(全部入りは下の SpreadsheetGrid)。
export function GridShell<T extends object>(props: SpreadsheetGridProps<T>, features: SolidGridFeatures): JSX.Element {
  // 追加(段 3-5): サーバーでは、行を空にした骨組み(ハイドレーションする)を隠し、そのすぐ後に行を入れた写し(ハイドレーション
  //   しない)を描きます(primitives/serverSnapshot)。サーバーサイドの行モデル(dataSource)はサーバーで行を読まないので写さない。
  const serverSnapshot = isServer && untrack(() => props.dataSource == null);
  // 追加(0.1.0 の前の実アプリ点検 S5-01): 本体の間だけ、描き終わった後の最初の処理の登録先をこのグリッドの待ち行列にします。
  const mountGate = createMountGate();
  const frame = runInMountGate(mountGate, () => GridShellBody(props, features, mountGate, serverSnapshot ? 'hiddenFrame' : 'normal'));
  // NoHydration はクライアントでも同じ位置に置く(利用者の部品の中の id の並びをサーバーとそろえる)。クライアントでは何も描かない。
  const snapshot = (
    <NoHydration>
      {serverSnapshot
        ? (() => {
            const snapshotGate = createMountGate();
            return runInMountGate(snapshotGate, () => GridShellBody(createSnapshotProps(props), features, snapshotGate, 'snapshot'));
          })()
        : null}
    </NoHydration>
  );
  return [frame, snapshot] as unknown as JSX.Element;
}

// 'normal' = ふつうの描画 / 'hiddenFrame' = サーバーで隠して描く骨組み / 'snapshot' = サーバーだけで描く行を入れた写し(段 3-5)。
type GridShellMode = 'normal' | 'hiddenFrame' | 'snapshot';

function GridShellBody<T extends object>(
  props: SpreadsheetGridProps<T>,
  features: SolidGridFeatures,
  mountGate: MountGate,
  mode: GridShellMode,
): JSX.Element {
  // ── props(既定値つきの読み取り。本体では読まず、関数 / memo の中で読む。既定値は React 版の GridShell と同じ) ──
  // サーバーサイドの行モデル(機能 features/serverSide。dataSource を渡したとき。無い構成では createSpreadsheetGrid が
  //   dataSource を外すので clientSide)。dataSource があるときは rows を空として扱う(ドキュメントどおり「無視」。React 版と同じ)。
  const serverSideFeature = features.serverSide;
  const isServerSide = createMemo(() => props.dataSource != null);
  // 追加(1.9.0): ツリーデータ(treeData。機能 features/treeData)。rows は平らなまま、treeData.getParentKey が返す親の行のキーで
  //   木にします(行の並びの段 = core engine/rowPipeline のツリーの段)。clientSide + rowKeyGetter のときだけ効き、行グルーピング・
  //   ラベル行・行ドラッグより優先します(それらは効かない)。機能セットに無ければ効きません(開発時に警告。React 版と同じ)。
  const treeDataParts = features.treeData;
  const treeDataActive = createMemo(
    () => props.treeData != null && treeDataParts !== undefined && !isServerSide() && props.rowKeyGetter != null,
  );
  const treeColumnKey = createMemo(() => (treeDataActive() ? props.treeData?.column : undefined));
  // 利用側の通知は、グリッドの書き込みとは別のフレームで呼ぶ(primitives/userCallback。段階 4 の測り直し S4-21)。
  const { wrap: inOwnTick, call: callInOwnTick } = createUserCallbacks();
  // 変更(段階 4 の測り直し S4-21 / S5-21): rows は effect で写した値を読みます。Solid 2.0 では、利用者が通知の中で rows を
  //   書いて action を始めると(ふつうの signal + action で保存する形)、その rows は action が終わるまで保留され、行を非同期の
  //   createMemo で持つと、取り直しの間は保留中になります。グリッドの計算が props.rows を直接読むと、それを読む計算が全部
  //   待たされ、グリッドが止まっていました(画面は古いまま、保存中の 2 回目の編集が前の行へ入った・取り直しの間はスクロールも
  //   アクティブセルも動かなかった)。React 版では setRows はすぐ描かれ、取り直しの間(use + transition)も前の行のまま
  //   操作できます。それに合わせ、effect が latest()(保留中でも今の値)で読んで写し、グリッドはその写しを読みます。effect の
  //   中の書き込みは利用者の取引に入らないので、グリッドは止まりません。写す前(最初の値が届くまで)は props.rows をそのまま
  //   読みます(<Loading> の中で最初の行を待つ形と、サーバーで描くときはこれまでどおり)。
  // 変更(段階 4 の測り直し S8-01 / S2-22): サーバーで描くときと、クライアントのハイドレーションの間は、行を空として描き、
  //   描き終わった後(onGridMounted)に行へ切り替えます。Solid のハイドレーションはサーバーの要素をそのまま使い、クライアントで
  //   違う値になった文字・属性・行を直さないので、サーバーとブラウザでタイムゾーンや今日が違うと(日付の条件・Date の値の
  //   書式)、固定列に別の行の文字が残り、そのセルの編集が別の行に入り、件数もサーバーのまま残っていました。React 版は
  //   食い違いをクライアントで描き直して直します。行に依らない骨組み(見出し・上下のバーの条件の表示)だけをサーバーで描き、
  //   行・件数・合計は、切り替えた後のふつうの描画で出します(どちらの側でも同じ結果になる)。サーバーで描かない描き方では
  //   最初から true です。最初に登録するので、コントローラの最初の update より前に切り替えの書き込みが入ります。
  // 変更(段 3-5): サーバーは、この骨組みを隠して、すぐ後に行を入れた写し(mode 'snapshot'。サーバーだけ)を描きます。
  //   ブラウザでは描き終わった後の最初に写しを外して骨組みを見せ(primitives/serverSnapshot)、行へ切り替えます。
  const [hydrated, setHydrated] = createSignal(mode === 'snapshot' || (!isServer && !isHydrating()), { name: 'hydrated' });
  if (!untrack(hydrated)) {
    onGridMounted(() => {
      // 利用者が style で渡した display はサーバーで display: none に上書きしているので、見せるときに戻す(段 3-9 のレビュー)。
      revealServerFrame(gridRootRef.current?.parentElement, untrack(() => rootStyle().display));
      setHydrated(true);
    });
  }
  const [relayedRows, setRelayedRows] = createSignal<{ value: T[] | undefined } | null>(null);
  createEffect(
    () => latest(() => props.rows) as T[] | undefined,
    {
      effect: (value) => {
        setRelayedRows({ value });
      },
      // 行の読み込みの失敗(非同期の memo の取り直しの失敗など)は、利用側の <Errored> へそのまま渡します(段階 4 の測り直し
      //   S7-02。行を JSX で読んだときと同じ。受けないと、effect ごとに同じエラーが console へ出ていた)。
      error: (error) => {
        throw error;
      },
    },
    { name: 'relayRows' },
  );
  // 変更(段 3-2 / S1-01): store(createStore)の rows は、グリッドの計算にプロキシではなく中身を渡します(primitives/storeRows)。
  const plainRows = createPlainRows<T>(() => {
    const relayed = relayedRows();
    return (relayed ? relayed.value : props.rows) as readonly T[] | undefined;
  });
  const rows = createMemo(() => {
    if (props.dataSource != null || !hydrated()) {
      return EMPTY_ROWS as T[];
    }
    return (plainRows.rows() ?? EMPTY_ROWS) as T[];
  });
  const columns = createMemo(() => props.columns as unknown as UnboundGridColumn<T>[]);
  const density = () => props.density ?? 'standard';
  const rowHeight = () => props.rowHeight ?? GRID_DENSITY_DIMENSIONS[density()].rowHeight;
  // 列見出しの行の高さ。本体の上端(headerHeight)は列見出し + 上の固定行(下の「合計行と固定行」)。
  const columnHeaderHeight = () => props.headerHeight ?? GRID_DENSITY_DIMENSIONS[density()].headerHeight;
  const rowHeaderWidth = () => props.rowHeaderWidth ?? 56;
  const readOnly = () => props.readOnly ?? false;
  const enableRangeSelection = () => props.enableRangeSelection ?? true;
  const enableSorting = () => props.enableSorting ?? true;
  // 手動ソート / 手動フィルター: 並びと状態の通知はそのままで、行の並べ替え / 絞り込みはしない(利用側が rows を並べて渡す)。
  const manualSorting = () => props.manualSorting ?? false;
  const manualFiltering = () => props.manualFiltering ?? false;
  // グローバルフィルター(上部バーの検索欄)と列フィルター(機能 features/filtering。無い構成では createSpreadsheetGrid が
  //   どちらも false にする)。
  const globalFilterEnabled = () => props.enableGlobalFilter ?? true;
  const columnFilterEnabled = () => props.enableColumnFilter ?? true;
  const enableRowHover = () => props.enableRowHover ?? true;
  const enableColumnResize = () => props.enableColumnResize ?? true;
  // サーバーサイドは対象外(React 版と同じ)。
  // 変更(1.13.0 の実アプリでの点検 RD3-02 / RD4-08 / RD5-06): 差分の表示の changedOnly では既定を 'row' にします(React 版と同じ)。
  const activeRowFollowEnabled = () =>
    (props.activeCellFollows ?? (diffChangedOnly() ? 'row' : 'position')) === 'row' && !isServerSide();
  // 行の選択(チェックボックス)。全選択の既定は enableRowSelection && multiple(React 版と同じ)。
  const enableRowSelection = () => props.enableRowSelection ?? false;
  const rowSelectionMode = () => props.rowSelectionMode ?? 'multiple';
  const enableSelectAllRows = () =>
    props.enableSelectAllRows ?? (enableRowSelection() && rowSelectionMode() === 'multiple');
  // 展開行(Master/Detail)。detailRow の指定が無ければ機能は休眠します。
  // memo(renderCell の ctx.detail の getter が読むので、props がまとめて新しくなったとき(スプレッドで渡す書き方)に、
  //   値が同じでもそれを本体で読むセルを作り直さないように)。
  const detailRowEnabled = createMemo(() => props.detailRow != null);
  const detailToggleColumnActive = () => props.detailRow != null && props.detailRow.showToggleColumn !== false;
  const columnInputs = () => ({
    columns: columns(),
    isServerSide: isServerSide(),
    // 行ドラッグ(機能 rowDrag)。機能が無い構成では createSpreadsheetGrid が false にする。
    enableRowDrag: props.enableRowDrag ?? false,
    // 追加(1.9.0 / ツリーデータ): ツリーデータのときは行グルーピングと行ドラッグを効かせません。
    treeDataActive: treeDataActive(),
    hasRowsChange: props.onRowsChange != null,
    detailToggleColumnActive: detailToggleColumnActive(),
    renderDetailToggleCell: renderDetailToggleCell as unknown as NonNullable<UnboundGridColumn<T>['renderCell']>,
  });

  // ── 文言(既定の表に、機能セットの各機能の文言の既定を重ねる。React 版と同じ) ──
  const resolveLocaleText = createLocaleTextResolver(mergeFeatureLocaleDefaults(features));
  const localeTexts = createMemo(() => resolveLocaleText(props.localeText));

  // ── 合計行と固定行(機能。無ければ高さ 0 = 今までどおり) ──
  //   合計行は列の aggFunc をフィルター後のデータ行で集計し、表の下端に sticky で固定する。固定行は表示だけの行(選択 / 編集 /
  //   キー操作に入らない)。本体の上端(headerHeight)は列見出し + 上の固定行、下端に固定する高さ(footerHeight)は下の固定行 +
  //   合計行として、今までの幾何(スクロール / 行を見せる位置 / ヒットテスト / 選択の枠)へそのまま通す(React 版と同じ)。
  const totalRowFeature = features.totalRow;
  const TotalRow = totalRowFeature?.TotalRow;
  const PinnedRows = features.pinnedRows?.PinnedRows;
  const totalRowOptions = createMemo(() =>
    typeof props.totalRow === 'object' && props.totalRow !== null ? props.totalRow : null,
  );
  const totalRowEnabled = createMemo(
    () => (props.totalRow === true || totalRowOptions() !== null) && totalRowFeature !== undefined,
  );
  const totalRowLabel = () => totalRowOptions()?.label ?? localeTexts().totalRowLabel;
  const totalRowHeight = createMemo(() => (totalRowEnabled() ? Math.max(0, totalRowOptions()?.height ?? rowHeight()) : 0));
  const pinnedTop = createMemo(() =>
    PinnedRows && props.pinnedTopRows && props.pinnedTopRows.length > 0 ? props.pinnedTopRows : null,
  );
  const pinnedBottom = createMemo(() =>
    PinnedRows && props.pinnedBottomRows && props.pinnedBottomRows.length > 0 ? props.pinnedBottomRows : null,
  );
  const pinnedTopCount = () => pinnedTop()?.length ?? 0;
  const pinnedBottomCount = () => pinnedBottom()?.length ?? 0;
  // ── 列のグループ(1.6.0 / 列見出しの多段化。機能 features/columnGroups。無ければ段は出ない = 今までどおり) ──
  //   定義の木、閉じたグループで隠す列(下の「列」)、段の数と高さ。段の数は定義の深さで決まり、開閉・列の表示で変わりません。
  //   本体の上端(headerHeight)はグループの段 + 列見出し + 上の固定行(React 版と同じ)。
  const columnGroupsFeature = features.columnGroups;
  // 木に入れるのは列定義にある列だけ(列の key の並びが同じなら、幅や表示を変えても木を作り直さない。React 版と同じ)。
  const columnKeys = createMemo(() => props.columns.map((column) => column.key), {
    equals: (a: string[], b: string[]) => a.length === b.length && a.every((key, index) => key === b[index]),
  });
  const columnGroupTree = createMemo(() =>
    columnGroupsFeature && props.columnGroups
      ? columnGroupsFeature.buildColumnGroupTree(props.columnGroups, new Set(columnKeys()))
      : null,
  );
  const columnGroupDepth = () => columnGroupTree()?.depth ?? 0;
  const columnGroupRowHeight = () => Math.max(0, props.columnGroupHeaderHeight ?? columnHeaderHeight());
  const columnGroupHeight = () => columnGroupDepth() * columnGroupRowHeight();
  // 追加(1.17.0 / 見出しのフィルター欄): 列見出しの下の欄の段(機能セットに headerFilters があり、列フィルターが使えるときだけ。
  //   無ければ 0 = 今までどおり)。段の行の数(headerRowDepth)は aria-rowindex をずらすのに使います(列見出しの行の番号は変えない)。
  //   React 版と同じ。
  const headerFiltersFeature = features.headerFilters;
  const headerFiltersActive = createMemo(
    () =>
      headerFiltersFeature !== undefined &&
      props.headerFilters !== undefined &&
      props.headerFilters !== false &&
      columnFilterEnabled(),
  );
  const headerFilterRowHeight = () =>
    headerFiltersActive() ? Math.max(0, props.headerFilterHeight ?? columnHeaderHeight()) : 0;
  const headerRowDepth = () => columnGroupDepth() + (headerFiltersActive() ? 1 : 0);
  // 欄の打ちかけ・待ち・キーのコントローラ(機能があれば 1 回だけ作る)。
  const headerFilterController = headerFiltersFeature?.createHeaderFilterController() ?? null;
  const headerHeight = createMemo(
    () => columnGroupHeight() + columnHeaderHeight() + headerFilterRowHeight() + pinnedTopCount() * rowHeight(),
  );
  const footerHeight = createMemo(() => totalRowHeight() + pinnedBottomCount() * rowHeight());
  // 下の固定行を合計行の下に置く('belowTotal')。合計行が無ければいつもどおり。高さは同じで、並び(描く順・sticky の bottom・
  //   aria-rowindex・エクスポート)だけ変わる。
  const pinnedBelowTotal = createMemo(
    () => props.pinnedBottomRowsPlacement === 'belowTotal' && pinnedBottom() !== null && totalRowEnabled(),
  );
  // ドラッグのヒットテストと上の自動スクロールの帯に渡す、上端に固定する高さ(上の固定行か列のグループの段があるときだけ)。
  const stickyTopHeight = () =>
    pinnedTopCount() > 0 || columnGroupHeight() > 0 || headerFilterRowHeight() > 0 ? headerHeight() : 0;

  // ── エンジン(1 回だけ作る) ──
  const engine = createGridEngine<T>({
    features,
    initialState: untrack(() => props.initialState),
    columnInputs: untrack(columnInputs),
    serverSide: {
      isServerSide: untrack(isServerSide),
      enableGlobalFilter: untrack(globalFilterEnabled),
      enableColumnFilter: untrack(columnFilterEnabled),
      enableSorting: untrack(enableSorting),
    },
  });
  onCleanup(() => engine.dispose());
  const store = engine.store;
  const dispatch = store.dispatch;
  const { state: ui, view } = createGridStoreSignals(store);
  // ── 複数の範囲(1.19.0 / 機能 multiRangeSelection。範囲を選べる表だけ。React 版と同じ) ──
  const multiRangeParts = features.multiRangeSelection;
  const multiRangeActive = createMemo(
    () => props.multiRangeSelection === true && multiRangeParts !== undefined && enableRangeSelection(),
  );
  // 足した範囲(最後の範囲より前。最後の範囲は ui().selection)。機能が効いていなければ undefined。
  const extraSelections = createMemo(() => (multiRangeActive() ? ui().extraSelections : undefined));
  // view スライスの大きさとスクロールの位置は値ごとの memo で読みます(view() はホバーやスクロールのたびに新しいオブジェクトに
  //   なるので、そのまま読むとペインの幅の計算や縦のレイアウトがホバーのたびに走り直し、見えているすべてのセルの effect まで
  //   走っていた。React 版の useMemo の依存と同じ)。
  const viewportWidth = createMemo(() => view().viewportWidth);
  const viewportHeight = createMemo(() => view().viewportHeight);
  const viewScrollTop = createMemo(() => view().scrollTop);
  // 追加(1.5.0 の後): 縮めたスクロールの上限(Firefox だけ下げる。core の scrollSyncController が書く)。
  const viewMaxBodyPx = createMemo(() => view().maxBodyPx);
  // 追加(1.10.0 / 入力行): 入力行の下書き(core の newRowController が書く)。入力行の描画と編集中の行はこれを読んで描き直す
  //   (行モデルは下書きが変わっても作り直さないので。React 版は view スライスの購読で描き直す)。
  const newRowDraft = createMemo(() => view().newRowDraft ?? null);
  // 追加(1.13.0 / 差分の表示): 変更を回って着いた削除の行のキー(行に目印。core の gridApi が書く)。アクティブセルが動いたら消す
  //   (下の接続。React 版と同じ)。
  const changeNavRowKey = createMemo(() => view().changeNavRowKey ?? null);
  // 変更(1.13.0 のレビュー DB-7): 付けたときのアクティブセルも覚え、それと違うアクティブセルになったときだけ消します(React 版と同じ)。
  const setChangeNavRow = (rowKey: GridRowKey | null) => {
    if ((store.getViewState().changeNavRowKey ?? null) !== rowKey || rowKey !== null) {
      store.setViewState({
        changeNavRowKey: rowKey,
        changeNavActiveCell: rowKey === null ? null : store.getState().activeCell,
      });
    }
  };
  connectController(
    {
      update: (activeCell: CellCoord | null) => {
        if (shouldClearChangeNavMark(store.getViewState(), activeCell)) {
          setChangeNavRow(null);
        }
      },
    },
    () => ui().activeCell,
    'effect',
    'changeNavClear',
  );
  const viewSetters = createGridViewSetters(store);
  const { setHoveredColumnIndex, setIsCornerHovered, setEditorInitialValue } = viewSetters;

  // ── DOM の参照(コントローラは { current } を受ける) ──
  const gridRootRef: MutableRef<HTMLDivElement | null> = { current: null };
  const scrollContainerRef: MutableRef<HTMLDivElement | null> = { current: null };
  const bodyScrollRef: MutableRef<HTMLDivElement | null> = { current: null };
  const leftPaneScrollRef: MutableRef<HTMLDivElement | null> = { current: null };
  const rightPaneScrollRef: MutableRef<HTMLDivElement | null> = { current: null };
  const tableExitRef: MutableRef<HTMLSpanElement | null> = { current: null };
  const pointerClientRef: MutableRef<{ x: number; y: number } | null> = { current: null };
  const autoScrollFrameRef: MutableRef<number | null> = { current: null };
  const editorActionGuardRef: MutableRef<boolean> = { current: false };
  const cellDoubleClickRef: MutableRef<(cell: CellCoord, event: MouseEvent) => void> = { current: noop };

  // ── ポップアップの置き場(ツールチップ / エディタのポップアップ。core utils/popupContainer) ──
  //   開いたとき(イベントや部品の本体)に 1 回読んで決めるものなので追跡しない(部品の本体で props を読むと Solid 2.0 の開発時の
  //   警告 STRICT_READ_UNTRACKED になる。別視点のレビュー)。
  const getPopupContainer = () =>
    resolvePopupContainer(
      gridRootRef.current,
      untrack(() => props.popupContainer) ?? 'auto',
    );
  // エディタのポップアップへ渡す文脈(トークンを写す元 = シェル、描く場所)。
  const portalContext = { source: () => gridRootRef.current, container: getPopupContainer };
  onGridMounted(() => {
    const shell = gridRootRef.current;
    return registerPopupContainer([shell, shell?.closest('.ssg-root')], getPopupContainer);
  });

  // ── 列 ──
  // 列のグループの閉じたグループで隠す列(表示から外す。フィルター / ソートの評価には残す)。
  //   開閉の状態は値の memo で読む(ui() をそのまま読むと、閉じたグループがある間は選択などのたびに列の解決が走り直していた)。
  const closedColumnGroupKeys = createMemo(() => ui().closedColumnGroupKeys);
  const collapseColumns = createMemo(() => {
    const tree = columnGroupTree();
    const closed = closedColumnGroupKeys();
    return columnGroupsFeature && tree && tree.hasCollapsible
      ? { resolve: (displayColumns: UnboundGridColumn<T>[]) => columnGroupsFeature.resolveCollapsedColumnKeys(tree, closed, displayColumns) }
      : null;
  });
  // 追加(1.6.0 の実アプリの点検 G5-01): 開閉したとき、アクティブセルと選択を列の key で付いていかせる部品(エンジンの store が
  //   開閉の操作の中で使う)。
  const columnGroupFollow = createMemo(() => {
    const tree = columnGroupTree();
    return columnGroupsFeature && tree && tree.hasCollapsible
      ? {
          collapseFor:
            (closedKeys: ReadonlySet<string> | undefined) =>
            (displayColumns: UnboundGridColumn<T>[]) =>
              columnGroupsFeature.resolveCollapsedColumnKeys(tree, closedKeys, displayColumns),
          remap: (state: GridUiState, prevKeys: readonly string[], nextKeys: readonly string[]) =>
            columnGroupsFeature.followColumnKeysAfterColumnGroupChange(tree, state, prevKeys, nextKeys),
        }
      : null;
  });
  // 同じ名前の列を見分ける名前(並べ替えとフィルターのパネル・チップ・バーの並べ替えの文・フィルターの見出し。1.6.0 の実アプリの
  //   点検 G2-03。React 版と同じ)。同じ名前の列が無ければ null。
  const columnTitles = createMemo(() => {
    const tree = columnGroupTree();
    return columnGroupsFeature && tree ? columnGroupsFeature.resolveColumnGroupDistinctTitles(tree, columns()) : null;
  });
  const placeUnpinnedColumn = createMemo(() => {
    const tree = columnGroupTree();
    return columnGroupsFeature && tree
      ? (nextColumns: UnboundGridColumn<T>[], columnKey: string) =>
          columnGroupsFeature.placeUnpinnedColumnInGroup(tree, nextColumns, columnKey)
      : null;
  });
  const columnResolution = createMemo(() =>
    engine.resolveColumns({
      ...columnInputs(),
      collapseColumns: collapseColumns()?.resolve ?? null,
      columnGroupFollow: columnGroupFollow(),
    }),
  );
  const visibleColumns = () => columnResolution().visibleColumns;
  const orderedColumns = () => columnResolution().orderedColumns;
  // 行のグループ化(機能 features/grouping。無い構成では列の解決がいつも無効にする)。rowGroup の列(columns の順 = 階層の順)と
  //   aggFunc の列は全列の定義から(表示の影響を受けない)。
  const rowGroupingActive = () => columnResolution().rowGroupingActive;
  const groupColumns = () => columnResolution().groupColumns;
  const aggColumns = () => columnResolution().aggColumns;
  // グループ化している間のグループ元の列(表示から外れているが、絞り込み / 並び替え / 検索の対象)。していなければ空。
  const activeGroupColumns = createMemo((): UnboundGridColumn<T>[] => (rowGroupingActive() ? groupColumns() : NO_COLUMNS));
  const resolvedRowKeyGetter = createMemo(() => props.rowKeyGetter ?? ((_row: T, index: number) => index));
  const selectionSnapshot = createMemo(() => buildSelectionSnapshot(ui().selection));
  const paneResolution = createMemo(() =>
    engine.resolvePaneLayout({
      orderedColumns: orderedColumns(),
      columnWidths: ui().columnWidths,
      viewportWidth: viewportWidth(),
      rowHeaderWidth: rowHeaderWidth(),
    }),
  );
  const paneLayout = () => paneResolution().paneLayout;

  // 列の定義が変わったら列幅の状態を合わせる(React 版の useEffect と同じ。手で変えた幅は残す)。
  let previousColumnsForWidths: UnboundGridColumn<T>[] | null = null;
  //   変更(段 3-6): 書く値は前の列とグリッドの store の今の幅で決まる(primitives/effectApply)。
  createEffect(
    columns,
    outsideGraphApply((next: UnboundGridColumn<T>[]) => {
      dispatch(gridActions.reconcileColumnWidths(previousColumnsForWidths, next));
      previousColumnsForWidths = next;
    }),
    { name: 'reconcileColumnWidths' },
  );

  // 列のグループに列定義に無い列があれば開発時に知らせる(React 版の useEffect と同じ。本番では core の関数が何もしない)。
  if (columnGroupsFeature) {
    createEffect(
      () => [props.columnGroups, columns()] as const,
      ([definitions, next]: readonly [typeof props.columnGroups, UnboundGridColumn<T>[]]) => {
        columnGroupsFeature.warnUnknownColumnGroupKeys(definitions, next);
      },
      { name: 'warnUnknownColumnGroupKeys' },
    );
  }

  // ── ラベル行(機能 features/labelRow。無い構成では createSpreadsheetGrid が labelRow を外す) ──
  //   labelRow の各項目は値ごとの memo にする(labelRow のオブジェクトをインラインで渡しても各段が揺れない。React 版と同じ)。
  const labelRowFeature = features.labelRow;
  // 変更(1.9.0 / ツリーデータ): ツリーデータのときはラベル行を効かせません(ラベル行もふつうの行として木に入る)。
  const labelIsLabelRow = createMemo(() => (treeDataActive() ? undefined : props.labelRow?.isLabelRow));
  const labelGetLabel = createMemo(() => props.labelRow?.getLabel);
  const labelRender = createMemo(() => props.labelRow?.render);
  const labelRowClassName = createMemo(() => props.labelRow?.className);
  const labelRowHeightOption = createMemo(() => props.labelRow?.height);
  const labelSortMode = createMemo(() => props.labelRow?.sortMode ?? 'section');
  const labelSticky = createMemo(() => props.labelRow?.sticky === true);
  const labelExportText = createMemo(() => props.labelRow?.exportText);
  const labelKeepEmptySections = createMemo(() => props.labelRow?.keepEmptySections ?? false);
  const labelRowEnabled = createMemo(
    () => labelIsLabelRow() != null && labelGetLabel() != null && labelRowFeature !== undefined,
  );
  const StickyLabelLayer = labelRowFeature?.StickyLabelLayer;

  // ── 行(clientSide だけ) ──
  // ラベル行の配置(rows / 述語が変わったときだけ 1 パス)。
  //   サーバーサイドでは rows が空なので見ない(ラベル行は行モデルのラッパが述語で見分ける。下の rowModel)。
  const labelLayout = createMemo(() =>
    engine.rowPipeline.resolveLabelRowLayout(rows(), isServerSide() ? undefined : labelIsLabelRow()),
  );
  // 列フィルターの候補(set / textSet の rows からの自動収集)はデータ行だけから集める(ラベル行の値や、ラベル行の空の値による
  //   「(空白)」を混ぜない。React 版の DF-12)。ラベル行が無ければ rows のまま。
  const filterCandidateRows = createMemo(() => {
    const layout = labelLayout();
    const currentRows = rows();
    if (!layout) {
      return currentRows;
    }
    const labels = layout.labelIndexes;
    const dataRows: T[] = [];
    let next = 0;
    for (let index = 0; index < currentRows.length; index += 1) {
      if (next < labels.length && labels[next] === index) {
        next += 1;
        continue;
      }
      dataRows.push(currentRows[index] as T);
    }
    return dataRows;
  });
  // ラベル行があるときはラベル行を除いた恒等の並び(データ行だけ)。
  const baseOrder = createMemo(() => engine.rowPipeline.resolveBaseOrder(rows().length, labelLayout()));
  // フィルター(機能 features/filtering)。グローバルフィルターの適用(大きな表は時間分割)と相対日付プリセットの基準日。
  //   列フィルターの段は行パイプライン(エンジンが機能から作る)が掛ける。無い構成では恒等の並びのまま(React 版と同じ)。
  const globalFilterText = createMemo(() => selectGlobalFilter(ui()));
  const columnFilters = createMemo(() => ui().filters.columnFilters);
  const filterSortColumns = createMemo(() => columnResolution().filterSortColumns);
  // グローバルフィルターの対象の列。グループ化している間はグループ元の列(自動グループ列に値が出ている列)も含める(React 版の
  //   DU-05。グループ化した「関東」で探して 0 件にならない)。
  const globalFilterColumns = createMemo(() => {
    const groups = activeGroupColumns();
    return groups.length > 0 ? [...visibleColumns(), ...groups] : visibleColumns();
  });
  const filterOrder =
    features.filtering?.createFilterOrder<T>({
      rows,
      baseOrder,
      visibleColumns: globalFilterColumns,
      // 相対日付プリセットの範囲の解決は、フィルター / ソートの対象の列(非表示列を含む)で見る(React 版と同じ)。
      effectiveColumns: filterSortColumns,
      globalFilterText,
      globalFilterMatch: () => props.globalFilterMatch ?? 'value',
      globalFilterEnabled,
      columnFilterEnabled,
      columnFilters,
      manualFiltering,
      isServerSide,
      dateRollover: engine.dateRollover,
    }) ?? null;
  const filteringAvailable = filterOrder !== null;
  const globalFilteredOrder = filterOrder ? filterOrder.globalFilteredOrder : baseOrder;
  const globalFilterStatus = filterOrder ? filterOrder.globalFilterStatus : () => 'idle' as const;
  const globalFilterProgress = filterOrder ? filterOrder.globalFilterProgress : () => 1;
  const relativeDateKey = filterOrder ? filterOrder.relativeDateKey : () => '';
  // ── 変更の追跡(trackChanges。1.8.0。React 版と同じ) ──
  //   実体は engine.changeTracker(core controllers/changeTracker)。グリッドの変更は履歴のコントローラが onGridRowsChange で
  //   知らせ(元に戻す / やり直す・applyRows も)、外からの rows の差し替えは控えません。clientSide + onRowsChange + rowKeyGetter
  //   のときだけ効きます(行のキーで追うため。serverSide は 1.8.0 では対象外)。機能セットに無ければ代役(何も控えない)。
  //   変更(1.13.0 / 差分の表示): 行の並びの段が比べた結果を読むので、行の並びより前に置きます(React 版と同じ)。
  const changeTrackingParts = features.changeTracking;
  const changeTracker = engine.changeTracker;
  // 追加(1.13.0 / 範囲の飾り): 範囲を枠へ直す計算(機能 rangeDecorations。枠の計算と描画は本体の層の所)。
  const rangeDecorationParts = features.rangeDecorations;
  const rangeDecorationResolver = rangeDecorationParts?.createRangeDecorationResolver() ?? null;
  const RangeDecorationFrames = rangeDecorationParts?.RangeDecorationFrames;
  const trackChangesOptions = createMemo(() =>
    typeof props.trackChanges === 'object' && props.trackChanges !== null ? props.trackChanges : null,
  );
  // 追加(1.13.0 / 差分の表示): baseline を渡すと、比べる相手が baseline になります(機能 diffView が要る)。baseline と比べる
  //   ときは onRowsChange が無くても効きます(見比べるだけの表。React 版と同じ)。
  const diffViewParts = features.diffView;
  const diffRequested = createMemo(() => trackChangesOptions()?.baseline !== undefined && diffViewParts !== undefined);
  const changeTrackingActive = createMemo(
    () =>
      isTrackChangesOn(props.trackChanges) &&
      changeTrackingParts !== undefined &&
      !isServerSide() &&
      props.rowKeyGetter !== undefined &&
      (props.onRowsChange != null || diffRequested()),
  );
  const diffActive = createMemo(() => changeTrackingActive() && diffRequested());
  // ── 追加(1.18.0): 画面で書けるメモ(cellNotes / onCellNotesChange)──
  //   機能セットに cellNotes があり、cellNotes か onCellNotesChange を渡し、rowKeyGetter があるときだけ効きます(メモは行のキー ×
  //   列のキーで持つため。React 版と同じ)。機能セットは作った後に変わらないので、無い構成では作りません。表(行のキー × 列のキー)は
  //   今の props から求めます(配列が変わったときだけ作り直す)。
  const cellNotesParts = features.cellNotes;
  const cellNotesController = cellNotesParts?.createCellNotesController<T>() ?? null;
  const cellNotesWanted = () => props.cellNotes !== undefined || props.onCellNotesChange !== undefined;
  const cellNotesActive = createMemo(
    () => cellNotesController !== null && cellNotesWanted() && props.rowKeyGetter !== undefined,
  );
  const cellNoteIndex = createMemo(() => cellNotesController?.resolveIndex(cellNotesActive(), props.cellNotes));
  // メモの画面の状態(開いているセルと位置。機能が無ければ閉じたまま)。
  const noteEditor = cellNotesController?.editor;
  const noteEditorSnapshot = noteEditor
    ? createExternalStoreSignal(noteEditor, 'noteEditorStore')
    : () => CLOSED_NOTE_EDITOR_SNAPSHOT;
  // 追加(1.10.0): trackChanges={{ rows: true }} で行の追加と削除も追う(React 版と同じ)。
  //   変更(1.13.0): baseline と比べるときは行の追加と削除もいつも追います(キーの比較で決まる)。
  const trackRowChanges = createMemo(
    () => changeTrackingActive() && (trackChangesOptions()?.rows === true || diffActive()),
  );
  const diffShowOriginal = createMemo(() => diffActive() && trackChangesOptions()?.showOriginal === true);
  const changeSnapshot = createExternalStoreSignal(changeTracker, 'changeTrackerStore');
  // 追加(1.13.0 / 差分の表示): baseline と比べた結果(比べ終えるたびに版が変わる)と、行の並びの差分の段の入力(changedOnly =
  //   変更のある行だけ・showRemoved = 削除の行を差し込む)。削除の行はデータの行と同じ条件で絞って並べ、行のグループ化・ラベル行・
  //   ツリーデータのときは差し込みません(React 版と同じ)。
  const diffChangedOnly = createMemo(() => diffActive() && trackChangesOptions()?.changedOnly === true);
  const diffShowRemovedRequested = createMemo(() => diffActive() && trackChangesOptions()?.showRemoved === true);
  const diffShowRemoved = createMemo(
    () => diffShowRemovedRequested() && !rowGroupingActive() && !labelRowEnabled() && !treeDataActive(),
  );
  const diffInfo = createMemo(() => {
    if (!diffActive()) {
      return null;
    }
    // 比べ終えるたびに読み直す(getDiff は変わる値を返す)。
    changeSnapshot();
    return changeTracker.getDiff?.() ?? null;
  });
  const diffStageInputs = createMemo(() => {
    const info = diffInfo();
    const changedOnly = diffChangedOnly();
    const showRemoved = diffShowRemoved();
    if (!info || (!changedOnly && !showRemoved)) {
      return null;
    }
    return {
      diff: info.result,
      baselineIndex: info.baselineIndex,
      changedOnly,
      showRemoved,
      filterSortColumns: filterSortColumns(),
      columnFilters: manualFiltering() || !filteringAvailable ? EMPTY_DIFF_COLUMN_FILTERS : columnFilters(),
      relativeDateKey: relativeDateKey(),
      globalFilterColumns: globalFilterColumns(),
      globalFilterMatch: props.globalFilterMatch ?? 'value',
      globalText: globalFilterEnabled() && !manualFiltering() && filteringAvailable ? globalFilterText() : '',
      sort: manualSorting() ? EMPTY_DIFF_SORT : ui().sort,
    };
  });
  const orderResolution = createMemo(() =>
    engine.rowPipeline.resolveOrder({
      rows: rows(),
      labelLayout: labelLayout(),
      filterSortColumns: filterSortColumns(),
      columnFilters: columnFilters(),
      globalFilteredOrder: globalFilteredOrder(),
      sort: ui().sort,
      rowDragAvailable: columnResolution().rowDragAvailable,
      manualFiltering: manualFiltering(),
      manualSorting: manualSorting(),
      relativeDateKey: relativeDateKey(),
      // 追加(1.9.0 / ツリーデータ): 全体を並べず、絞り込んだ行を rows の順で返します(きょうだいの中で並べるのは木の段)。
      treeActive: treeDataActive(),
      // 追加(1.13.0 / 差分の表示): changedOnly で変更のある行だけに絞ります。
      diff: diffStageInputs(),
      rowKeyGetter: resolvedRowKeyGetter(),
    }),
  );
  // 手動フィルターで rows が 0 件のとき、フィルターが載っていれば「一致する行がありません」を出す(絞り込みは外部で済んで
  //   いるため、rows.length === 0 だけでは区別できない。React 版と同じ)。
  const filterConditionsActive = () =>
    globalFilterText().trim().length > 0 || Object.keys(columnFilters()).length > 0;
  const manualFilterActive = () => manualFiltering() && filterConditionsActive();
  // 行ドラッグの合成列があるか(ガイド線を描くか)と、いま動かせるか(表示順が rows の順のとき = ソート / フィルターなし)。
  const rowDragAvailable = () => columnResolution().rowDragAvailable;
  const rowDragOperable = () => orderResolution().rowDragOperable;
  // 追加(1.9.0 / ツリーデータ): 木の段の入力。絞り込みの条件の文字列は、全体フィルターを時間分割で当てている途中は前の文字列の
  //   まま(rowPipeline の pending。条件だけ先に変わると、前の並びの行が全部「当たった行」になって木が一瞬全部開く。React 版と同じ)。
  const treeFilterSignature = createMemo(() =>
    treeDataActive()
      ? engine.rowPipeline.resolveTreeFilterSignature({
          manualFiltering: manualFiltering() || !filteringAvailable,
          globalText: globalFilterEnabled() ? globalFilterText() : '',
          columnFilters: columnFilters(),
          relativeDateKey: relativeDateKey(),
          pending: globalFilterStatus() === 'filtering',
          changedOnly: diffChangedOnly(),
        })
      : null,
  );
  const treeOpenState = createMemo(() => ui().treeOpen);
  const treeInputs = createMemo(() => {
    const options = props.treeData;
    return treeDataActive() && options
      ? {
          getParentKey: options.getParentKey,
          column: options.column,
          defaultOpenDepth: options.defaultOpenDepth ?? 'all',
          filterSignature: treeFilterSignature(),
          sortColumns: filterSortColumns(),
          treeOpen: treeOpenState(),
        }
      : null;
  });
  const clientRowModel = createMemo(() =>
    engine.rowPipeline.resolveClientSideRowModel({
      rows: rows(),
      order: orderResolution().order,
      rowGroupingActive: rowGroupingActive(),
      labelLayout: labelLayout(),
      labelSortMode: labelSortMode(),
      keepEmptySections: labelKeepEmptySections(),
      getLabel: labelGetLabel(),
      groupColumns: groupColumns(),
      aggColumns: aggColumns(),
      collapsedGroupKeys: ui().collapsedGroupKeys,
      rowKeyGetter: resolvedRowKeyGetter(),
      sort: ui().sort,
      // 手動ソートでは並べ替えていない(グループ / ラベル行の並びも同じ。React 版と同じ)。
      sortActive: !manualSorting() && ui().sort.length > 0,
      manualSorting: manualSorting(),
      // 追加(1.9.0 / ツリーデータ)
      tree: treeInputs(),
      // 追加(1.13.0 / 差分の表示): showRemoved で削除の行を差し込みます。
      diff: diffStageInputs(),
    }),
  );
  // 追加(1.9.0 / ツリーデータ): 木の段(ツリーデータが効いていなければ null。段のどれも変わらなければ同じオブジェクト)。
  //   ツリーデータでない表では行モデルを読みません(段を読む通知の effect が行モデルの後ろに回り、ほかの通知との順番が
  //   React 版と変わっていた)。
  const treeStage = createMemo(() => (treeDataActive() ? clientRowModel().tree : null));
  // ── サーバーサイドの行モデル(機能 features/serverSide) ──
  //   並び / 列フィルター / グローバルフィルターの状態から query を組み立て、debounce した query と安定したキーを行モデルの
  //   コントローラへ渡す(入力欄の文字はすぐ状態へ入り、サーバーへ送るのは打ち終わってから。React 版と同じ)。clientSide では
  //   空の query のまま。
  const liveServerSideQuery = createMemo(() =>
    engine.rowPipeline.resolveServerSideQuery({
      isServerSide: isServerSide(),
      globalFilterEnabled: globalFilterEnabled(),
      globalText: globalFilterText(),
      columnFilterEnabled: columnFilterEnabled(),
      columnFilters: columnFilters(),
      sortingEnabled: enableSorting(),
      sort: ui().sort,
      relativeDateKey: relativeDateKey(),
    }),
  );
  connectController(
    engine.serverSideQueryStore,
    () => ({ value: liveServerSideQuery(), enabled: isServerSide() }),
    'render',
    'serverSideQueryStore',
  );
  const serverSideQuerySnapshot = createExternalStoreSignal(engine.serverSideQueryStore, 'serverSideQueryStore');
  const serverSideQueryKey = createMemo(() => serverSideQuerySnapshot().queryKey);
  const serverSide = serverSideFeature?.createServerSide<T>(() => ({
    dataSource: props.dataSource,
    rowKeyGetter: resolvedRowKeyGetter(),
    query: serverSideQuerySnapshot().query,
    queryKey: serverSideQuerySnapshot().queryKey,
    refreshToken: props.serverSideRefreshToken,
    // 追加(1.5.0): 取り直しの間の見せ方('keep' = 新しい行が届くまで前の行を薄く見せる)。
    refetch: props.serverSideRefetch,
    onLoadError: inOwnTick(props.onServerSideLoadError),
    onWriteError: inOwnTick(props.onServerSideWriteError),
    // 書き戻しのセル単位の保存状態(pending → ok | failed)を saveStatusController へ。
    onWriteStateChange: engine.saveStatus.handle,
  }));
  // 追加(1.5.0 / serverSideRefetch="keep"): 取り直しの間に前の行を見せているか。見せている間は編集の開始・貼り付け・削除・
  //   フィルハンドルを止める(前の行の位置は新しい結果と合わない。行モデルも書かない)。表示(セルの読み取り専用の印 /
  //   aria-readonly / renderCell の readOnly)は変えない(React 版と同じ)。
  const refetchingRows = createMemo(() => isServerSide() && serverSide !== undefined && serverSide.refetching());
  // 変更(1.15.0): 読み込み中(loading)も止めます(差し替わる行へ書かないため。表示の読み取り専用の印は変えない。React 版と同じ)。
  const loading = () => props.loading ?? false;
  const editLocked = () => readOnly() || refetchingRows() || loading();
  // 変更(1.15.0 の実アプリの点検 PG1-01 / PG5-01): 確定の時点の編集可否(editController)には loading を入れない(読み込みが
  //   始まったときに開いていたエディタの確定は書く。React 版と同じ)。
  const editCommitLocked = () => readOnly() || refetchingRows();
  // 以降はすべてこの行モデル越しに読む。サーバーサイドでラベル行を使うときは述語のラッパ(ラベル行では getRow が undefined、
  //   getLabelRow が記述子)を被せる(React 版と同じ)。
  const baseRowModel = createMemo(() => {
    if (!isServerSide() || !serverSide) {
      return clientRowModel().rowModel;
    }
    const base = serverSide.rowModel();
    const isLabelRow = labelIsLabelRow();
    const getLabel = labelGetLabel();
    return isLabelRow && getLabel && labelRowFeature
      ? labelRowFeature.wrapRowModelWithLabelRows(base, isLabelRow, getLabel)
      : base;
  });
  // ── 追加(1.10.0): 入力行(newRow。React 版と同じ)──
  //   実体は engine.newRow(core engine/newRowController。機能 newRow が無ければ代役 = 入力行を足さない)。行モデルの最後に入力行を
  //   1 行足し(getRow は undefined = 件数・集計・コピー・検索・エクスポートに入らない)、下書きは store の view スライスに持ちます。
  //   clientSide + onRowsChange + createRow + rowKeyGetter で readOnly でないときだけ出し、行のグループ化(rowGroup)とは一緒に
  //   使えません(開発時に警告)。
  const newRowParts = features.newRow;
  const newRowGiven = () => props.newRow !== undefined && props.newRow !== false;
  const newRowHasRowGroup = () => !isServerSide() && clientRowModel().groupedDisplay != null;
  const newRowActive = createMemo(
    () =>
      newRowGiven() &&
      newRowParts !== undefined &&
      !isServerSide() &&
      props.onRowsChange != null &&
      props.createRow !== undefined &&
      props.rowKeyGetter !== undefined &&
      !readOnly() &&
      !newRowHasRowGroup(),
  );
  // ── 追加(1.15.0): ページ送り(pagination)と読み込み中(loading)。React 版と同じ ──
  //   ページ送りの実体は engine.pagination(core engine/paginationController。機能 pagination が無ければ代役 = 区切らない)。
  //   区切る前の行モデル(baseRowModel)を今のページだけの行モデルに包み(番号はページの中の番号)、入力行はその後ろ = 最後のページ
  //   だけに重ねます。公開の行の番号(ハンドル・通知・renderCell の ctx・aria-rowindex・行番号)は rowModel().pageStart を足した通し番号。
  const paginationParts = features.pagination;
  const paginationOptions = createMemo(() =>
    paginationParts ? paginationParts.resolvePaginationOptions(props.pagination) : null,
  );
  // 行の高さが変わる表(autoHeight)では autoPageSize を使わず pageSize(開発時に 1 回警告)。
  const autoPageSizeWanted = () => paginationOptions()?.autoPageSize === true;
  const autoPageSizeValue = createMemo(() =>
    autoPageSizeWanted() && !(props.autoHeight ?? false) && paginationParts
      ? paginationParts.resolveAutoPageSize(viewportHeight() - headerHeight(), rowHeight())
      : null,
  );
  const baseRowCount = createMemo(() => baseRowModel().getRowCount());
  const uiPage = createMemo(() => ui().page);
  const uiPageSize = createMemo(() => ui().pageSize);
  const pageWindow = createMemo(() =>
    engine.pagination.resolveWindow({
      active: paginationOptions() !== null,
      options: paginationOptions(),
      rowCount: baseRowCount(),
      page: uiPage(),
      pageSize: uiPageSize(),
      autoPageSize: autoPageSizeValue(),
    }),
  );
  const pageRowModel = createMemo(() => engine.pagination.wrapRowModel(baseRowModel(), pageWindow()));
  // 追加(1.15.0 の実アプリの点検 PG1-03): コピー / 切り取りを控えたページの先頭の行(ページ送りが無ければ 0。無いときは
  //   pageWindow を読まない)。
  const copyPageStart = () => (paginationOptions() === null ? 0 : (pageWindow()?.firstRow ?? 0));
  // 読み込み中: 行が無ければ骨組みの行(行モデルは空のまま、描く所だけ)、行があれば取り直しと同じ薄くする面と動く線。
  const loadingEmpty = createMemo(() => loading() && baseRowCount() === 0);
  const loadingWithRows = createMemo(() => loading() && baseRowCount() > 0);
  // 入力行は最後のページにだけ出します(ページの行の数には数えない)。読み込み中で行が無い間は出しません。
  const newRowShown = createMemo(() => {
    const window = pageWindow();
    return newRowActive() && !loadingEmpty() && (window === null || window.page === window.pageCount - 1);
  });
  const rowModel = createMemo(() => engine.newRow.wrapRowModel(pageRowModel(), newRowShown()));
  // 区切る前の行モデル(検索・条件付き書式の min / max・列幅の自動調整・行選択のすべて選ぶ)。ページ送りが無ければ rowModel のまま。
  const fullRowModel = createMemo(() => (pageWindow() === null ? rowModel() : baseRowModel()));
  // このページの先頭の行の通し番号(ページ送りが無ければ 0)。
  const pageStart = createMemo(() => rowModel().pageStart ?? 0);
  // 入力行の描画設定(行番号の読み上げの名前と、列ごとの空の入力行の文字。React 版と同じ)。
  const newRowLayer = createMemo((): GridBodyNewRowLayer<T> | undefined => {
    if (!newRowActive() || newRowParts === undefined) {
      return undefined;
    }
    // 入力行の文言は機能の既定(newRowFeature.localeText)が本体の既定に重ねてあります。
    const texts = localeTexts() as FeatureLocaleText<NonNullable<typeof newRowParts.localeText>>;
    const placeholderOption = typeof props.newRow === 'object' ? props.newRow.placeholder : undefined;
    const columnsNow = orderedColumns();
    const firstEditableKey = columnsNow[resolveFirstEditableColIndex(columnsNow, readOnly())]?.key;
    return {
      header: texts.newRowHeader,
      draftHeader: texts.newRowDraftHeader,
      placeholder: (column: GridColumn<T>) =>
        newRowParts.resolveNewRowPlaceholder(placeholderOption, texts.newRowPlaceholder, column, firstEditableKey),
    };
  });
  // 編集できるか: サーバーサイドで書き戻し先(dataSource.updateRows)が無い間は、すべてのセルを編集できない(書き戻せない編集を
  //   開かせない。編集の始まり方のすべてと、セルの readOnly の表示がここでそろう。React 版と同じ)。
  // 変更(1.9.0 / ツリーデータ): 子を持つ行の集計のある列(aggFunc)のセルは読み取り専用です(集計を出すので、編集・貼り付け・
  //   フィル・Delete の対象外。React 版と同じ)。
  const canEditCell = createMemo((): SpreadsheetGridProps<T>['canEditCell'] => {
    if (isServerSide() && !(serverSide?.canUpdateRows() ?? false)) {
      return NEVER_EDITABLE;
    }
    // 木の列(段の inputs.column)が変わったら作り直すために読みます。
    return treeStage() !== null && aggColumns().length > 0 && treeColumnKey() !== undefined
      ? (engine.rowPipeline.resolveTreeCanEditCell(
          props.canEditCell as unknown as Parameters<typeof engine.rowPipeline.resolveTreeCanEditCell>[0],
        ) as unknown as SpreadsheetGridProps<T>['canEditCell'])
      : props.canEditCell;
  });
  // サーバーサイドのセルの書き込み口(書き戻し先があるときだけ。編集 / 貼り付け / 消去 / チェックボックスは rows を作り直す代わりに
  //   ここへ書く。楽観更新・ロールバック・失敗の通知はコントローラ)。
  // 変更(1.15.0 / ページ送り): グリッドの中の書き込み(ページの中の番号)はページの先頭の行の番号を足して書きます(serverSide の
  //   行モデルは全部の行の番号)。命令的 API の setCellValues は全部の行の番号のまま(applyServerSideCellEditsAbsolute)。
  const applyServerSideCellEditsAbsolute = createMemo(() =>
    isServerSide() && serverSide?.canUpdateRows() ? serverSide.applyCellEdits : undefined,
  );
  const applyServerSideCellEdits = createMemo(() => {
    const absolute = applyServerSideCellEditsAbsolute();
    const offset = pageStart();
    return absolute === undefined || offset === 0
      ? absolute
      : (edits: Parameters<typeof absolute>[0], onSettled?: (saved: boolean) => void) =>
          absolute(
            edits.map((edit) => ({ ...edit, viewIndex: edit.viewIndex + offset })),
            onSettled,
          );
  });
  const viewRowCount = createMemo(() => rowModel().getRowCount());
  // 追加(1.15.0 / ページ送り): 読み上げの行の数(aria-rowcount と本体より下の行の aria-rowindex)。行の aria-rowindex は通し番号なので、
  //   ページ送りのときは全ページの行(入力行を含む)で数えます(React 版と同じ)。
  const ariaBodyRowCount = createMemo(() => {
    const window = pageWindow();
    return window === null ? viewRowCount() : window.rowCount + (newRowActive() && !loadingEmpty() ? 1 : 0);
  });
  const viewColCount = () => orderedColumns().length;
  const order = () => orderResolution().order;
  // グループのツリー(命令的 API の一括の開閉 / getGroupRows。グループ化していなければ null)と、グループ行を除くデータ行の数
  //   (行の選択の件数 / バーの件数。表示行の数 viewRowCount はグループ行込みで、仮想化・ヒットテスト・キー操作の範囲はそちら)。
  const groupTree = () => clientRowModel().groupTree;
  // ラベル行の表示順(ラベル行の view index の並びなど。ラベル行が無い / グループ化しているときは null)。
  const labelDisplay = () => clientRowModel().labelDisplay;
  // 変更(1.13.0 / 差分の表示): 行番号を飛ばすビューの行(削除の行も行番号を取らない。React 版の numberSkipViewIndexes)。
  const removedViewIndexes = () => clientRowModel().removedViewIndexes;
  const labelViewIndexes = createMemo(() => labelDisplay()?.labelViewIndexes ?? removedViewIndexes() ?? undefined);
  // 変更(1.9.0 / ツリーデータ): ツリーデータのときは当たった行の数(閉じた中の行も、当たった行の下の行も数え、当たった行までの
  //   親は数えない)。
  const leafRowCount = createMemo(() => {
    const tree = treeStage();
    if (tree) {
      return tree.visibility.matchedCount;
    }
    // 変更(1.10.0 / 入力行): 入力行は数えません(データの行の数。React 版と同じ)。
    // 変更(1.15.0 / ページ送り): 区切る前の行の数(入力行は数えない)。
    return clientRowModel().groupedDisplay || clientRowModel().labelDisplay || removedViewIndexes()
      ? order().length
      : baseRowCount();
  });
  // グループ行の開閉(開閉のボタン / 行のダブルクリック / アクティブセルの Enter・Space)。
  const handleGroupToggle = (groupKey: string) => dispatch(gridActions.toggleGroupCollapsed(groupKey));
  const groupingFeature = features.grouping;
  // 表示順(配列)が変わったときだけ作り直す(orderResolution は ui() を読むので、アクティブセルが動くたびに計算し直す。
  //   中の order の配列は同じなので、その参照で受ける。段 3-4 / S5-22)。
  const orderArray = createMemo(() => order());
  // 変更(1.9.0 の点検 案 A): ツリーデータのときは当たった行(当たった行の下の行を含み、見せる親は入れない。バーの件数と同じ)。
  const getFilteredRows = createMemo(() => {
    const currentOrder = treeStage()?.visibility.matchedOrder ?? orderArray();
    const currentRows = rows();
    let cache: T[] | null = null;
    return () => (cache ??= Array.from(currentOrder, (sourceIndex) => currentRows[sourceIndex] as T));
  });

  // 表示行数 / 列数が減ったら選択を範囲内へ詰める(React 版の useEffect と同じ)。
  //   変更(段 3-6): 詰めた選択はグリッドの store の今の選択で決まる(reducer が読む。primitives/effectApply)。
  createEffect(
    () => [viewRowCount(), viewColCount()] as const,
    outsideGraphApply(([rowCount, colCount]: readonly [number, number]) => {
      dispatch(gridActions.clampSelectionToRowCount(rowCount, colCount));
    }),
    { name: 'clampSelectionToRowCount' },
  );

  // 追加(1.13.0 のレビュー DB-2): 差分の表示で、アクティブセルの行が削除の行になったら(アクティブセルの行を消した・削除の行を
  //   見せ始めた)、すぐ下(無ければ上)のデータの行へ移します(React 版と同じ)。
  createEffect(
    () => (removedViewIndexes() === null ? null : rowModel()),
    outsideGraphApply((model: RowModel<T> | null) => {
      if (model === null) {
        return;
      }
      const activeCell = store.getState().activeCell;
      const row = activeCell === null ? null : resolveRowOffRemovedRow(model, activeCell.row);
      if (row !== null) {
        dispatch(gridActions.followActiveRow(row, model.getRowCount()));
      }
    }),
    { name: 'moveActiveCellOffRemovedRow' },
  );

  // ── 縦のレイアウト(行の仮想化は core が計算する) ──
  //   auto-height(行の高さの実測)は機能(features.autoHeight)。無い構成では createSpreadsheetGrid が autoHeight を
  //   false にし、エンジンの実測は代役(測らない)、縦のレイアウトも auto-height を使わない(React 版と同じ)。
  //   実測の version(prefix の更新)/ nonce(中身の変化)を購読して、縦のレイアウトの計算し直しと測り直しのきっかけにします。
  const autoHeightSnapshot = createExternalStoreSignal(engine.autoHeightMeasurer, 'autoHeightStore');
  // 追加(1.15.0 / 読み込み中): 行が無い間は骨組みの行を描きます(縦の配置と本体の層だけに、未ロードの行だけの行モデルを渡す)。
  //   ページ送りのときのラベル行の高さは今のページの中の番号で(React 版と同じ)。
  const loadingPlaceholderCount = createMemo(() =>
    loadingEmpty() ? resolveLoadingPlaceholderRows(viewportHeight() - headerHeight(), rowHeight()) : 0,
  );
  const loadingPlaceholderModel = createMemo(() => {
    const count = loadingPlaceholderCount();
    return count > 0 ? createLoadingPlaceholderRowModel<T>(count) : null;
  });
  const layoutRowModel = createMemo(() => loadingPlaceholderModel() ?? rowModel());
  const layoutRowCount = createMemo(() => (loadingPlaceholderModel() ? loadingPlaceholderCount() : viewRowCount()));
  const pageLabelDisplay = createMemo(() => {
    const display = labelDisplay();
    const window = pageWindow();
    return display && window ? sliceLabelDisplayForPage(display, window) : display;
  });
  const vertical = createMemo(() =>
    engine.resolveVerticalLayout({
      isServerSide: isServerSide(),
      autoHeight: props.autoHeight ?? false,
      visibleColumns: visibleColumns(),
      viewRowCount: layoutRowCount(),
      estimateRowHeight: props.estimateRowHeight ?? rowHeight(),
      rowHeight: rowHeight(),
      headerHeight: headerHeight(),
      viewportHeight: viewportHeight(),
      scrollTop: viewScrollTop(),
      rowModel: layoutRowModel(),
      measuredHeights: engine.autoHeightMeasurer.measuredHeights,
      autoHeightVersion: autoHeightSnapshot().version,
      detailRowEnabled: detailRowEnabled(),
      expandedDetailRowKeys: ui().expandedDetailRowKeys,
      detailHeight: props.detailRow?.height ?? DEFAULT_DETAIL_ROW_HEIGHT,
      detailIsExpandable: props.detailRow?.isExpandable,
      detailIndexCacheRef: engine.detailIndexCache,
      labelDisplay: pageLabelDisplay(),
      labelRowHeight: labelRowHeightOption(),
      maxBodyPx: viewMaxBodyPx(),
    }),
  );
  // 開発時の警告(React 版の GridShell.tsx と同じ条件と文言。本番では何もしない)。
  createShellDevWarnings({
    filteringAvailable: features.filtering !== undefined,
    isServerSide,
    groupColumnCount: () => groupColumns().length,
    rowGroupingActive,
    labelRowEnabled,
    autoHeight: () => props.autoHeight ?? false,
    hasAutoHeightColumn: () => vertical().hasAutoHeightColumn,
    viewRowCount,
    detailRowEnabled,
    detailExtraCount: () => vertical().detailExtras.length,
    detailActive: () => vertical().detailActive,
    // 追加(1.15.0 / ページ送り): autoPageSize は行の高さが変わる表では使えない(pageSize で区切る)。
    autoPageSizeWithAutoHeight: () => autoPageSizeWanted() && (props.autoHeight ?? false),
    maxBodyPx: () => viewMaxBodyPx() ?? MAX_BODY_PX,
    globalFilterText,
    columnFilterCount: () => Object.keys(columnFilters()).length,
    trackChangesUnavailable: () =>
      !isTrackChangesOn(props.trackChanges) || features.changeTracking === undefined
        ? null
        : isServerSide()
          ? 'serverSide'
          : props.rowKeyGetter === undefined
            ? 'rowKeyGetter'
            : props.onRowsChange == null && !diffRequested()
              ? 'onRowsChange'
              : null,
    // 追加(1.12.0 / 検索と置換): 置換を serverSide で使った(機能があるときだけ。React 版と同じ条件と文言)。
    findReplaceOnServerSide: () =>
      typeof props.find === 'object' &&
      props.find !== null &&
      props.find.replace === true &&
      features.find !== undefined &&
      features.findReplace !== undefined &&
      isServerSide(),
    // 追加(1.10.0 / 入力行): 入力行が出ない理由(機能があり newRow を指定したときだけ。React 版と同じ条件と文言)。
    newRowUnavailable: () => {
      if (!newRowGiven() || newRowParts === undefined) {
        return null;
      }
      if (isServerSide()) {
        return 'serverSide';
      }
      if (newRowHasRowGroup()) {
        return 'rowGroup';
      }
      const missing = [
        props.onRowsChange == null ? 'onRowsChange' : null,
        props.createRow === undefined ? 'createRow' : null,
        props.rowKeyGetter === undefined ? 'rowKeyGetter' : null,
      ]
        .filter((name) => name !== null)
        .join(' / ');
      return missing === '' ? null : { missing };
    },
    // 追加(1.11.0 / 複数選択): 複数選択の列でこの版では効かない書き方(allowFreeText / fillRow / rowGroup。React 版と同じ)。
    multiSelectWarnings: () => describeMultiSelectColumnProblems(props.columns as unknown as UnboundGridColumn<T>[]),
    // 追加(1.13.0 / 差分の表示): showRemoved が効かない組み合わせ(行のグループ化・ラベル行・ツリーデータ)。
    diffShowRemovedBlocked: () => diffShowRemovedRequested() && !diffShowRemoved(),
    // 追加(1.13.0 / 範囲の飾り)
    rangeDecorationCount: () => (rangeDecorationResolver ? (props.rangeDecorations?.length ?? 0) : 0),
    rangeDecorationWarnCount: rangeDecorationResolver?.warnCount ?? Number.POSITIVE_INFINITY,
    rangeDecorationWithoutRowKeysWarning: rangeDecorationResolver?.withoutRowKeysWarning,
    hasRowKeyGetter: () => props.rowKeyGetter !== undefined,
    // 追加(1.18.0 / 画面で書けるメモ)
    cellNotesWithoutRowKeyGetter: () => cellNotesParts !== undefined && cellNotesWanted() && props.rowKeyGetter === undefined,
    // 追加(1.16.0 / セルの結合): serverSide では結ばない(React 版と同じ)。
    cellSpanWarnings: () =>
      engine.cellSpan.warnings({
        isServerSide: isServerSide(),
        columns: props.columns as unknown as UnboundGridColumn<T>[],
        // 追加(1.16.0 の実アプリの点検 CS3-04): 木の列に書いた結合も警告(React 版と同じ)。
        treeColumnKey: treeColumnKey(),
      }),
    // 追加(1.9.0 / ツリーデータ): 一緒に使えないもの・効かない理由と、木の形の問題(親のキーが rows に無い行・循環・同じキーの行)。
    treeDataWarnings: () => {
      const parts = treeDataParts;
      if (!parts || props.treeData == null) {
        return NO_TREE_DATA_WARNINGS;
      }
      const problems = parts.resolveTreeDataProblems({
        isServerSide: isServerSide(),
        hasRowKeyGetter: props.rowKeyGetter != null,
        hasRowGroup: props.columns.some((column) => column.rowGroup === true),
        hasLabelRow: props.labelRow?.isLabelRow != null,
        hasRowDrag: props.enableRowDrag ?? false,
        // 追加(1.9.0 の点検 T4-02 / T5-07): treeData.column の列が columns にあるか。
        hasTreeColumn: props.columns.some((column) => column.key === props.treeData?.column),
      });
      const warnings = problems.map((problem) => ({
        id: `treeData:${problem}`,
        message: parts.describeTreeDataProblem(problem, props.treeData?.column),
      }));
      const structure = treeStage()?.structure;
      return structure ? [...warnings, ...parts.describeTreeStructureProblems(structure)] : warnings;
    },
  });
  // ラベル行の縦スクロールの固定(labelRow.sticky)。scrollTop(論理)から今のセクションのラベル行と押し上げる量を求めて、各ペインの
  //   固定の層へ渡します。固定の帯がヘッダーの直下で行を隠す高さ(stickyTopInset)は、アクティブセルの追従と scrollToRow /
  //   scrollToCell が上へ見せる行を帯の裏に置かないために使います(React 版と同じ)。
  // 変更(1.15.0 / ページ送り): ラベル行は今のページの中の番号で決め、ページがラベル行で始まらないときは前のページから続く区切りの
  //   名前を出します(スクロールが先頭のときは出さない。labelViewIndex は負 = ページの中の番号。React 版と同じ)。
  const carriedStickyLabel = createMemo(() => {
    const display = labelDisplay();
    const window = pageWindow();
    if (!labelSticky() || !display || !window || !labelRowFeature) {
      return null;
    }
    const index = resolveCarriedLabelIndex(display.labelViewIndexes, window);
    const base = baseRowModel();
    const descriptor = index >= 0 ? base.getLabelRow?.(index) : undefined;
    if (!descriptor) {
      return null;
    }
    const heightOption = labelRowHeightOption();
    const height = typeof heightOption === 'function' ? heightOption(descriptor.row) : (heightOption ?? rowHeight());
    return {
      viewIndex: index - window.firstRow,
      height,
      descriptor,
      rowKey: base.getRowKey(index) ?? index,
    };
  });
  const stickyLabelIndexes = createMemo(() => {
    // ページ送りのときは今のページの中のラベル行(番号はページの中の番号)。
    const indexes = pageLabelDisplay()?.labelViewIndexes;
    if (!labelSticky() || !labelRowFeature || !indexes) {
      return null;
    }
    return indexes.length > 0 || carriedStickyLabel() !== null ? indexes : null;
  });
  const stickyLabelEntry = createMemo((): GridStickyLabelEntry<T> | null => {
    const indexes = stickyLabelIndexes();
    if (!indexes || !labelRowFeature) {
      return null;
    }
    const carriedLabel = carriedStickyLabel();
    const resolution = resolvePagedStickyLabel(
      labelRowFeature.resolveStickyLabel,
      indexes,
      carriedLabel,
      vertical().rowMetrics,
      physicalToLogicalScrollTop(viewScrollTop(), vertical().verticalScaleFactor),
    );
    if (!resolution) {
      return null;
    }
    const model = rowModel();
    const carried = carriedLabel !== null && resolution.labelViewIndex === carriedLabel.viewIndex;
    const descriptor = carried ? carriedLabel.descriptor : model.getLabelRow?.(resolution.labelViewIndex);
    if (!descriptor) {
      return null;
    }
    return {
      labelRow: descriptor,
      rowIndex: resolution.labelViewIndex,
      rowKey: carried ? carriedLabel.rowKey : (model.getRowKey(resolution.labelViewIndex) ?? resolution.labelViewIndex),
      height: resolution.height,
      pushOffset: resolution.pushOffset,
    };
  });
  const stickyTopInset = createMemo((): StickyTopInset | undefined => {
    const indexes = stickyLabelIndexes();
    const feature = labelRowFeature;
    if (!indexes || !feature) {
      return undefined;
    }
    const rowMetrics = vertical().rowMetrics;
    const carriedLabel = carriedStickyLabel();
    const resolveAt = (top: number) =>
      resolvePagedStickyLabel(feature.resolveStickyLabel, indexes, carriedLabel, rowMetrics, top);
    return {
      visibleAt: (logicalScrollTop) => {
        const resolution = resolveAt(logicalScrollTop);
        return resolution ? Math.max(resolution.height - resolution.pushOffset, 0) : 0;
      },
      // 上端が rowTop の行を可視域の先頭に置いたときの帯(その行が属するセクションのラベル。行がラベル行なら無し)。
      coveringRowAt: (rowTop) => resolveAt(rowTop)?.height ?? 0,
    };
  });
  // 条件付き書式の機能(機能セットは作ったときに決まる)と、列ごとの min / max(ビューの行から。中身が同じなら同じ参照)。
  const conditionalFormatFeature = features.conditionalFormat;
  // 追加(1.11.0 / 複数選択): セルのチップとエディタの部品(機能が無ければセルは文字、エディタは文字の入力欄)。
  const multiSelectParts = features.multiSelect;
  // 変更(1.15.0 / ページ送り): min / max は全ページの行で(ページを替えてもデータバーの長さと色が変わらないように。React 版と同じ)。
  const conditionalFormatStats = createMemo(() => engine.resolveConditionalFormatStats(fullRowModel(), orderedColumns()));
  // 合計行のセルの値(フィルター後のデータ行 = order から集計)と見出しを出す列。中身が同じなら同じ参照(React 版と同じ)。
  const totalRowCells = createMemo(() =>
    totalRowEnabled()
      ? engine.resolveTotalRowCells({
          rows: rows(),
          // サーバーサイドは values だけ(rows が無いので集計しない。React 版と同じ)。
          // 変更(1.9.0 / ツリーデータ): ツリーデータのときは当たった末端の行だけ(親の集計と二重に数えない)。
          order: isServerSide() ? null : (treeStage()?.visibility.matchedLeafOrder ?? order()),
          columns: orderedColumns(),
          values: totalRowOptions()?.values,
        })
      : EMPTY_TOTAL_ROW_CELLS,
  );
  const totalRowLabelColumnKey = createMemo(() =>
    totalRowFeature ? totalRowFeature.resolveTotalRowLabelColumnKey(orderedColumns(), totalRowCells()) : null,
  );
  // ── 列幅の自動調整(機能 features/columnAutosize) ──
  //   計測の時間分割ランナー(core)。合計行の表示(値と見出し / 見出しを出す列はその文言)・状態チップの枠・固定行も幅に
  //   収めます(React 版と同じ)。機能セットに無ければ境界のダブルクリックは通常のリサイズ、autoSizeColumns は false 扱い。
  const columnAutosizeFeature = features.columnAutosize;
  const totalRowAutosizeTexts = createMemo(() => {
    if (!totalRowEnabled() || !totalRowFeature) {
      return undefined;
    }
    const { formatTotalRowCellText, resolveTotalRowCaption } = totalRowFeature;
    const cells = totalRowCells();
    const labelColumnKey = totalRowLabelColumnKey();
    const texts = new Map<string, AutosizeTotalRowText>();
    for (const column of orderedColumns()) {
      const cell = cells.get(column.key);
      if (cell) {
        const text = formatTotalRowCellText(column, cell);
        texts.set(column.key, { text, caption: text !== '' ? resolveTotalRowCaption(cell.kind, localeTexts()) : undefined });
      } else if (column.key === labelColumnKey) {
        texts.set(column.key, { text: totalRowLabel() });
      }
    }
    return texts;
  });
  const pinnedAutosizeRows = createMemo(() =>
    pinnedTop() || pinnedBottom() ? [...(pinnedTop() ?? []), ...(pinnedBottom() ?? [])] : undefined,
  );
  // 状態チップ(conditionalFormat.chips)のセルをチップの枠(余白とアイコン)ごと測るための中身。セルの描画と同じ文脈で
  //   チップを決めます(選択などの状態は false)。条件付き書式の機能が無ければ渡しません(文字だけを測る)。
  const autosizeChipOf = createMemo((): AutosizeChipOf<T> | undefined => {
    const chipFeature = conditionalFormatFeature;
    if (!chipFeature) {
      return undefined;
    }
    // 変更(1.15.0 / ページ送り): 列幅の自動調整は全ページの行で測るので、区切る前の行モデル(番号は通し番号)。
    const model = fullRowModel();
    const columnsNow = orderedColumns();
    const keyGetter = resolvedRowKeyGetter();
    const topCount = pinnedTopCount();
    return (row, column, viewIndex) => {
      const chips = column.conditionalFormat?.chips;
      if (!chips) {
        return null;
      }
      const colIndex = columnsNow.findIndex((candidate) => candidate.key === column.key);
      const value = getCellValue(row, column);
      // 固定行は負の index(-1 - 上 + 下の通し番号)で来るので、本体の rowModel を引かず、描くときと同じ文脈(固定行の中の
      //   位置・行キー・pinned)を作ります。
      if (viewIndex < 0) {
        const pinnedIndex = -1 - viewIndex;
        const pinned = pinnedIndex < topCount ? 'top' : 'bottom';
        const index = pinned === 'top' ? pinnedIndex : pinnedIndex - topCount;
        const spec = chipFeature.resolveChipSpec<T>(chips, {
          row,
          rowIndex: index,
          sourceRowIndex: index,
          rowKey: keyGetter(row, index),
          colIndex,
          value,
          column,
          isActive: false,
          isSelected: false,
          isEditing: false,
          readOnly: true,
          pinned,
        });
        return spec ? { label: spec.label, icon: spec.icon !== false } : null;
      }
      const spec = chipFeature.resolveChipSpec<T>(chips, {
        row,
        rowIndex: viewIndex,
        // 変更(1.10.0 / 入力行): 入力行の下書きの行は sourceRowIndex が -1、rowKey はその行の rowKeyGetter の値(React 版と同じ)。
        ...resolveCanEditCellContext(model, viewIndex),
        colIndex,
        value,
        column,
        isActive: false,
        isSelected: false,
        isEditing: false,
        readOnly: false,
      });
      return spec ? { label: spec.label, icon: spec.icon !== false } : null;
    };
  });
  const columnAutosize = columnAutosizeFeature?.createColumnAutosize<T>(() => ({
    // 変更(1.15.0 / ページ送り): 全ページの行で測ります(ページを替えても列の幅が変わらないように)。
    rowModel: fullRowModel(),
    gridRootRef,
    columnWidths: paneResolution().effectiveColumnWidths,
    dispatch,
    totalRowTexts: totalRowAutosizeTexts(),
    chipOf: autosizeChipOf(),
    pinnedRows: pinnedAutosizeRows(),
    // 追加(1.9.0 / ツリーデータ): 木の列は字下げと開閉の印の幅も足します(見えている行の一番深い字下げ)。
    cellLeadingWidth: engine.rowPipeline.resolveTreeAutosizeLeadingWidth(treeStage(), treeColumnKey()),
    // 子を持つ行の集計のセルは集計の文字で測ります(React 版と同じ)。
    aggregateTextOf: engine.rowPipeline.resolveTreeAutosizeAggregateText(treeStage(), localeTexts()),
  }));
  const isAutosizing = () => columnAutosize?.isAutosizing() ?? false;
  // データを入れたときの列幅の自動調整(autoSizeColumns × rows の変化。core の宣言的なトリガー。React 版と同じくコミットの
  //   後 = 'effect' で測る)。
  connectController(
    engine.autoSizeOnData,
    () => ({
      mode: columnAutosize ? (props.autoSizeColumns ?? false) : false,
      isServerSide: isServerSide(),
      rows: rows(),
      visibleColumns: visibleColumns(),
      runAutosize: columnAutosize?.runAutosize ?? (() => Promise.resolve()),
      gridRootRef,
    }),
    'effect',
    'autoSizeOnData',
  );
  const totalRowSlotSignature = createMemo(() => serializeSlotValue(totalRowOptions()?.className));
  const totalRowSlot = createMemo(() => resolveSlotFromSignature<JSX.CSSProperties>(totalRowSlotSignature()));
  // エクスポートの includeTotalRow / includePinnedRows で出す行。
  const totalRowExport = createMemo(() =>
    totalRowEnabled() ? { cells: totalRowCells(), label: totalRowLabel() } : undefined,
  );
  const pinnedRowsExport = createMemo(() =>
    pinnedTop() || pinnedBottom()
      ? { top: pinnedTop() ?? [], bottom: pinnedBottom() ?? [], bottomAfterTotal: pinnedBelowTotal() }
      : undefined,
  );
  // スクロール位置インジケーター(機能 features/scrollHint。無い構成では常に null = ネイティブのスクロールバー)。表示行数が
  //   minRows 未満のあいだは待機(React 版と同じ)。
  const scrollHintFeature = features.scrollHint;
  const findFeature = features.find;
  const imeFeature = features.imeDirectInput;
  const resolvedScrollHint = createMemo(() =>
    scrollHintFeature ? scrollHintFeature.resolveScrollHintOptions<T, SolidGridTypes>(props.scrollHint) : null,
  );
  const activeScrollHint = createMemo(() => {
    const resolved = resolvedScrollHint();
    return resolved !== null && viewRowCount() >= resolved.minRows ? resolved : null;
  });
  const customScrollbar = createMemo(() => activeScrollHint()?.scrollbar === true);
  // auto-height が効いているか(真偽値だけの memo。すべてのセルが読むので、vertical の変化のたびに全セルを走らせない)。
  const autoHeightActive = createMemo(() => vertical().autoHeightActive);
  // 描く行(React 版の GridBodyLayer が virtualRowIndexes に無い行を飛ばすのと同じ)と、対応に使う rowKey。
  const bodyRows = createMemo((): GridBodyRowItem[] => {
    const { virtualRows, virtualRowIndexes } = vertical();
    // 変更(1.15.0 / 読み込み中): 行が無い読み込み中は骨組みの行だけの行モデル(すべて読み込み中の行)。
    const model = layoutRowModel();
    const serverSideActive = isServerSide() || loadingEmpty();
    const items: GridBodyRowItem[] = [];
    // 追加(1.10.0 / 入力行): 入力行の番号(無ければ -1)。キーは入力行で一定(打っている間に要素を作り直さない。React 版の key と同じ)。
    const entryIndex = model.newRow?.index ?? -1;
    for (const virtualRow of virtualRows) {
      if (!virtualRowIndexes.has(virtualRow.index)) {
        continue;
      }
      if (virtualRow.index === entryIndex) {
        items.push({
          index: virtualRow.index,
          start: virtualRow.start,
          size: virtualRow.size,
          key: String(NEW_ROW_KEY),
          skeleton: false,
          newRow: true,
        });
        continue;
      }
      // サーバーサイドでまだ届いていない行は読み込み中の行。キーはデータ行のキー(1 始まりの id など)とぶつからないよう
      //   名前空間を分ける(React 版と同じ `__ssg_skeleton__:<位置>`)。
      const skeleton =
        serverSideActive &&
        model.getRow(virtualRow.index) === undefined &&
        model.getLabelRow?.(virtualRow.index) === undefined;
      items.push({
        index: virtualRow.index,
        start: virtualRow.start,
        size: virtualRow.size,
        key: skeleton
          ? `__ssg_skeleton__:${virtualRow.index}`
          : String(model.getRowKey(virtualRow.index) ?? virtualRow.index),
        skeleton,
      });
    }
    return items;
  });

  // auto-height の測り方は core controllers/autoHeightMeasurer(描いたセルの器を測り、行高ストアへ入れ、上の行の高さが
  //   変わったら見ている行がずれないよう scrollTop を合わせる)。React 版はコミット後・描く前のレイアウト effect で update
  //   しますが、Solid では描画の段の effect が新しい行の DOM より先に走りうるので、DOM を書き終えた後の effect で呼びます
  //   (同じマイクロタスクの中 = 画面に出る前)。
  connectController(
    engine.autoHeightMeasurer,
    () => ({
      scrollContainerRef,
      autoHeightActive: vertical().autoHeightActive,
      minRowHeight: rowHeight(),
      rowHeightStore: vertical().rowHeightStore,
      rowMetrics: vertical().rowMetrics,
      rowModel: rowModel(),
      virtualRows: vertical().virtualRows,
      viewportHeight: view().viewportHeight,
      version: autoHeightSnapshot().version,
      nonce: autoHeightSnapshot().nonce,
    }),
    'effect',
    'autoHeightMeasurer',
  );

  // ── スクロールの同期(見える大きさ / scrollTop を view スライスへ) ──
  //   'effect' の時機で渡す(React 版のレイアウト effect と同じく DOM を書き終えた後)。合計行 / 下の固定行が出たり高くなったり
  //   したときの update は、末尾にいたら増えた後の scrollHeight で末尾へ留める(core の scrollSyncController)。render の時機
  //   だと DOM がまだ前の高さで、末尾から外れていた(段階 3-2)。
  connectController(engine.scrollSync, () => ({
    scrollContainerRef,
    setViewState: store.setViewState,
    onScroll: inOwnTick(props.onScroll),
    // 見える高さは下端に固定する行(合計行 / 下の固定行)に隠れるぶんを除く。
    footerHeight: footerHeight(),
  }), 'effect', 'scrollSync');

  // ── サーバーサイドの行モデルへの読み込みの依頼と、query が変わったときの後始末(React 版と同じ) ──
  //   query(debounce した queryKey)が変わったら先頭へスクロールを戻す(結果が総入れ替えになるので、同じ位置に別の行が来る
  //   違和感を避ける)。マウントのときは scrollTop がもう 0 なので何も変わらない。前に見たキーと比べ、本当に変わったときだけ。
  let lastServerSideQueryKey: string | null = null;
  createEffect(
    () => (isServerSide() ? serverSideQueryKey() : null),
    (key) => {
      if (key === null) {
        lastServerSideQueryKey = null;
        return;
      }
      const previousKey = lastServerSideQueryKey;
      lastServerSideQueryKey = key;
      if (previousKey === key) {
        return;
      }
      const element = scrollContainerRef.current;
      if (element) {
        element.scrollTop = 0;
      }
      // scroll イベントを待たずに view スライスも 0 へ(1 フレーム遅れないように)。
      store.setViewState({ scrollTop: 0 });
    },
    { name: 'serverSideQueryReset' },
  );
  // query が変わったら展開行をすべて閉じる(結果が総入れ替えになり、届いていない行があるのでキーから位置を探せず、古い位置の
  //   まま別の行の下にカードが残りうるため)。空から空は reducer が何もしない。
  let lastDetailQueryKey: string | null = null;
  createEffect(
    () => (isServerSide() && detailRowEnabled() ? serverSideQueryKey() : null),
    (key) => {
      if (key === null) {
        lastDetailQueryKey = null;
        return;
      }
      const previousKey = lastDetailQueryKey;
      lastDetailQueryKey = key;
      if (previousKey === key) {
        return;
      }
      engine.detailIndexCache.reset();
      dispatch(gridActions.setExpandedDetailRowKeys(new Set<GridRowKey>()));
    },
    { name: 'detailRowsQueryReset' },
  );
  // 描く窓(overscan 込み)の行を行モデルへ知らせる(届いていないブロックを読み込む。end は含まない)。queryKey も見るのは、
  //   query が変わってキャッシュを捨てた直後に窓が同じでも(先頭のまま件数も同じなど)読み込み直すため。
  const windowFirstRow = createMemo(() => vertical().windowFirstRow);
  const windowLastRow = createMemo(() => vertical().windowLastRow);
  // 変更(1.15.0 / ページ送り): 窓はページの中の番号なので、ページの先頭の行を足して通し番号のブロックを頼みます(React 版と同じ)。
  createEffect(
    () => [isServerSide(), windowFirstRow(), windowLastRow(), pageStart(), serverSideQueryKey()] as const,
    ([serverSideActive, firstRow, lastRow, offset]) => {
      if (!serverSideActive || !serverSide || lastRow < firstRow) {
        return;
      }
      serverSide.requestRange(firstRow + offset, lastRow + 1 + offset);
    },
    { name: 'serverSideRequestRange' },
  );

  // ── 列の横の仮想化 ──
  const columnMeasurements = createMemo(() =>
    buildColumnMeasurements(visibleColumns(), paneResolution().effectiveColumnWidths),
  );
  // core の viewportSyncController は列の幅の表が変わると measure() を呼ぶ(React 版の描いた後の測り直し)。Solid 版は
  //   columnVirtualizer の items() の中で同じ流れで測り直すので、ここでは何もしない(primitives/columnVirtualizer の measureKey)。
  const measuredByColumnVirtualizer = { measure: () => {} };
  const centerEntries = () => paneLayout().center.entries;
  const columnVirtualizer = createColumnVirtualizer<HTMLDivElement>(() => {
    const entries = centerEntries();
    return {
      horizontal: true,
      count: entries.length,
      getScrollElement: () => scrollContainerRef.current,
      estimateSize: (index: number) => entries[index]?.paneLocalSize ?? entries[index]?.column.width ?? 120,
      overscan: 8,
      scrollMargin: paneResolution().leftPaneTotalWidth,
      // 列の幅が変わったら items() の中で測り直す(下の viewportSync には何もしない measure を渡す)。
      measureKey: columnMeasurements(),
    };
  });
  const centerRenderEntries = createMemo(() => {
    const entries = centerEntries();
    return columnVirtualizer
      .items()
      .map((item) => entries[item.index])
      .filter((entry): entry is PaneColumnEntry<T> => Boolean(entry));
  });
  // ── セルの結合(1.16.0 / cellSpan。React 版と同じ) ──
  // 結合の表(core engine/cellSpanController。機能 cellSpan が無ければ代役 = 何もしない表)。serverSide・読み込み中の骨組み・行を
  //   引いている間は結ばない(行のドラッグは始める前に結合を外して描き直す)。描いた表はエンジンの reducer の包み(選択を広げる・
  //   アクティブセルを左上へ)・キー・書き込みが読む。
  const cellSpanParts = features.cellSpan;
  const [rowDragging, setRowDragging] = createSignal(false, { name: 'cellSpanRowDragging' });
  //   結合の列が無い表(ほとんどの表)は行モデル・縦の配置・木を読みません(購読を増やさない = 1.15.0 と同じ依存のまま)。
  const cellSpanBaseIndex = createMemo(() => {
    const columns = orderedColumns();
    if (cellSpanParts === undefined || !cellSpanParts.hasCellSpanColumns(columns)) {
      return INERT_CELL_SPAN_INDEX;
    }
    return engine.cellSpan.resolve({
      enabled: !isServerSide() && !loadingEmpty(),
      rowModel: rowModel(),
      columns,
      detailOpenRows: vertical().detailActive ? vertical().detailExtras : null,
      treeColumnKey: treeStage() ? treeColumnKey() : undefined,
    });
  });
  const cellSpanIndex = createMemo(() => (rowDragging() ? INERT_CELL_SPAN_INDEX : cellSpanBaseIndex()));
  // 変更(1.16.0 の実アプリの点検 CS6-01): 表が替わったらアクティブセルと選択を寄せ直す(dispatch。React 版と同じ)。
  connectController(engine.cellSpan, () => ({ index: cellSpanIndex(), dispatch }), 'render', 'cellSpan');
  // 追加(1.19.0 / 複数の範囲): 足した範囲の見張り(rows の差し替えで端の行が変わった・列の並びが変わった・prop を外した、なら外す。
  //   core engine/multiRangeSelection。機能が無ければ代役 = 何もしない。React 版と同じ)。
  const rawExtraSelections = createMemo(() => ui().extraSelections);
  const orderedColumnKeyList = createMemo(() => orderedColumns().map((column) => column.key));
  connectController(
    engine.multiRange,
    () => ({
      enabled: multiRangeActive(),
      extraSelections: rawExtraSelections(),
      rowModel: rowModel(),
      columnKeys: orderedColumnKeyList(),
      getUiState: store.getState,
      dispatch,
    }),
    'render',
    'multiRange',
  );
  // 行のドラッグの間は結合を外します(始めるときはその場で描き直す = コントローラが行の位置を控える前に)。
  const handleRowDraggingChange = (dragging: boolean) => {
    setRowDragging(dragging);
    if (dragging) {
      flush();
    }
  };
  // 行ごとの結合の描き方(機能の部品。中身が同じ行は同じ答え = 行の中身を作り直さない)。
  const cellSpanLayoutResolver = cellSpanParts?.createCellSpanLayoutResolver<T>();
  const cellSpanLayout = createMemo(() => {
    const index = cellSpanIndex();
    if (!cellSpanLayoutResolver || !index.active) {
      return undefined;
    }
    const v = vertical();
    return cellSpanLayoutResolver({
      index,
      windowFirstRow: v.windowFirstRow,
      windowLastRow: v.windowLastRow,
      rowMetrics: v.rowMetrics,
      paneLayout: paneLayout(),
      centerRenderEntries: centerRenderEntries(),
    });
  });
  // 窓より上に左上がある縦の結合は、左上の行を結合の列だけ窓の一番上の行の位置に描きます(描く行の先頭に足す。React 版と同じ)。
  const bodyRowsWithSpans = createMemo((): GridBodyRowItem[] => {
    const items = bodyRows();
    const spanLayout = cellSpanLayout();
    if (!spanLayout || spanLayout.ghosts.length === 0) {
      return items;
    }
    const top = vertical().virtualRows.find((virtualRow) => virtualRow.index === spanLayout.windowFirstRow);
    if (!top) {
      return items;
    }
    const model = layoutRowModel();
    const ghosts: GridBodyRowItem[] = [];
    for (const ghost of spanLayout.ghosts) {
      if (model.getRow(ghost.row) === undefined) {
        continue;
      }
      ghosts.push({
        index: ghost.row,
        start: top.start,
        size: top.size,
        key: `__ssg_span__:${String(model.getRowKey(ghost.row) ?? ghost.row)}`,
        skeleton: false,
        spanGhost: ghost.cols,
      });
    }
    return ghosts.length === 0 ? items : [...ghosts, ...items];
  });
  // アクティブセルが描かれているか(core logic/cellPlacement。React 版と共用)。aria-activedescendant と、IME の入力受けを
  //   描かれたセルへ合わせ直す合図に使います。
  const activeCellRendered = createMemo(
    () =>
      isActiveCellRendered(ui().activeCell, vertical().virtualRowIndexes, rowModel(), [
        paneLayout().left.entries,
        centerRenderEntries(),
        paneLayout().right.entries,
      ]) ||
      // 追加(1.16.0): 窓より上の結合の左上・横の窓の外の結合の左の列も描いている(React 版と同じ)。
      (ui().activeCell !== null && cellSpanLayout()?.drawsCell(ui().activeCell!) === true),
  );

  // ── モーション / 行の出入り(animateRows。React 版の engine.rowEnter と同じつなぎ) ──
  const prefersReducedMotion = createExternalStoreSignal(reducedMotionStore, 'reducedMotionStore');
  const resolvedMotion = () => resolveGridMotion(props.motion ?? 'auto', prefersReducedMotion());
  // 行の並び替えのアニメは auto-height(行の高さの実測で transform が動く)とサーバーサイド(ブロックが届くと行が差し替わる)では止める。
  //   サーバーサイドのスケルトンが本物の行へ差し替わったときは、モーションが on ならセルを上から順にフェードインする。
  // 変更(1.16.0): 結合のある表でも止める(並び替えで結合が描き直される。React 版と同じ)。
  const animateRowsActive = () =>
    (props.animateRows ?? true) &&
    resolvedMotion() === 'on' &&
    !autoHeightActive() &&
    !isServerSide() &&
    !cellSpanBaseIndex().active;
  connectController(engine.rowEnter, () => ({
    scrollContainerRef,
    skeletonEnter: isServerSide() && resolvedMotion() === 'on',
    mountEnter: animateRowsActive(),
  }), 'render', 'rowEnter');
  // 変わったセルのフラッシュ + 数値のトゥイーン(highlightChanges。機能 motionExtras。無い構成ではエンジンの代役で何もしない)。
  //   rows の参照が変わったとき、描いているセルのうち値が変わったものへ直付けする。コントローラは書き換わった DOM の文字を
  //   旧値へ戻してから補間するので、セルの文字を書き終えた後の effect で呼ぶ(React 版はコミット後のレイアウト effect)。
  //   サーバーサイドでは止める(React 版と同じ)。
  connectController(
    engine.changeHighlight,
    () => ({
      enabled: (props.highlightChanges ?? false) && !isServerSide() && resolvedMotion() === 'on',
      rows: rows(),
      rowKeyGetter: resolvedRowKeyGetter(),
      columns: visibleColumns(),
      scrollContainerRef,
    }),
    'effect',
    'changeHighlight',
  );
  // サーバーサイドの書き戻しのセル単位の保存状態(data-ssg-save + 保存中の印 + 失敗のチップ。showSaveStatus、既定 true)。
  //   状態はエンジンの saveStatus が行モデルの onWriteStateChange から受け、ここでは表示の有無と文言を渡す(React 版と同じ)。
  connectController(engine.saveStatus, () => ({
    scrollContainerRef,
    shellRef: gridRootRef,
    enabled: (props.showSaveStatus ?? true) && isServerSide(),
    failedText: localeTexts().saveFailedCell,
  }), 'render', 'saveStatus');

  // ── テーマ(OS の配色の外部 store も signal にする) ──
  const systemPrefersDark = createExternalStoreSignal(systemColorSchemeStore, 'systemColorSchemeStore');
  const themeClassName = () => resolveGridThemeClassName(props.theme ?? 'light', systemPrefersDark());
  const heightLayout = createMemo(() => resolveGridHeightLayout(props.height, props.maxHeight));

  // ── classNames(スロット)。中身の署名が同じなら同じ表(React 版の useResolvedGridSlots と同じ) ──
  const slotSignature = createMemo(() => serializeSlotValue(props.classNames));
  const slots = createMemo(() =>
    resolveSlotMapFromSignature<keyof GridClassNames, JSX.CSSProperties>(slotSignature()),
  );

  // ── アクティブセル / 編集中のセルの位置 ──
  //   位置の解決は core logic/cellPlacement(React 版と共用)。
  // 変更(1.16.0 / セルの結合): 結合のセルは結合の全体(縦は描画窓の中)を囲みます(React 版と同じ)。
  const spanPlacementOf = (cell: CellCoord | null) => {
    const index = cellSpanIndex();
    if (!cell || !cellSpanParts || !index.active) {
      return null;
    }
    const v = vertical();
    return cellSpanParts.resolveCellSpanPlacement(index, cell, paneLayout(), v.rowMetrics, v.windowFirstRow, v.windowLastRow);
  };
  const activeCellPlacement = createMemo(() => {
    const cell = ui().activeCell;
    const placement = resolveCellPlacement(cell, viewRowCount(), paneLayout(), vertical().rowMetrics);
    const span = placement ? spanPlacementOf(cell) : null;
    return placement && span
      ? { pane: placement.pane, rect: { left: span.left, top: span.top, width: span.width, height: span.height } }
      : placement;
  });
  // 結合のセルのエディタは結合の幅で、縦の結合は編集を始めたときに見えていた一番上の行に 1 行ぶん(複数行の text エディタは
  //   結合の高さ)。見えていた一番上の行は編集を始めたときに決めます(スクロールで動かさない。React 版と同じ)。
  const editingSpanRow = createMemo(() => {
    const cell = ui().editingCell;
    const index = cellSpanIndex();
    const span = cell && index.active ? index.getSpan(cell.row, cell.col) : null;
    if (!span || span.top === span.bottom) {
      return null;
    }
    const metrics = vertical().rowMetrics;
    const visibleTop = untrack(() =>
      physicalToLogicalScrollTop(store.getViewState().scrollTop, vertical().verticalScaleFactor),
    );
    let row = Math.max(span.top, Math.min(span.bottom, metrics.rowAtContentY(visibleTop)));
    if (row < span.bottom && metrics.rowTop(row) < visibleTop) {
      row += 1;
    }
    return row;
  });
  const editingCellPlacement = createMemo(() => {
    const cell = ui().editingCell;
    const metrics = vertical().rowMetrics;
    const placement = resolveCellPlacement(cell, viewRowCount(), paneLayout(), metrics);
    const span = placement ? spanPlacementOf(cell) : null;
    if (!placement || !cell || !span) {
      return placement;
    }
    const column = orderedColumns()[cell.col];
    const editor = column ? resolveColumnEditor(column, rowModel().getRow(cell.row)) : undefined;
    const spanRow = editingSpanRow();
    if (spanRow === null || (editor?.type === 'text' && editor.multiline === true)) {
      return { pane: placement.pane, rect: { left: span.left, top: span.top, width: span.width, height: span.height } };
    }
    return {
      pane: placement.pane,
      rect: { left: span.left, top: metrics.rowTop(spanRow), width: span.width, height: metrics.cellHeight(spanRow) },
    };
  });
  const editorAlignTop = createMemo(() => {
    const editing = ui().editingCell;
    const column = editing ? orderedColumns()[editing.col] : undefined;
    const placement = editingCellPlacement();
    return (
      column !== undefined &&
      placement !== null &&
      autoHeightActive() &&
      placement.rect.height > rowHeight() &&
      (column.verticalAlign ?? props.verticalAlign ?? (column.autoHeight === true ? 'top' : 'center')) === 'top'
    );
  });
  // 追加(1.9.0 / ツリーデータ): 木の列のセルのエディタは字下げと開閉の印の右から(印を隠さない。セルの中身と同じ位置)。
  const editorLeadingInset = createMemo(() => {
    const editing = ui().editingCell;
    const columnKey = treeColumnKey();
    if (!editing || columnKey === undefined || !treeStage() || orderedColumns()[editing.col]?.key !== columnKey) {
      return undefined;
    }
    const level = rowModel().getTreeRow?.(editing.row)?.level;
    // セルの左の余白 + 字下げ + 印(18px)の右から(中の文字は余白なしで、セルの文字と同じ位置。React 版と同じ。点検 T1-05)。
    return level !== undefined ? `calc(var(--ssg-cell-pad-x) + var(--ssg-tree-indent) * ${level} + 18px)` : undefined;
  });
  // 追加(1.19.0 / 複数の範囲): 範囲ごとの枠の置き場所を求める枠組み(ペインの並び・窓・行の高さ・展開行。React 版と同じ)。
  const overlayFrame = createMemo(() => {
    const v = vertical();
    return {
      paneLayout: paneLayout(),
      viewRowCount: viewRowCount(),
      windowFirstRow: v.windowFirstRow,
      windowLastRow: v.windowLastRow,
      rowMetrics: v.rowMetrics,
      detailActive: v.detailActive,
      detailExtras: v.detailExtras,
    };
  });
  // 追加(1.19.0 / 複数の範囲): 足した範囲(最後の範囲より前)の枠。細い枠と同じ塗り(重なった所は塗りが重なって濃くなる)。
  const extraSelectionRects = createMemo(() => {
    const extras = extraSelections();
    return extras !== undefined && multiRangeParts !== undefined
      ? multiRangeParts.resolveSelectionsPaneRects(extras, overlayFrame())
      : null;
  });
  const extraSelectionRectsForPane = (pane: ColumnPane): OverlayRect[] => extraSelectionRects()?.[pane] ?? [];
  // 追加(1.19.0 / 複数の範囲): セル・行番号・列見出しの選択の印を、すべての範囲の和の帯で引く(足していなければ null。React 版と同じ)。
  //   最後の範囲は selection だけを読む memo を挟みます(ui() を丸ごと読むと、アクティブセルの移動・編集の開始などのたびに
  //   引き直し、見えている行の印をすべて計算し直していた。別視点の見直し QB-7)。
  const lastSelection = createMemo(() => ui().selection);
  const selectionLookup = createMemo(() => {
    const extras = extraSelections();
    if (extras === undefined || multiRangeParts === undefined) {
      return null;
    }
    const selection = lastSelection();
    return multiRangeParts.createSelectionRangesLookup(
      selection === null ? extras : [...extras, selection],
      viewRowCount(),
      orderedColumns().length,
    );
  });
  const selectedColumnRuns = () => selectionLookup()?.columnRuns;
  const selectionExtents = createMemo(() => resolveSelectionExtents(ui().selection, paneLayout(), viewRowCount()));
  const selectionBand = createMemo(() =>
    resolveSelectionBand(selectionExtents(), vertical().windowFirstRow, vertical().windowLastRow, vertical().rowMetrics),
  );
  // 展開行があるときは、選択の縦の帯を展開行の帯を避けた複数の矩形に分けます(無いときは 1 つ。React 版と同じ)。
  const selectionBandSegments = createMemo(() =>
    resolveSelectionBandSegments(
      vertical().detailActive,
      selectionExtents(),
      vertical().windowFirstRow,
      vertical().windowLastRow,
      vertical().rowMetrics,
      vertical().detailExtras,
    ),
  );
  const selectionRectsForPane = (pane: ColumnPane): (OverlayRect | null)[] =>
    resolvePaneSegmentRects(selectionExtents(), selectionBandSegments(), pane) ?? [
      resolvePaneBandRect(selectionExtents(), selectionBand(), pane),
    ];
  // コピー範囲の動く点線(showCopyRange。機能 motionExtras)。コピーした時点の見え方(ソート / フィルター / グループの開閉 /
  //   行数 / 列)と今を参照で比べ、変わっていれば描かない(React 版と同じ)。矩形の求め方は選択範囲と同じ。
  const motionExtrasFeature = features.motionExtras;
  const copiedSelection = createMemo(() => {
    const copied = view().copiedRange;
    // 変更(1.10.0 の実アプリの点検 E2-05): 切り取りの点線は motionExtras が無い・showCopyRange={false} でも描く(React 版と同じ)。
    if (!copied || (copied.cut === undefined && (!motionExtrasFeature || !(props.showCopyRange ?? true)))) {
      return null;
    }
    const state = ui();
    return isCopiedRangeCurrent(copied, {
      sort: state.sort,
      filters: state.filters,
      collapsedGroupKeys: state.collapsedGroupKeys,
      viewRowCount: viewRowCount(),
      columns: orderedColumnKeys(),
      pageStart: copyPageStart(),
    })
      ? copied.selection
      : null;
  });
  // 追加(1.19.0 / 複数の範囲): 複数の範囲をつないでコピーしたときは、範囲ごとに点線を描きます(React 版と同じ)。
  //   コピーの控えだけを読む memo を挟みます(view() を丸ごと読むと、ホバーやスクロールのたびに計算し直していた。QB-7)。
  const copiedRangeRanges = createMemo(() => view().copiedRange?.ranges);
  const copiedRangesRects = createMemo(() => {
    const ranges = copiedSelection() !== null ? copiedRangeRanges() : undefined;
    return ranges !== undefined && multiRangeParts !== undefined
      ? multiRangeParts.resolveSelectionsPaneRects(ranges, overlayFrame())
      : null;
  });
  const copiedExtents = createMemo(() => resolveSelectionExtents(copiedSelection(), paneLayout(), viewRowCount()));
  const copiedBand = createMemo(() =>
    resolveSelectionBand(copiedExtents(), vertical().windowFirstRow, vertical().windowLastRow, vertical().rowMetrics),
  );
  const copiedBandSegments = createMemo(() =>
    resolveSelectionBandSegments(
      vertical().detailActive,
      copiedExtents(),
      vertical().windowFirstRow,
      vertical().windowLastRow,
      vertical().rowMetrics,
      vertical().detailExtras,
    ),
  );
  const copyRectsForPane = (pane: ColumnPane): OverlayRect[] => {
    const rangesRects = copiedRangesRects();
    if (rangesRects) {
      return rangesRects[pane];
    }
    if (copiedBandSegments()) {
      return resolvePaneSegmentRects(copiedExtents(), copiedBandSegments(), pane) ?? [];
    }
    const rect = resolvePaneBandRect(copiedExtents(), copiedBand(), pane);
    return rect ? [rect] : [];
  };
  // クロスヘア(hoverHighlight: 'cross'。機能 motionExtras。無い構成では 'row' に置き換わる): 本体のセルのホバーで列もホバーの
  //   列にし、その列の帯を描く(描いている窓の縦の範囲だけ)。
  const hoverCross = () => motionExtrasFeature !== undefined && props.hoverHighlight === 'cross';
  const columnHoverRectForPane = (pane: ColumnPane): OverlayRect | null =>
    hoverCross()
      ? resolveColumnHoverRect(
          view().hoveredColumnIndex,
          pane,
          paneLayout(),
          vertical().rowMetrics,
          vertical().windowFirstRow,
          vertical().windowLastRow,
        )
      : null;

  // ── ツールチップ(data-ssg-tooltip の委譲。core controllers/tooltipController) ──
  const gridDomId = createUniqueId();
  const activeCellDomId = `${gridDomId}-active-cell`;
  const cellEditorDomId = `${gridDomId}-cell-editor`;
  let tooltipController: TooltipController | null = null;
  onGridMounted(() => {
    const controller = acquireTooltipController(undefined, gridRootRef.current);
    tooltipController = controller;
    controller.setSlot(untrack(slots).tooltip);
    return () => {
      controller.dispose();
      tooltipController = null;
    };
  });
  createEffect(
    () => slots().tooltip,
    (slot) => {
      tooltipController?.setSlot(slot);
    },
    { name: 'tooltipSlot' },
  );
  // アクティブセルのツールチップ(エラー / メモ)。キーで動かしたときも出す(React 版と同じ条件)。
  const activeCellTooltipKey = createMemo(() => {
    const active = ui().activeCell;
    return active === null || ui().editingCell !== null ? null : `${active.row}:${active.col}`;
  });
  createEffect(activeCellTooltipKey, (key) => {
    if (key === null) {
      hideActiveCellTooltip(gridRootRef.current);
      return undefined;
    }
    return scheduleActiveCellTooltip(activeCellDomId, gridRootRef.current);
  }, { name: 'activeCellTooltip' });

  // ── ホバー ──
  connectController(engine.hoverRowNotifier, () => ({
    enableRowHover: enableRowHover(),
    isHoverControlled: props.hoveredRowIndex !== undefined,
    onHoveredRowChange: inOwnTick(props.onHoveredRowChange),
    setHoveredRowIndex: viewSetters.setHoveredRowIndex,
    // 追加(1.15.0 / ページ送り): 通知する行の番号は通し番号(ホバーの行はページの中の番号)。
    rowOffset: pageStart(),
  }), 'render', 'hoverRowNotifier');
  const applyHoveredRowChange = engine.hoverRowNotifier.applyHoveredRowChange;
  const resolvedHoveredRowIndex = () =>
    !enableRowHover()
      ? null
      : props.hoveredRowIndex !== undefined
        ? // 追加(1.15.0 / ページ送り): hoveredRowIndex prop は通し番号。行はページの中の番号で比べます。
          props.hoveredRowIndex === null
          ? null
          : props.hoveredRowIndex - pageStart()
        : view().hoveredRowIndex;

  // ── アクティブセルを動かしたときに見える範囲へスクロール(core の viewportSyncController) ──
  const viewportSync = createViewportSyncController<T>();
  const scaleAnchor = createScrollScaleAnchor();
  // 縮めたスクロールの率が変わったときに見ている行を保つ(core の createScrollScaleAnchor)。update の中でスクロールの上限を
  //   測ってスクロールを書くので、React 版のレイアウト effect と同じく DOM を書き終えた後の effect で渡す(段階 3-2)。
  //   React 版は描くたびに測り直すので、縦のレイアウトと見出し / 下端の固定行の高さが変わるたびに呼ぶ。
  connectController(
    {
      update: (verticalScaleFactor: number) => {
        scaleAnchor.update(scrollContainerRef.current, verticalScaleFactor, (scrollTop) => {
          engine.scrollSync.markApiScroll();
          store.setViewState({ scrollTop });
        });
      },
    },
    () => {
      headerHeight();
      footerHeight();
      return vertical().verticalScaleFactor;
    },
    'effect',
    'verticalScaleAnchor',
  );
  // 追加(1.16.0 の別視点のレビュー): アクティブセルが縦に結合したセルか(React 版と同じ)。
  const activeCellSpanned = createMemo(() => {
    const index = cellSpanIndex();
    if (!index.active) {
      return undefined;
    }
    const cell = ui().activeCell;
    const span = cell ? index.getSpan(cell.row, cell.col) : null;
    return span !== null && span.bottom > span.top;
  });
  connectController(
    viewportSync,
    () => ({
      scrollElement: scrollContainerRef.current,
      columnVirtualizer: measuredByColumnVirtualizer,
      columnMeasurements: columnMeasurements(),
      totalScrollWidth: paneResolution().totalScrollWidth,
      physicalBodyHeight: vertical().physicalBodyHeight,
      headerHeight: headerHeight(),
      leftPaneWidth: paneResolution().leftPaneTotalWidth,
      rightPaneWidth: paneResolution().rightPaneTotalWidth,
      centerLeadingWidth: paneResolution().centerLeadingWidth,
      activeCellRect: activeCellPlacement()?.rect ?? null,
      isRowFollowMove: engine.activeRowFollow.isFollowMove,
      activeCellPinned: activeCellPlacement() !== null && activeCellPlacement()?.pane !== 'center',
      // 追加(1.16.0 の別視点のレビュー): 縦に結合したセルは、見えている所にかかっていれば縦に動かさない(React 版と同じ)。
      activeCellSpanned: activeCellSpanned(),
      activeCell: ui().activeCell,
      verticalScaleFactor: vertical().verticalScaleFactor,
      footerHeight: footerHeight(),
      stickyTopInset: stickyTopInset(),
    }),
    'effect',
    'viewportSync',
  );

  // ── 行の選択(チェックボックス。React 版の GridShell と同じつなぎ) ──
  //   controlled の記述子(rowSelection が先、無ければ selectedRowKeys の糖衣)。
  const controlledRowSelectionModel = createMemo((): RowSelectionModel | undefined => {
    if (props.rowSelection !== undefined) {
      return props.rowSelection;
    }
    if (props.selectedRowKeys !== undefined) {
      return { type: 'include', rowKeys: props.selectedRowKeys };
    }
    return undefined;
  });
  // フィルターで隠れている行があるときのフィルター後のデータ行(見出しのチェックボックスは見えている行だけを選ぶ / 外す。
  //   1.0.1 / AP-03)。機能なしの構成ではフィルターが行に効かないので、ふつうは null。
  //   変更(1.9.0 の点検 案 A): ツリーデータで絞り込んでいるときは、当たった行の下の行も含めた当たった行(見せる親は入れない)。
  const filteredDataRows = createMemo(() => {
    if (isServerSide()) {
      return null;
    }
    const visibility = treeStage()?.visibility;
    if (visibility) {
      return visibility.filtering && visibility.matchedCount < rows().length
        ? { rows: rows(), order: visibility.matchedOrder, rowKeyGetter: resolvedRowKeyGetter() }
        : null;
    }
    return order().length < baseOrder().length
      ? { rows: rows(), order: order(), rowKeyGetter: resolvedRowKeyGetter() }
      : null;
  });
  // 見出しの全選択のチェックの 3 状態(none / some / all)。選択・行・並びが同じ間は数え直さない(1.0.1 のレビュー RA-7)。
  const countSelectedRowsInOrder = createSelectedRowsInOrderCounter();
  const selectAllRowsState = createMemo(() => {
    const filtered = filteredDataRows();
    return filtered && enableRowSelection()
      ? resolveSelectAllState(
          countSelectedRowsInOrder(ui().rowSelection, filtered.rows, filtered.order, filtered.rowKeyGetter),
          filtered.order.length,
        )
      : getSelectAllState(ui().rowSelection, leafRowCount());
  });
  const rowSelectionCommands = engine.rowSelectionCommands;
  connectController(rowSelectionCommands, () => ({
    // 変更(1.15.0 / ページ送り): 区切る前の行モデルと、ページの先頭の行の通し番号(Shift の範囲はページをまたげる)。
    rowModel: fullRowModel(),
    rowOffset: pageStart(),
    rowSelectionState: ui().rowSelection,
    rowSelectionMode: rowSelectionMode(),
    onRowSelectionChange: inOwnTick(props.onRowSelectionChange),
    controlledRowSelectionModel: controlledRowSelectionModel(),
    leafRowCount: leafRowCount(),
    filteredDataRows: filteredDataRows(),
    // 追加(Solid 版 0.1.2 / S4-09): 選んだ行が rows から消えたら選択から外す(clientSide。React 版と同じ)。
    sourceRows: isServerSide() ? undefined : { rows: rows(), rowKeyGetter: resolvedRowKeyGetter() },
    dispatch,
  }), 'render', 'rowSelectionCommands');

  // ── 展開行(Master/Detail。React 版の GridShell と同じつなぎ) ──
  //   展開中の行のキーの変更の通知(初回 = マウント時の空集合は通知しない)と、rows から消えた行のキーを外す処理(DF-25)。
  connectController(
    engine.detailKeysNotifier,
    () => ({ expandedKeys: ui().expandedDetailRowKeys, onChange: inOwnTick(props.onExpandedDetailRowKeysChange) }),
    'effect',
    'detailKeysNotifier',
  );
  connectController(engine.detailKeysPruner, () => ({
    // サーバーサイドは rows がすべての行ではないので見ない(React 版と同じ)。
    enabled: detailRowEnabled() && !isServerSide(),
    rows: rows(),
    expandedKeys: ui().expandedDetailRowKeys,
    keyOf: resolvedRowKeyGetter(),
    setExpandedKeys: (keys: ReadonlySet<GridRowKey>) => dispatch(gridActions.setExpandedDetailRowKeys(keys)),
  }), 'render', 'detailKeysPruner');
  // 行だけで論理の全高の上限を超える表(約 50 万行〜)では展開行を描けないので、トグルを出さずキーでも開閉しない(AP-26)。
  //   どちらも memo(スクロールのたびに変わる縦のレイアウトから真偽だけを取り出す。renderCell の本体やトグル列の Show が
  //   ctx.detail.expandable を読んでも、スクロールで作り直さず、isExpandable を呼び直さないように)。
  const detailDrawable = createMemo(() => vertical().baseRowMetrics.totalBodyHeight <= (viewMaxBodyPx() ?? MAX_BODY_PX));
  const hasDetailCards = createMemo(() => detailRowEnabled() && vertical().detailEntries.length > 0);
  // 開閉(閉じる前にカードの中のフォーカスを表へ戻す)と、カードと Tab の順は core controllers/detailRowController(React 版と共用)。
  const detailRows = createDetailRowController<T>();
  connectController(detailRows, () => ({
    rowModel: rowModel(),
    orderedColumns: orderedColumns(),
    hasCards: hasDetailCards(),
    drawable: detailDrawable(),
    isExpandable: props.detailRow?.isExpandable,
    detailIndexCache: engine.detailIndexCache,
    getUiState: store.getState,
    dispatch,
    scrollContainerRef,
    gridRootRef,
    tableExitRef,
    scrollCellIntoView: (cell: CellCoord) => {
      requestAnimationFrame(() => engine.gridApi.scrollToCellInternal(cell.row, cell.col, 'auto'));
    },
  }), 'render', 'detailRows');
  // カードの sticky の左オフセットと幅(ビューポートの中央の見える幅。列の合計がそれより狭ければ列の合計)。
  const detailCardStickyLeft = () => paneResolution().leftPaneTotalWidth + paneResolution().centerLeadingWidth;
  const detailCardWidth = () =>
    Math.max(
      Math.min(
        viewportWidth() - detailCardStickyLeft() - paneResolution().rightPaneTotalWidth,
        paneLayout().center.totalWidth,
      ),
      0,
    );
  const detailRender = createMemo(() => props.detailRow?.render);
  const detailCardSlotSignature = createMemo(() => serializeSlotValue(props.detailRow?.className));
  const detailCardSlot = createMemo(() => resolveSlotFromSignature<JSX.CSSProperties>(detailCardSlotSignature()));
  const collapseDetailRow = (rowKey: GridRowKey, viewIndex: number) => detailRows.setExpandedAt(rowKey, viewIndex, false);

  // ── ラベル行の描き方 ──
  //   中身は labelRow.render に LabelRowRenderContext を渡す(無ければ getLabel の文字を既定の見た目で)。中身は中央ペインにだけ描き、
  //   sticky の左と幅は展開行のカードと同じ値(React 版と同じ)。
  const renderLabelRowContent = createMemo((): GridLabelRowRenderContent<T> => {
    const render = labelRender();
    return render
      ? (ctx) => render(ctx)
      : (ctx) => (
          <span class="ssg-label-row-content--default ssg-label-row-default">
            <span class="ssg-label-row-text">{ctx.label}</span>
          </span>
        );
  });
  const resolveLabelRowSlot = (labelRow: GridLabelRow<T>) => {
    const className = labelRowClassName();
    return typeof className === 'function' ? className(labelRow.row) : className;
  };
  const labelRowLayerCenter = createMemo((): GridBodyLabelRowLayer<T> | undefined =>
    labelRowEnabled() && labelRowFeature
      ? {
          Row: labelRowFeature.BodyLabelRow,
          renderContent: renderLabelRowContent(),
          contentStickyLeft: detailCardStickyLeft(),
          contentWidth: detailCardWidth(),
          resolveRowSlot: resolveLabelRowSlot,
        }
      : undefined,
  );
  const labelRowLayerBand = createMemo((): GridBodyLabelRowLayer<T> | undefined =>
    labelRowEnabled() && labelRowFeature
      ? {
          Row: labelRowFeature.BodyLabelRow,
          renderContent: null,
          contentStickyLeft: 0,
          contentWidth: 0,
          resolveRowSlot: resolveLabelRowSlot,
        }
      : undefined,
  );
  const stickyLabelSlot = createMemo(() => {
    const entry = stickyLabelEntry();
    return resolveSlotProps<JSX.CSSProperties>(entry ? resolveLabelRowSlot(entry.labelRow) : undefined);
  });
  // 追加(1.16.0 / セルの結合): 縦の結合の中身を留める上の位置(React 版と同じ。列見出し + 上の固定行 + 留めたラベル行の見えている
  //   高さ - 縮めた表の wrapper の translateY)。結合のセルだけが読むので、結合の無い表では読まない。
  const spanStickyTop = () => {
    const label = stickyLabelEntry();
    return headerHeight() + (label ? Math.max(0, label.height - label.pushOffset) : 0) - vertical().bodyLayerTranslateY;
  };
  // 命令的 API(exportCsv / getExportData / getInvalidCells)へ渡すラベル行の設定(ラベル行の機能が無い構成ではラベル行をデータ行
  //   として扱うので渡さない)。
  const labelRowExport = createMemo(() => {
    const isLabelRow = labelIsLabelRow();
    const getLabel = labelGetLabel();
    return labelRowEnabled() && isLabelRow && getLabel
      ? { isLabelRow, getLabel, exportText: labelExportText() }
      : undefined;
  });

  // ── セルの通知(クリック / ダブルクリック / アクティブセル) ──
  connectController(engine.cellEventNotifier, () => ({
    rowModel: rowModel(),
    orderedColumns: orderedColumns(),
    onCellClick: inOwnTick(props.onCellClick),
    onCellDoubleClick: inOwnTick(props.onCellDoubleClick),
  }), 'render', 'cellEventNotifier');
  connectController(engine.activeRowFollow, () => ({
    enabled: activeRowFollowEnabled(),
    activeCell: ui().activeCell,
    selection: ui().selection,
    rowModel: rowModel(),
    dragging: (() => {
      const drag = ui().dragState;
      return drag?.type === 'selection' && drag.selectionKind !== 'col';
    })(),
    editing: ui().editingCell !== null,
    dispatch,
  }), 'render', 'activeRowFollow');
  connectController(
    engine.activeCellNotifier,
    () => ({
      activeCell: ui().activeCell,
      editingCell: ui().editingCell,
      rowModel: rowModel(),
      orderedColumns: orderedColumns(),
      onActiveCellChange: inOwnTick(props.onActiveCellChange),
      followsRow: activeRowFollowEnabled(),
      isRowFollowPending: engine.activeRowFollow.isFollowPending,
    }),
    'effect',
    'activeCellNotifier',
  );

  // 編集のコントローラはここで作ります(押したときに開いたままの custom エディタの編集を終える endEditLeftOpen をポインタへ渡す
  //   ため。1.4.1 / AP-11。最新の状態は下の「編集」で渡す)。
  const edit = createEditController<T>();

  // ── ポインタ(範囲選択 / 見出し / 行番号 / ダブルクリック) ──
  const pointer = createPointerInteractionsController<T>();
  connectController(pointer, () => ({
    gridRootRef,
    bodyScrollRef,
    onCellDoubleClickRef: cellDoubleClickRef,
    // 押してフォーカスをルートへ移した後、開いたままの custom エディタの編集を終える(1.4.1 / AP-11)。
    endEditLeftOpen: edit.endEditLeftOpen,
    scrollContainerRef,
    leftPaneScrollRef,
    rightPaneScrollRef,
    pointerClientRef,
    autoScrollFrameRef,
    uiState: ui(),
    // イベントの時点の状態は store から読む(core controllers/liveUiState)。
    getUiState: store.getState,
    dispatch,
    enableRangeSelection: enableRangeSelection(),
    // 追加(1.19.0 / 複数の範囲): Ctrl / ⌘ で範囲を足す(multiRangeSelection の表だけ)。
    addsSelectionRange: multiRangeActive() ? multiRangeParts?.classifyRangeClick : undefined,
    enableSorting: enableSorting(),
    orderedColumns: orderedColumns(),
    resolveFirstDataCell: () => resolveFirstDataCell(rowModel(), visibleColumns()),
    filteredRowsLength: viewRowCount(),
    visibleColumnsLength: visibleColumns().length,
    paneLayout: paneLayout(),
    leftLeadingWidth: paneResolution().leftLeadingWidth,
    centerLeadingWidth: paneResolution().centerLeadingWidth,
    rightLeadingWidth: paneResolution().rightLeadingWidth,
    headerHeight: headerHeight(),
    footerHeight: footerHeight(),
    stickyTopHeight: stickyTopHeight(),
    rowMetrics: vertical().rowMetrics,
    verticalScaleFactor: vertical().verticalScaleFactor,
    setHoveredRowIndex: applyHoveredRowChange,
    setHoveredColumnIndex,
    enableRowHover: enableRowHover(),
    enableColumnHeaderHover: props.enableColumnHeaderHover ?? true,
    // クロスヘア(hoverHighlight: 'cross')は機能(motionExtras)。機能なしでは 'row' のまま。
    enableColumnHover: hoverCross(),
    enableRowSelection: enableRowSelection(),
    onGutterRowSelect: rowSelectionCommands.handleGutterRowSelect,
    onGutterRowSelectDrag: rowSelectionCommands.handleGutterRowSelectDrag,
  }), 'render', 'pointer');

  // ── 元に戻す(履歴) ──
  const history = createHistoryController<T>();
  const notingEmittedRows = (onRowsChange: ((rows: T[]) => void) | undefined) =>
    onRowsChange === undefined
      ? undefined
      : (next: T[]) => {
          onRowsChange(plainRows.prepareEmit(next));
        };
  // 変更(1.15.0 / ページ送り): ページ送りのときは区切る前の行モデルで引き、ほかのページの行ならそのページへ替えます(React 版と同じ)。
  const historyRowLocator = createMemo(() => {
    const locator = createHistoryRowLocator(fullRowModel(), treeStage());
    return pageWindow() === null ? locator : pageHistoryRowLocator(locator, pageStart(), engine.pagination.reveal);
  });
  connectController(history, () => ({
    rows: rows(),
    selection: ui().selection,
    activeCell: ui().activeCell,
    // 追加(1.19.0 / 複数の範囲): 足した範囲も履歴に入れて戻します(React 版と同じ)。
    extraSelections: ui().extraSelections,
    // 変更(1.16.1 / CS5-05): 渡す配列を控えます(store で持つ表で、戻ってきた中身の同じ配列を渡した配列として読むため)。
    //   store のときは、今の行に無い行を写して渡します(Solid 2.0.5 の store は前に持っていた行をそのまま戻すと値が戻らない)。
    onRowsChange: notingEmittedRows(inOwnTick(props.onRowsChange)),
    dispatch,
    // サーバーサイドは rows を持たず戻す先が無いので無効(React 版と同じ)。
    // 変更(1.15.0 のレビュー): 読み込み中(loading)も止めます(差し替わる行へ戻さない。積んだ履歴は消さない)。
    enabled: (props.enableUndoRedo ?? true) && !readOnly() && !loading() && !isServerSide(),
    limit: props.undoHistoryLimit ?? 100,
    onUndoRedoStateChange: inOwnTick(props.onUndoRedoStateChange),
    onAfterRestore: (activeCell: CellCoord | null) => {
      if (activeCell) {
        requestAnimationFrame(() => engine.gridApi.scrollToCellInternal(activeCell.row, activeCell.col, 'auto'));
      }
    },
    rowKeyGetter: props.rowKeyGetter,
    // 追加(1.8.0): グリッドの変更を変更の追跡へ(効いていなければ渡さない)。
    onGridRowsChange: changeTrackingActive() ? changeTracker.noteGridRowsChange : undefined,
    // 追加(1.9.0 の点検): 元に戻した後のアクティブセルと選択を行のキーで付け替える(React 版と同じ)。
    rowLocator: historyRowLocator(),
    // 追加(1.9.0 の点検 T6-02): 元に戻したアクティブセルは行のキーで付け替えるので、並びに付いていく仕組みに教える(React 版と同じ)。
    noteFollowMove: engine.activeRowFollow.noteFollowMove,
    // 追加(1.10.0 の別視点のレビュー RA-6): 元に戻す / やり直すの前に入力行の下書きを行にする(React 版と同じ)。
    beforeRestore: newRowActive() ? engine.newRow.commitDraft : undefined,
  }), 'render', 'history');
  // 追加(1.8.0): 変更の追跡の接続。控えを描いた rows に合わせるのは描画の段(件数のバーを描く前にそろえる)、利用側への
  //   通知(onChangesChange)はふつうの effect(外部通知の決まり。React 版と同じ)。
  connectController(changeTracker, () => ({
    enabled: changeTrackingActive(),
    rows: rows(),
    columns: columns(),
    rowKeyGetter: props.rowKeyGetter,
    applyRows: props.onRowsChange ? history.applyRows : undefined,
    trackRows: trackRowChanges(),
    // 追加(1.13.0 / 差分の表示): baseline と比べる(機能 diffView の突き合わせのランナー)。
    baseline: diffActive() ? trackChangesOptions()?.baseline : undefined,
    createRowDiffer: diffViewParts?.createRowDiffer<T>,
  }), 'render', 'changeTracker');
  connectController(
    { update: (args: { callback: ((summary: GridChangesSummary) => void) | undefined }) => changeTracker.notifyChanges(args.callback) },
    () => {
      changeSnapshot();
      return { callback: inOwnTick(props.onChangesChange) };
    },
    'effect',
    'changeNotifier',
  );
  // 下部バーと slotContext の件数(効いていなければ null)。
  //   変更(1.10.0): 行の追加と削除を追っているときは addedCount / removedCount も入れます(React 版と同じ)。
  const unsavedChanges = createMemo(
    (): GridChangesSummary | null => {
      if (!changeTrackingActive()) {
        return null;
      }
      const snapshot = changeSnapshot();
      return trackRowChanges()
        ? {
            rowCount: snapshot.rowCount,
            cellCount: snapshot.cellCount,
            addedCount: snapshot.addedCount,
            removedCount: snapshot.removedCount,
          }
        : { rowCount: snapshot.rowCount, cellCount: snapshot.cellCount };
    },
    {
      equals: (a, b) =>
        a === b ||
        (a !== null &&
          b !== null &&
          a.rowCount === b.rowCount &&
          a.cellCount === b.cellCount &&
          a.addedCount === b.addedCount &&
          a.removedCount === b.removedCount),
    },
  );
  type ChangeTrackingTexts = Parameters<NonNullable<typeof changeTrackingParts>['describeUnsavedCell']>[3];
  // 本体の行の印(未保存のセルの三角・行番号の点・説明)。効いていなければ undefined(描かない)。控えが変わるたびに作り直す
  //   (行が控えを読み直す)。
  // 変更(1.13.0 / 差分の表示): baseline と比べているときは「変更(前: …)」「変更あり」「追加した行」(差分の言い方)と、
  //   showOriginal の前の値の文字(React 版と同じ)。
  type DiffViewTexts = Parameters<NonNullable<typeof diffViewParts>['describeDiffCell']>[3];
  const unsavedTracking = createMemo((): GridUnsavedTracking<T> | undefined => {
    const parts = changeTrackingParts;
    if (!changeTrackingActive() || !parts) {
      return undefined;
    }
    changeSnapshot();
    const texts = localeTexts() as unknown as ChangeTrackingTexts;
    const diffParts = diffActive() ? diffViewParts : undefined;
    const diffTexts = localeTexts() as unknown as DiffViewTexts;
    const formatOriginal = diffShowOriginal() ? diffViewParts?.formatDiffOriginalText : undefined;
    return {
      getUnsavedCells: changeTracker.getUnsavedCells,
      trackedColumns: changeTracker.getTrackedColumns() as unknown as ReadonlyMap<string, GridColumn<T>>,
      describeCell: diffParts
        ? (column, row, savedValue) =>
            diffParts.describeDiffCell(column as unknown as UnboundGridColumn<T>, row, savedValue, diffTexts)
        : (column, row, savedValue) =>
            parts.describeUnsavedCell(column as unknown as UnboundGridColumn<T>, row, savedValue, texts),
      rowDescription: diffParts ? diffTexts.diffChangedRow : texts.unsavedRow,
      closedTreeDescription: texts.unsavedInClosedTreeRow,
      // 追加(1.10.0): グリッドで足した行(行を追っているときだけ)。
      isAddedRow: trackRowChanges() ? changeTracker.isAddedRow : undefined,
      addedRowDescription: diffParts ? diffTexts.diffAddedRow : texts.unsavedAddedRow,
      // 追加(1.13.0 / showOriginal): 変更のセルの前の値。
      describeOriginal: formatOriginal
        ? (column, row, savedValue) =>
            formatOriginal(column as unknown as UnboundGridColumn<T>, row, savedValue, diffTexts)
        : undefined,
    };
  });
  // 追加(1.13.0 の実アプリでの点検 RD4-02): ▲ ▼(goToNextChange / goToPrevChange)で回った先を読み上げの文字にします
  //   (aria-live。React 版と同じ)。
  const changeNavAnnouncement = createMemo(() => view().changeNavAnnouncement ?? '');
  const announceChangeNav = (target: ChangeTarget, position: number, total: number) => {
    const parts = diffViewParts;
    if (!parts || !diffActive()) {
      return;
    }
    const text = parts.describeChangeNavTarget(
      target,
      position,
      total,
      rowModel(),
      orderedColumns(),
      (rowKey, columnKey) => changeTracker.getUnsavedCells(rowKey)?.get(columnKey),
      localeTexts() as unknown as DiffViewTexts,
    );
    store.setViewState({
      changeNavAnnouncement: parts.nextChangeNavAnnouncement(store.getViewState().changeNavAnnouncement, text),
    });
  };
  // 追加(1.9.0 の実アプリの点検 T1-04 / T3-05。案 A「閉じた親の行番号に点」): ツリーデータの閉じた親で、中に未保存の行が
  //   あるもの(控えか開閉が変わったときだけ求め直す。React 版と同じ)。
  const closedTreeUnsaved = createMemo((): ReadonlySet<GridRowKey> | null =>
    changeTrackingActive() && treeStage() && (changeSnapshot().rowCount > 0 || changeSnapshot().addedCount > 0)
      ? engine.rowPipeline.getClosedTreeAncestorKeys(treeOpenState(), changeTracker.getUnsavedRowKeys())
      : null,
  );
  // 右クリックメニューの「変更を取り消す」の項目(params.revertItems)。効いていなければ undefined(空)。readOnly の間も空(React 版と同じ)。
  const resolveRevertItems = (): ((target: GridContextMenuTarget<T>, isTargetSelected: boolean) => GridContextMenuItem[]) | undefined => {
    const parts = changeTrackingParts;
    if (!untrack(changeTrackingActive) || untrack(readOnly) || !parts) {
      return undefined;
    }
    const state = untrack(ui);
    const model = untrack(rowModel);
    const ordered = untrack(orderedColumns);
    const texts = untrack(localeTexts) as unknown as Parameters<typeof parts.buildRevertMenuItems>[0]['texts'];
    return (target, isTargetSelected) =>
      parts.buildRevertMenuItems<T>({
        target,
        isTargetSelected,
        selection: state.selection,
        // 追加(1.19.0 / 複数の範囲): 足した範囲の変更も取り消します(React 版と同じ)。
        extraSelections: untrack(extraSelections),
        rowModel: model,
        orderedColumns: ordered,
        getUnsavedCells: changeTracker.getUnsavedCells,
        trackedColumns: changeTracker.getTrackedColumns(),
        revert: changeTracker.revert,
        texts,
        // 追加(1.16.0 の実アプリの点検 CS1-01): 縦の結合のセルは結合のすべての行を取り消す(React 版と同じ)。
        getSpan: (row, col) => engine.cellSpan.current().getSpan(row, col),
      }) as unknown as GridContextMenuItem[];
  };
  // onRowsChange が無いときは書き込まない(React 版の useGridHistoryController と同じ)。
  const handleRowsChange = () => (props.onRowsChange ? history.handleRowsChange : undefined);
  // 追加(1.16.0 / セルの結合): グリッドの書き込み(編集の確定・チェックボックス・貼り付け・切り取り・Delete・置換・Excel のキー・
  //   renderCell の setValue)の後の行に結合の決まりを当てます(縦の結合の左上を書いたら結合のすべての行へ・隠れたセルへの値は
  //   捨てる)。onRowsChange は 1 回なので元に戻すも 1 回。フィルハンドル・元に戻す・applyRows・setCellValues はそのまま(React 版と同じ)。
  //   変更(1.16.0 の別視点のレビュー H2): 結合のほかの行へ写すのは、その行のセルが編集できて検査で拒まれないときだけ。
  const spanRowsChange = () => {
    const write = handleRowsChange();
    return write && cellSpanBaseIndex().active
      ? (next: T[]) => {
          const previous = untrack(rows);
          const reconciled = engine.cellSpan.reconcileWrites(previous, next, {
            readOnly: untrack(readOnly),
            canEditCell: untrack(canEditCell),
            validationTexts: untrack(localeTexts),
          });
          // 変更(1.16.0 の実アプリの点検 CS6-01): 結合の決まりで何も変わらなかった書き込みは知らせない(React 版と同じ)。
          if (reconciled !== previous) {
            write(reconciled);
          }
        }
      : write;
  };
  // 追加(1.10.0): 入力行の接続(下書きを行にする時 = アクティブセルが入力行から出た・フォーカスがグリッドの外へ出た。React 版と
  //   同じ)。行にするのは履歴の包み(handleRowsChange)なので、元に戻す 1 回で消えます。React 版は描くたびに update するので、
  //   ここではアクティブセル・編集中のセル・行モデル(入力行の番号)を読んで、変わるたびに update します。
  connectController(engine.newRow, () => {
    rowModel();
    void ui().activeCell;
    void ui().editingCell;
    return {
      active: newRowActive(),
      rows: rows(),
      createRow: props.createRow,
      rowKeyGetter: props.rowKeyGetter,
      handleRowsChange: handleRowsChange(),
      getUiState: store.getState,
      dispatch,
      getViewState: store.getViewState,
      setViewState: store.setViewState,
      gridRootRef,
      scrollContainerRef,
    };
  }, 'render', 'newRow');
  // 追加(1.10.0 の実アプリの点検 E2-03 / E3-06): 下書きの変化を newRow.onDraftChange へ(外部通知なのでふつうの effect。
  //   React 版と同じ)。
  connectController(
    { update: (args: { callback: ((draft: T | null) => void) | undefined }) => engine.newRow.notifyDraft(args.callback) },
    () => {
      newRowDraft();
      const option = props.newRow;
      return { callback: inOwnTick(typeof option === 'object' ? option.onDraftChange : undefined) };
    },
    'effect',
    'newRowDraftNotifier',
  );
  // 追加(1.15.0 / ページ送り): ページ送りの接続(描いた後に、寄せたページを store へ書き戻す・利用側が替えたページの先頭へ
  //   スクロールを戻す・先頭の行がずれたらアクティブセルを同じ行へ・入力行で行にしてページを超えたら次のページへ)。React 版は描くたびに
  //   update するので、ここでは store のページと 1 ページの行の数も読み、寄せたページ(pageWindow が同じ参照のまま)でも update します。
  //   onPageChange は外部通知なのでふつうの effect(前に知らせたページと同じなら呼ばない)。
  // 変更(1.15.0 のレビュー): アクティブセルの行も読みます(入力行にいたかを描いた時点で控える。行にして行の数が増えると、表示行数の
  //   詰めが先にアクティブセルを入力行から外すので、update が走らないまま入力行へ移ると、新しい最後のページへ移れなかった)。
  const paginationActiveRow = createMemo(() => ui().activeCell?.row);
  connectController(engine.pagination, () => {
    void uiPage();
    void uiPageSize();
    if (paginationOptions() !== null) {
      void paginationActiveRow();
    }
    return {
      window: pageWindow(),
      options: paginationOptions(),
      dispatch,
      getUiState: store.getState,
      scrollContainerRef,
      markApiScroll: engine.scrollSync.markApiScroll,
      onPageChange: inOwnTick(props.onPageChange),
      hasNewRow: newRowActive() && !loadingEmpty(),
    };
  }, 'render', 'pagination');
  connectController(
    { update: () => engine.pagination.notify() },
    () => {
      void pageWindow();
      void props.onPageChange;
      return null;
    },
    'effect',
    'paginationNotifier',
  );

  // ── セルの操作(編集の開始 / チェックボックス / 削除 / 全選択。core engine/cellCommands で React 版と共用)──
  const cells = createCellCommands<T>();
  const { selectEntireGrid, clearSelectedCells, tryStartEdit: tryStartEditCell } = cells;

  // ── コピー / 貼り付け ──
  const orderedColumnKeys = createMemo(() => orderedColumns().map((column) => column.key).join('\u0000'));
  // 追加(1.10.0 / Excel のキー): キーごとに効くか(core logic/excelShortcuts)。切り取りは本体、ほかの 6 つは機能 excelShortcuts
  //   (無ければ効かない。開発時に警告。React 版と同じ)。
  const resolvedExcelShortcuts = createMemo(() => resolveExcelShortcuts(props.excelShortcuts));
  const excelShortcutCommandsEnabled = createMemo(
    () => features.excelShortcuts !== undefined && usesExcelShortcutCommands(resolvedExcelShortcuts()),
  );
  const fillSelectionEnabled = createMemo(
    () => features.excelShortcuts !== undefined && resolvedExcelShortcuts().fillSelection,
  );
  const clipboard = createClipboardController<T>();
  connectController(clipboard, () => ({
    rows: rows(),
    rowModel: rowModel(),
    columns: columns(),
    visibleColumns: orderedColumns(),
    uiState: ui(),
    // イベントの時点の状態は store から読む(core controllers/liveUiState)。
    getUiState: store.getState,
    readOnly: editLocked(),
    canEditCell: canEditCell(),
    rowKeyGetter: resolvedRowKeyGetter(),
    // 変更(1.10.0 / Excel のキー): 切り取りのときは元のセルの控え(cut)も入れます。
    onCopied: (
      selection: NonNullable<ReturnType<typeof store.getState>['selection']>,
      cut?: GridCutSource,
      ranges?: readonly NonNullable<ReturnType<typeof store.getState>['selection']>[],
    ) => {
      const state = store.getState();
      store.setViewState({
        copiedRange: {
          selection,
          // 追加(1.19.0 / 複数の範囲): つないでコピーしたすべての範囲(点線を範囲ごとに描く。React 版と同じ)。
          ...(ranges === undefined ? {} : { ranges }),
          view: {
            sort: state.sort,
            filters: state.filters,
            collapsedGroupKeys: state.collapsedGroupKeys,
            viewRowCount: untrack(viewRowCount),
            columns: untrack(orderedColumnKeys),
            pageStart: untrack(copyPageStart),
          },
          ...(cut === undefined ? {} : { cut }),
        },
      });
    },
    // 追加(1.10.0 / Excel のキー): 切り取りが生きているか(点線を描く条件と同じ = 今の見え方のまま)。
    getLiveCopiedRange: () => {
      const copied = store.getViewState().copiedRange;
      const state = store.getState();
      return copied !== null &&
        isCopiedRangeCurrent(copied, {
          sort: state.sort,
          filters: state.filters,
          collapsedGroupKeys: state.collapsedGroupKeys,
          viewRowCount: untrack(viewRowCount),
          columns: untrack(orderedColumnKeys),
          pageStart: untrack(copyPageStart),
        })
        ? copied
        : null;
    },
    onCutPasted: () => store.setViewState({ copiedRange: null }),
    createRow: props.createRow,
    createOverflowColumn: props.createOverflowColumn,
    onPasteSkipped: inOwnTick(props.onPasteSkipped),
    localeTexts: localeTexts(),
    pasteFillsSelection: props.pasteFillsSelection,
    // 追加(1.12.0 / copyHeaders・書式つきコピー): 見出しの行・列のグループの段・text/html の表(機能 richCopy)・色を読む要素・
    //   カラースケールの min / max(条件付き書式の機能があるときだけ。React 版と同じ)。
    copyHeaders: props.copyHeaders,
    columnGroupTree: columnGroupTree(),
    richCopy: props.copyFormat === 'rich' ? features.richCopy : undefined,
    getCopyColorHost: () => gridRootRef.current,
    getConditionalFormatStats: features.conditionalFormat ? () => untrack(conditionalFormatStats) : undefined,
    onRowsChange: spanRowsChange(),
    // 追加(1.16.0 / セルの結合): 書式つきのコピーの rowspan / colspan。
    cellSpans: engine.cellSpan,
    onColumnsChange: inOwnTick(props.onColumnsChange),
    applyServerSideCellEdits: applyServerSideCellEdits(),
    isRowExportable: props.isRowExportable,
    // 追加(1.19.0 / 複数の範囲): 範囲のつなぎ方・すべての範囲への貼り付け(範囲を足せる表だけ)と、できないときの案内(React 版と同じ)。
    multiRange: multiRangeActive() ? multiRangeParts : undefined,
    onMultiRangeUnavailable: multiRangeParts
      ? (kind: 'copy' | 'cut' | 'paste') =>
          multiRangeParts.showMultiRangeUnavailableNotice({
            root: gridRootRef.current,
            kind,
            activeCell: store.getState().activeCell,
            rowModel: untrack(rowModel),
            columns: untrack(orderedColumns),
            texts: untrack(localeTexts) as FeatureLocaleText<typeof DEFAULT_MULTI_RANGE_SELECTION_LOCALE_TEXT>,
          })
      : undefined,
    dispatch,
  }), 'render', 'clipboard');
  // 変更(1.10.0 / 入力行): 入力行は範囲で選べないので、表の全体 = 入力行の手前まで(React 版と同じ)。
  const isWholeGridSelected = createMemo(() =>
    computeIsWholeGridSelected(ui().selection, getSelectableRowCount(rowModel()), visibleColumns().length),
  );

  // ── フィルハンドル(機能 features/fillHandle) ──
  //   選択範囲(無ければアクティブセル)の右下の四角を引いて、連続データ / セルのコピーで埋めます。書き込みは貼り付けと同じ規則
  //   (編集可否 / reject / ラベル行・グループ行を飛ばす)で、履歴付きの handleRowsChange へ流します。readOnly・書き込み先なしでは
  //   休眠(React 版と同じ)。機能セットに無ければ何も描かず、prop は何もしません。
  const fillHandleFeature = features.fillHandle;
  const fill = fillHandleFeature?.createFillHandle<T>({
    fillHandle: () => props.fillHandle,
    readOnly: editLocked,
    isServerSide,
    rows,
    rowModel,
    orderedColumns,
    uiState: ui,
    serverSideQueryKey,
    serverSideRefreshToken: () => props.serverSideRefreshToken,
    canEditCell,
    dispatch,
    hitTest: pointer.getCellCoordFromClientPoint,
    scrollContainerRef,
    gridRootRef,
    footerHeight,
    stickyTopHeight,
    handleRowsChange,
    amendRowsChange: history.amendRowsChange,
    applyServerSideCellEdits,
    viewRowCount,
    paneLayout,
    vertical,
    viewportHeight,
    scrollTop: viewScrollTop,
    headerHeight,
  });

  const resolvePageRow = (fromRow: number, direction: 1 | -1): number => {
    const pageHeight = Math.max(viewportHeight() - headerHeight(), rowHeight());
    return resolvePageTargetRow(vertical().rowMetrics, fromRow, direction, pageHeight);
  };

  // ── セル内検索(機能 features/find) ──
  //   実体は engine.find(core controllers/findController。走査は時間分割)。スナップショットを signal で受け、既定のセルの
  //   描画でヒットを <mark> にし、右上に検索バーを出します。Ctrl / ⌘ + F はキー操作のコントローラ経由。機能セットに find が
  //   無ければ prop は何もせず(Ctrl / ⌘ + F も横取りしない)、engine.find は何もしない代役(常に閉じたまま)です(React 版と同じ)。
  const findEnabled = createMemo(() => props.find !== false && props.find !== undefined && findFeature !== undefined);
  const findOptions = createMemo(() => (typeof props.find === 'object' ? props.find : null));
  const findShortcut = createMemo(() => findEnabled() && (findOptions()?.shortcut ?? true));
  const findSnapshot = createExternalStoreSignal(engine.find, 'findStore');
  const findReplaceFeature = features.findReplace;
  const findReplaceWanted = createMemo(() => findEnabled() && findOptions()?.replace === true && findReplaceFeature !== undefined);
  const findReplaceSnapshot = createExternalStoreSignal(engine.findReplace, 'findReplaceStore');
  const FindBar = findFeature?.FindBar;
  // 本体の行が読むヒットの表とカレントの番号(どちらも値だけの memo。開閉や件数だけの変化では行へ伝えない)。
  const findIndex = createMemo(() => findSnapshot().index);
  const findCurrentIndex = createMemo(() => findSnapshot().currentIndex);
  // 追加(1.9.0 / ツリーデータ): 閉じた中の行も探します(全部開いた行モデル。開閉では作り直さない)。印は表のビューの行へ写し
  //   (閉じた中の行は -1 = 描かない)、移るときは親を開いてそのセルを選びます(gridApi.revealCell。React 版と同じ)。
  const findTreeRowModel = createMemo(() => (treeStage() ? engine.rowPipeline.getTreeAllOpenRowModel() : null));
  const findToViewRow = createMemo(() => {
    const stage = treeStage();
    const allOpen = stage ? engine.rowPipeline.getTreeAllOpenDisplay() : null;
    if (!stage || !allOpen) {
      return undefined;
    }
    const { viewIndexOf } = stage.display;
    return (rowIndex: number) => viewIndexOf[allOpen.order[rowIndex] ?? -1] ?? -1;
  });
  // 追加(1.16.0 / セルの結合): 検索で結合に隠れたセルを数えない判定(React 版と同じ。結合の表が変われば作り直す)。
  const findPageSize = createMemo(() => pageWindow()?.pageSize ?? null);
  const findIsHiddenCell = createMemo(() => {
    if (!cellSpanBaseIndex().active) {
      return undefined;
    }
    const model = findTreeRowModel() ?? fullRowModel();
    const pageSize = findPageSize();
    const detailKeys = vertical().detailActive ? ui().expandedDetailRowKeys : null;
    return (rowIndex: number, colIndex: number) =>
      engine.cellSpan.resolveFull(model, pageSize, detailKeys).isCovered(rowIndex, colIndex);
  });
  connectController(engine.find, () => {
    const treeRowModel = findTreeRowModel();
    return {
      enabled: findEnabled(),
      // 変更(1.15.0 / ページ送り): 全ページを探します(当たりの行は通し番号。ほかのページの当たりへはハンドルの selectCell がページを
      //   替えて移る。React 版と同じ)。
      rowModel: treeRowModel ?? fullRowModel(),
      columns: orderedColumns(),
      caseSensitive: findOptions()?.caseSensitive ?? false,
      // 条件付き書式の機能が無ければチップもデータバーも描かれないので、値の文字を探す(React 版 1.0.2 / QB-1)。
      conditionalFormat: conditionalFormatFeature !== undefined,
      toViewRow: findToViewRow(),
      // 追加(1.11.0 / 複数選択): 複数選択のセルの文字の区切り(チップの印と同じ位置。React 版と同じ)。
      multiSelectSeparator: localeTexts().multiSelectSeparator,
      // 追加(1.12.0 / 検索と置換): 「選んだ範囲だけ」の範囲(件数・印・↑↓ も範囲の中だけ。React 版と同じ)。
      scope: findReplaceSnapshot().scope,
      // 追加(1.16.0 / セルの結合): 結合に隠れたセルは数えない(結合は 1 つのセルとして 1 回。ページ送りではページごとに結ぶ)。
      //   変更(1.16.0 の別視点のレビュー): 結合の表が変わったら(ページの行の数・展開行の開閉・列)探し直す(関数を memo で控える)。
      isHiddenCell: findIsHiddenCell(),
      // カレントのヒットへ: クリックと同じ 1 セルの選択 + 見える位置へのスクロール(命令的 API と同じ経路)。
      // 変更(1.9.0 の点検 T3-02 / T6-09): 打っている途中の移動('query')で開いた親は、次の文字の移動で閉じ直す(React 版と同じ)。
      onNavigate: (rowIndex: number, colIndex: number, cause: 'query' | 'step') => {
        if (treeRowModel) {
          const rowKey = treeRowModel.getRowKey(rowIndex);
          if (rowKey !== undefined) {
            engine.gridApi.revealCell(rowKey, colIndex, cause === 'query');
          }
          return;
        }
        engine.gridApi.handle.selectCell(rowIndex, colIndex, { scrollIntoView: true });
      },
      onChange: inOwnTick(props.onFindChange),
    };
  }, 'render', 'find');
  // 追加(1.12.0 / 検索と置換): find={{ replace: true }} の置換の段(engine.findReplace。機能 findReplace)。clientSide で書き込み先
  //   (onRowsChange)があり、読み取り専用でないときだけ出します(serverSide は開発時に警告して検索だけ。React 版と同じ)。
  const findReplaceEnabled = createMemo(
    () => findReplaceWanted() && !isServerSide() && !editLocked() && props.onRowsChange != null,
  );
  connectController(engine.findReplace, () => {
    const treeRowModel = findTreeRowModel();
    const state = ui();
    return {
      enabled: findReplaceEnabled(),
      find: engine.find,
      rows: rows(),
      rowModel: treeRowModel ?? fullRowModel(),
      columns: orderedColumns(),
      caseSensitive: findOptions()?.caseSensitive ?? false,
      conditionalFormat: conditionalFormatFeature !== undefined,
      multiSelectSeparator: localeTexts().multiSelectSeparator,
      validationTexts: localeTexts(),
      toViewRow: findToViewRow(),
      // 追加(1.16.0 の実アプリの点検 CS1-05): すべて置換は結合を 1 つと数える(検索と同じ。React 版と同じ)。
      isHiddenCell: findIsHiddenCell(),
      readOnly: editLocked(),
      canEditCell: canEditCell(),
      // 履歴付きの onRowsChange(元に戻すが 1 回・変更の追跡の印も付く)。
      commitRows: (nextRows: T[]) => spanRowsChange()?.(nextRows),
      // 変更(1.15.0 / ページ送り): 選んだ範囲は通し番号で(探す行モデルが全ページのため。React 版と同じ)。
      getSelection: () => {
        const offset = untrack(pageStart);
        const selection = store.getState().selection;
        return offset === 0 ? selection : shiftSelectionRows({ activeCell: null, selection }, offset).selection;
      },
      // 追加(1.19.0 / 複数の範囲): すべての範囲(通し番号)。範囲を足せない表では渡さない(React 版と同じ)。
      getSelectionRanges: multiRangeActive()
        ? () => {
            const offset = untrack(pageStart);
            return getSelectionRanges(store.getState()).map((range) =>
              offset === 0 ? range : (shiftSelectionRows({ activeCell: null, selection: range }, offset).selection ?? range),
            );
          }
        : undefined,
      viewRowCount: fullRowModel().getRowCount(),
      viewSignature: [state.sort, state.filters, state.collapsedGroupKeys, orderedColumnKeys()],
    };
  }, 'render', 'findReplace');
  const openFindFromShortcut = () => {
    // 置換が使える表は閉じていた検索バーを置換の段を閉じた形で開きます(開いていればそのまま。React 版と同じ)。
    if (findReplaceEnabled()) {
      engine.findReplace.open(false);
      return;
    }
    engine.find.open();
  };
  const openFindReplaceFromShortcut = () => engine.findReplace.open(true);
  const closeFindAndRefocus = () => {
    engine.find.close();
    gridRootRef.current?.focus({ preventScroll: true });
  };
  // 追加(1.12.0 / 検索と置換): 「選んだ範囲だけ」の範囲の色(選択と同じ計算。検索バーを開いている間だけ。React 版と同じ)。
  //   置換で範囲の行が絞り込みから外れると続かない行の集まりになるので、続いた行の塊ごとに塗ります。
  const findScopeRects = createMemo(() => {
    const scope = findSnapshot().open ? findReplaceSnapshot().scope : null;
    if (scope === null) {
      return null;
    }
    // 変更(1.15.0 / ページ送り): 範囲は通し番号なので、今のページの中の番号へ寄せます(ページの外は描かない)。
    // 変更(1.19.0 / 複数の範囲): 範囲を足した表では範囲ごと(findScopeParts。範囲が 1 つならそれだけ。React 版と同じ)。
    const frame = overlayFrame();
    const rects: Record<ColumnPane, OverlayRect[]> = { left: [], center: [], right: [] };
    for (const part of findScopeParts(scope)) {
      const partRects = resolveRowRunsPaneRects(
        shiftRowRunsToPage(findScopeRowRuns(part), pageStart(), viewRowCount()),
        part.startCol,
        part.endCol,
        frame,
      );
      rects.left.push(...partRects.left);
      rects.center.push(...partRects.center);
      rects.right.push(...partRects.right);
    }
    return rects;
  });
  const findScopeRectsForPane = (pane: ColumnPane): OverlayRect[] => findScopeRects()?.[pane] ?? [];

  // 追加(1.13.0 / 範囲の飾り rangeDecorations): 行と列のキーの範囲の枠と名札(機能 rangeDecorations。選択の枠より下)。描くたびに
  //   作り直された配列でも中身が同じなら枠を求め直しません(normalize)。行やセルは描き直さず、この層だけが変わります(React 版と同じ)。
  const normalizedRangeDecorations = createMemo(() =>
    rangeDecorationResolver ? rangeDecorationResolver.normalize(props.rangeDecorations) : EMPTY_RANGE_DECORATIONS,
  );
  // 追加(1.13.0 の実アプリでの点検 RD1-01 / RD1-02): 見えている所の一番上の行(名札は見えている所の最初の枠に出す)。スクロールの
  //   たびに求めますが、枠は行が変わったときだけ求め直します(React 版と同じ)。
  const rangeDecorationVisibleFirstRow = createMemo((): number | undefined => {
    if (!rangeDecorationResolver || normalizedRangeDecorations().length === 0) {
      return undefined;
    }
    const v = vertical();
    return rangeDecorationResolver.resolveVisibleTop(
      v.rowMetrics,
      physicalToLogicalScrollTop(viewScrollTop(), v.verticalScaleFactor),
    ).row;
  });
  const rangeDecorationVisibleFirstRowTight = createMemo((): boolean | undefined => {
    if (!rangeDecorationResolver || normalizedRangeDecorations().length === 0) {
      return undefined;
    }
    const v = vertical();
    return rangeDecorationResolver.resolveVisibleTop(
      v.rowMetrics,
      physicalToLogicalScrollTop(viewScrollTop(), v.verticalScaleFactor),
    ).tight;
  });
  const rangeDecorationFrames = createMemo(() => {
    const decorations = normalizedRangeDecorations();
    if (!rangeDecorationResolver || decorations.length === 0) {
      return null;
    }
    const v = vertical();
    return rangeDecorationResolver.resolveFrames(decorations, {
      paneLayout: paneLayout(),
      rowModel: rowModel(),
      windowFirstRow: v.windowFirstRow,
      windowLastRow: v.windowLastRow,
      rowMetrics: v.rowMetrics,
      detailActive: v.detailActive,
      detailExtras: v.detailExtras,
      visibleFirstRow: rangeDecorationVisibleFirstRow(),
      visibleFirstRowTight: rangeDecorationVisibleFirstRowTight(),
    });
  });
  const rangeDecorationFramesForPane = (pane: ColumnPane): readonly RangeDecorationFrame[] =>
    rangeDecorationFrames()?.[pane] ?? EMPTY_DECORATION_FRAMES;
  // アクティブセルの読み上げの説明に足す名札(範囲の中のセルにいるとき)。
  const activeCellDecorationText = createMemo((): string | undefined => {
    const decorations = normalizedRangeDecorations();
    const active = ui().activeCell;
    if (!rangeDecorationResolver || decorations.length === 0 || !active) {
      return undefined;
    }
    const model = rowModel();
    const rowKey = model.getRow(active.row) != null ? model.getRowKey(active.row) : undefined;
    return rangeDecorationResolver.describeCell(decorations, rowKey, orderedColumns()[active.col]?.key);
  });

  // ── 列フィルターのポップオーバー(機能 features/filtering) ──
  //   列メニューの「フィルター…」/ ツールパネルの ✎ とフィルターを追加 / チップのバーから開き、見出しの下に出します。中身(候補の
  //   収集・コマンド・描画)は機能の FilterPopoverHost。機能セットに無ければ開かない(React 版と同じ)。
  const filterPopover = features.filtering?.createFilterPopover<T>({
    visibleColumns,
    columnFilters,
    columnFilterEnabled,
    gridRootRef,
    isServerSide,
    rows,
    isLabelRow: () => (labelRowEnabled() ? labelIsLabelRow() : undefined),
    // グループ化している間のグループ元の列(表示から外れているが絞り込める。見出しの代わりに自動グループ列の下に開く)。
    groupColumns: activeGroupColumns,
    // 追加(1.17.0 / 2 つの条件): グリッドの filterConditions(列の filterConditions が先)。
    filterConditions: () => props.filterConditions,
  });
  const FilterPopoverHost = features.filtering?.FilterPopoverHost;
  const filteringFeature = features.filtering;

  // ── 見出しのフィルター欄(1.17.0。機能 features/headerFilters) ──
  // 欄のある列(見えている順。合成列・filterType の無い列・headerFilter: false の列は欄を出さない)と、欄のコントローラの接続。
  //   欄は列フィルターの記述子を読み書きします('auto' の列はフィルター画面と同じ推定 = 最初に見出しを描いたときの行から。
  //   行が来る前の推定は控えないので、行と列フィルターが変わったら選び直す)。React 版と同じ。
  const headerFilterColumns = createMemo(
    () => {
      if (!headerFiltersActive() || headerFiltersFeature === undefined || !filterPopover) {
        return EMPTY_HEADER_FILTER_COLUMNS;
      }
      rows();
      columnFilters();
      return headerFiltersFeature.resolveHeaderFilterColumns(
        orderedColumns(),
        props.headerFilters,
        filterPopover.resolveColumnFilterType,
      );
    },
    { equals: sameHeaderFilterColumns },
  );
  const headerFilterFields = createMemo(() => new Map(headerFilterColumns().map((info) => [info.key, info] as const)));
  // 欄の読み上げの名前(同じ名前の列はグループの道筋つき)。
  const headerFilterTitleOf = (column: { key: string; title?: string | undefined }) =>
    columnTitles()?.get(column.key) ?? (column.title || column.key);
  if (headerFilterController !== null) {
    connectController(
      headerFilterController,
      () => ({
        columns: headerFilterColumns(),
        columnFilters: columnFilters(),
        texts: localeTexts(),
        setColumnFilter: (columnKey: string, value: ColumnFilterValue) =>
          dispatch(gridActions.setColumnFilter(columnKey, value)),
        clearColumnFilter: (columnKey: string) => dispatch(gridActions.clearColumnFilter(columnKey)),
        // 欄へ(中央の列が横の仮想化で描かれていなければ、見える所へ動かして描かれるのを待つ)。
        focusField: (columnKey: string, part?: HeaderFilterFieldPart) => {
          const colIndex = untrack(orderedColumns).findIndex((column) => column.key === columnKey);
          if (colIndex < 0) {
            return;
          }
          const left = engine.gridApi.horizontalTargetFor(colIndex, 'auto');
          if (left !== null) {
            engine.gridApi.applyScroll(null, left, 'auto');
          }
          let tries = 0;
          const attempt = () => {
            const field = findHeaderFilterFocusTarget(gridRootRef.current, columnKey, part);
            if (field) {
              field.focus({ preventScroll: true });
              return;
            }
            tries += 1;
            if (tries < 8) {
              requestAnimationFrame(attempt);
            }
          };
          attempt();
        },
        // 表へ戻る(column / firstColumn = 表の 1 行目のその列 / 最初の列を選ぶ。行が無ければ選ばずにフォーカスだけ)。
        focusGrid: (target: HeaderFilterGridTarget) => {
          const model = untrack(rowModel);
          const columnsNow = untrack(orderedColumns);
          if (target.kind !== 'keep' && model.getRowCount() > 0) {
            const first = resolveFirstDataCell(model, columnsNow);
            const col =
              target.kind === 'column' ? columnsNow.findIndex((column) => column.key === target.columnKey) : first.col;
            if (col >= 0) {
              dispatch(gridActions.startSelection({ row: first.row, col }));
              dispatch(gridActions.endSelection());
              engine.gridApi.scrollToCellInternal(first.row, col, 'auto');
            }
          }
          releaseHeaderFilterCaret(gridRootRef.current);
          gridRootRef.current?.focus({ preventScroll: true });
        },
        openPopover: (columnKey: string) => {
          const column = untrack(orderedColumns).find((candidate) => candidate.key === columnKey);
          if (column && filterPopover) {
            filterPopover.open(column);
          }
        },
        popoverColumnKey: filterPopover?.state()?.columnKey ?? null,
        closePopover: (restoreFocus: 'opener' | 'none') => filterPopover?.close(restoreFocus),
      }),
      'render',
      'headerFilters',
    );
  }
  // enableColumnFilter={false} の表で headerFilters を書いたら開発時に 1 回だけ知らせます(欄は出さない。React 版と同じ)。
  if (headerFiltersFeature) {
    createEffect(
      () => props.headerFilters !== undefined && props.headerFilters !== false && !columnFilterEnabled(),
      (warn: boolean) => {
        if (warn) {
          headerFiltersFeature.warnHeaderFiltersWithoutColumnFilter();
        }
      },
      { name: 'warnHeaderFiltersWithoutColumnFilter' },
    );
  }

  // ── 列メニュー(機能 features/columnMenu) ──
  //   見出しの ⋮(マウスは pointerdown、タッチとキーボードは click で開く)/ 見出しの右クリック / アクティブセルの Alt+↓ で開き、
  //   項目の処理は engine の columnCommands。機能セットに無ければ ⋮ も見出しの右クリックも出さない(React 版と同じ)。
  const columnMenuFeature = features.columnMenu;
  const enableColumnMenu = () => props.enableColumnMenu ?? true;
  const columnMenu = columnMenuFeature?.createColumnMenu<T>({
    visibleColumns,
    enableColumnMenu,
    gridRootRef,
  });
  const columnMenuEnabled = () => enableColumnMenu() && columnMenu !== undefined;
  // 列フィルターを開いたまま ⋮ を押したら、フィルターを閉じてからメニューを開きます(⋮ の pointerdown は見出しの列の選択と
  //   ぶつからないよう伝播を止めるので、フィルターの「外を押したら閉じる」に届かない。React 版の 1.0.2 / C-09)。
  const openColumnMenuFromButton = columnMenu
    ? (column: GridColumn<T>, event: PointerEvent & { currentTarget: HTMLButtonElement }) => {
        if (filterPopover && untrack(filterPopover.isOpen) && event.button === 0) {
          filterPopover.close();
        }
        columnMenu.openFromButton(column, event);
      }
    : undefined;
  // Alt+↓ でアクティブセルの列のメニューを開く(列の見出しのセルの下に出す)。見出しが描かれていない(横の仮想化で外れた)列や、
  //   ⋮ の無い列(合成列)では開かず、↓ のまま(React 版と同じ)。
  const openColumnMenuForCell = (col: number): boolean => {
    const column = untrack(orderedColumns)[col];
    const root = gridRootRef.current;
    if (!columnMenu || !column || !root || isSyntheticColumnKey(column.key)) {
      return false;
    }
    const header = Array.from(root.querySelectorAll<HTMLElement>('.ssg-header-cell[data-ssg-col-key]')).find(
      (cell) => cell.dataset.ssgColKey === column.key,
    );
    if (!header) {
      return false;
    }
    columnMenu.openFromKeyboard(column, header);
    return true;
  };

  // ── ツールパネル(機能 features/toolPanel。フィルター / 列 / 並び替えの 3 タブ) ──
  //   タブの可否は機能のフラグ(フィルター = enableColumnFilter / 列 = enableColumnMenu / 並び替え = enableSorting)。開く入口は
  //   列メニューの 3 項目・上部バーの絞り込みのチップ・ハンドルの openFilterManager。列メニューもフィルターも無い構成では入口が
  //   無いので作りません(React 版と同じ)。列フィルターのポップオーバーの中の押下では閉じず、ポップオーバーが開いている間の
  //   Escape はポップオーバーを閉じます(1 回目 = ポップオーバー / 2 回目 = パネル)。
  const toolPanelFeature =
    features.filtering !== undefined || features.columnMenu !== undefined ? features.toolPanel : undefined;
  const toolPanel = toolPanelFeature?.createToolPanel({
    canUseFilterTab: columnFilterEnabled,
    canUseColumnsTab: enableColumnMenu,
    canUseSortTab: enableSorting,
    gridRootRef,
    alliedRef: filterPopover?.panelRef,
    suppressEscape: () => filterPopover?.isOpen() ?? false,
    onSuppressedEscape: () => filterPopover?.close(),
  });
  // ツールパネルを開く関数(列メニューの項目とハンドルの openFilterManager)。開発時は、足りない機能で開けないときに警告する。
  const openToolPanel = withOpenToolPanelWarnings(toolPanel?.open, features);
  // 追加(段階 3-3): 列フィルターのポップオーバーとツールパネルの部品(別のチャンク)の読み込み(view/lazyPopups.ts)。読み込み前は
  //   null(部品を描かない)。使える機能なら描いた後の暇なときに先読みし、先読みの前に開かれたらその場で読み込みます。読み込みに
  //   失敗したら閉じます。条件は React 版と同じ: 列フィルターのポップオーバーを開く入口は列メニューとツールパネルだけなので、
  //   どちらも無い構成と、filterType のある列が無いときは先読みしない。
  const filterPopoverViews =
    filterPopover && filteringFeature
      ? filteringFeature.createFilterPopoverViews({
          needed: filterPopover.isOpen,
          prefetch: () =>
            columnFilterEnabled() &&
            (columnMenu !== undefined || toolPanel !== undefined) &&
            visibleColumns().some((column) => Boolean(column.filterType)),
          onLoadError: filterPopover.close,
        })
      : undefined;
  const toolPanelViews =
    toolPanel && toolPanelFeature
      ? toolPanelFeature.createToolPanelViews({
          needed: () => toolPanel.activeTab() !== null,
          prefetch: () => toolPanel.availableTabs().length > 0,
          onLoadError: toolPanel.close,
        })
      : undefined;
  // 既定の上部バーの絞り込みのチップでフィルターのタブを開け閉めします(別のタブを出しているときはフィルターのタブへ切り替える)。
  const toggleFilterManager = () => {
    if (!toolPanel) {
      return;
    }
    if (untrack(toolPanel.activeTab) === 'filter') {
      toolPanel.close();
    } else {
      toolPanel.open('filter');
    }
  };

  // ── 右クリックメニュー(機能 features/contextMenu) ──
  //   本体の右クリックはシェルの 1 つの委譲のハンドラ(onContextMenu)で受け、対象(セル / 行番号)を DOM から逆引きして
  //   getContextMenuItems の項目でメニューを開きます。開かない対象や項目が空ならブラウザの標準のメニューのまま(空のパネルは
  //   出さない)。キーボード(Shift+F10 / メニューキー)はアクティブセルのメニューをセルの左下に開き、先頭の項目へフォーカスを
  //   移します。どれも React 版の GridShell.tsx と同じ処理です。機能セットに無ければ enableContextMenu は false(標準のメニュー)。
  const contextMenuFeature = features.contextMenu;
  const contextMenu = contextMenuFeature?.createCellContextMenu<T>({ gridRootRef });
  // 追加(1.18.0 / 右クリックの標準の項目): 標準の項目の名前(params.defaultItems)と、名前を項目へ広げて押したときの動きをつなぐ部品
  //   (機能 standardContextMenu。無い構成では作らず、defaultItems は [] = 名前は項目にならない。React 版と同じ)。動きの接続(update)は
  //   クリップボードや列のコマンドがそろう下流で行います。
  const standardContextMenuParts = features.standardContextMenu;
  const standardContextMenu = standardContextMenuParts?.createStandardContextMenu<T>() ?? null;
  // 名前を項目へ広げます(押したときの対象は開いた時点の選択とアクティブセルで決める)。
  const expandStandardMenuItem = (params: GridContextMenuParams<T>) =>
    standardContextMenu === null
      ? undefined
      : (name: GridContextMenuItemName) => {
          const live = store.getState();
          return standardContextMenu.expand(name, params, {
            selection: live.selection,
            activeCell: live.activeCell,
            // 追加(1.19.0 / 複数の範囲): 足した範囲も対象にします(React 版と同じ)。
            extraSelections: untrack(multiRangeActive) ? live.extraSelections : undefined,
          });
        };
  // 変更(1.18.0 / 右クリックの標準の項目): `enableContextMenu="standard"` は getContextMenuItems が無くても標準の項目で開きます。
  const contextMenuActive = () =>
    contextMenu !== undefined &&
    (props.enableContextMenu === 'standard' ||
      (props.enableContextMenu === true && props.getContextMenuItems !== undefined));
  // グリッドのポップアップを出しているか(シェルの Tab の順・キー操作・貼り付けを止める。React 版の isAnyGridPopupOpen)。
  const isAnyGridPopupOpen = () =>
    (filterPopover?.isOpen() ?? false) ||
    (columnMenu?.isOpen() ?? false) ||
    (toolPanel ? toolPanel.activeTab() !== null : false) ||
    (contextMenu?.isOpen() ?? false) ||
    // 追加(1.18.0 / 画面で書けるメモ): メモの画面を開いている間も。
    noteEditorSnapshot().target !== null;
  // キーボードで開こうとした時刻(ms)と開いたか。続けてブラウザが送る contextmenu(Shift+F10 / メニューキーの既定の動作)で、
  //   開いたときは標準のメニューを止め、開かなかった(項目が無い)ときは標準のメニューのままにします(項目をもう一度聞かない)。
  let keyboardContextMenu: { at: number; opened: boolean } | null = null;
  const openContextMenuForCell = (cell: CellCoord): boolean => {
    const root = gridRootRef.current;
    const columnsNow = untrack(orderedColumns);
    const column = columnsNow[cell.col];
    if (!contextMenuActive() || !contextMenuFeature || !contextMenu || !root || !column) {
      return false;
    }
    // 展開行のカードの中の入れ子のグリッドのセルは数えません。セルが描かれていない(画面の外)ときは表の左上に出します。
    const cellEl = Array.from(
      root.querySelectorAll<HTMLElement>(`[data-row-index="${cell.row}"] [data-ssg-col-key]`),
    ).find((element) => element.dataset.ssgColKey === column.key && !isInsideDetailCardOf(root, element));
    const rect = (cellEl ?? root).getBoundingClientRect();
    const state = untrack(ui);
    const params = contextMenuFeature.buildCellContextMenuParams<T>({
      cell,
      clientX: rect.left,
      clientY: cellEl ? rect.bottom : rect.top,
      rowModel: untrack(rowModel),
      orderedColumns: columnsNow,
      selection: state.selection,
      activeCell: state.activeCell,
      // 追加(1.19.0 / 複数の範囲): 足した範囲の中の右クリックも「範囲の中」(React 版と同じ)。
      extraSelections: untrack(extraSelections),
      resolveRevertItems: resolveRevertItems(),
      resolveDefaultItems: standardContextMenu?.resolveDefaultItems,
    });
    if (!params) {
      return false;
    }
    // 変更(1.18.0): 標準の項目の名前は項目へ広げます(core logic/contextMenuItems。React 版と同じ)。
    const items = contextMenuFeature.resolveItemsToOpen<T>(params, {
      getContextMenuItems: props.getContextMenuItems,
      standard: props.enableContextMenu === 'standard',
      expand: expandStandardMenuItem(params),
    });
    if (!items) {
      return false;
    }
    if (props.onContextMenuOpen) {
      callInOwnTick(props.onContextMenuOpen, params);
    }
    contextMenu.open(params, items, { focus: 'firstItem' });
    return true;
  };
  // キーの操作(keydown)から開くときの入口。開いたときは、続けて来るキーボードの contextmenu(右ボタン以外)を 1 秒の間に 1 回だけ
  //   window の capture で止めます(Windows のメニューキーは keyup で contextmenu を送り、フォーカスはもう表の外へ移っている)。
  const openContextMenuFromKeyboard = (cell: CellCoord): boolean => {
    const opened = openContextMenuForCell(cell);
    keyboardContextMenu = { at: performance.now(), opened };
    if (opened && typeof window !== 'undefined') {
      const stop = (): void => {
        window.removeEventListener('contextmenu', onContextMenu, true);
        window.removeEventListener('keydown', stop, true);
        window.removeEventListener('pointerdown', stop, true);
        window.clearTimeout(timer);
      };
      const onContextMenu = (event: MouseEvent): void => {
        stop();
        if (event.button !== 2) {
          event.preventDefault();
        }
      };
      const timer = window.setTimeout(stop, 1000);
      window.addEventListener('contextmenu', onContextMenu, true);
      window.addEventListener('keydown', stop, true);
      window.addEventListener('pointerdown', stop, true);
    }
    return opened;
  };
  const handleBodyContextMenu = (event: MouseEvent & { currentTarget: HTMLDivElement }) => {
    if (!contextMenuActive() || !contextMenuFeature || !contextMenu) {
      return;
    }
    // キーボードから来た contextmenu(フォーカスを持つシェルか入力受けが対象で、右ボタンではない。Chrome は button が -1)。
    //   直前にキーで開いたなら標準のメニューを止めるだけ、keydown を経ずに来た(OS がキーを contextmenu に変える)ならここで
    //   開きます。検索欄などシェルの中の入力欄では標準のメニューのまま。
    const target = event.target instanceof Element ? event.target : null;
    const fromShellFocus = target !== null && (target === event.currentTarget || target.hasAttribute(IME_INPUT_ATTRIBUTE));
    if (event.button !== 2 && fromShellFocus) {
      const fromKeyboard = keyboardContextMenu;
      if (fromKeyboard && performance.now() - fromKeyboard.at < 1000) {
        if (fromKeyboard.opened) {
          event.preventDefault();
        }
        return;
      }
      const activeCell = untrack(ui).activeCell;
      if (activeCell && openContextMenuForCell(activeCell)) {
        event.preventDefault();
      }
      return;
    }
    const state = untrack(ui);
    const params = contextMenuFeature.buildBodyContextMenuParams<T>({
      event,
      rowModel: untrack(rowModel),
      orderedColumns: untrack(orderedColumns),
      selection: state.selection,
      activeCell: state.activeCell,
      // 追加(1.19.0 / 複数の範囲): 足した範囲の中の右クリックも「範囲の中」(React 版と同じ)。
      extraSelections: untrack(extraSelections),
      resolveRevertItems: resolveRevertItems(),
      resolveDefaultItems: standardContextMenu?.resolveDefaultItems,
    });
    if (!params) {
      return;
    }
    // 空(または未定義・押せる項目が無い)なら標準のメニューへ(空のパネルは出さない)。
    const items = contextMenuFeature.resolveItemsToOpen<T>(params, {
      getContextMenuItems: props.getContextMenuItems,
      standard: props.enableContextMenu === 'standard',
      expand: expandStandardMenuItem(params),
    });
    if (!items) {
      return;
    }
    // ここで初めて標準のメニューを止め、グリッドのメニューを開きます。
    event.preventDefault();
    if (props.onContextMenuOpen) {
      callInOwnTick(props.onContextMenuOpen, params);
    }
    contextMenu.open(params, items);
  };
  // 開いているメニュー(項目と位置と読み上げの名前)。閉じている間 / 位置が決まる前は null。
  const contextMenuView = createMemo(() => {
    const snapshot = contextMenu?.snapshot();
    if (!snapshot?.state || !snapshot.layout) {
      return null;
    }
    const texts = localeTexts() as unknown as { contextMenuRow: string; contextMenuCell: string };
    return {
      items: snapshot.state.items,
      layout: snapshot.layout,
      ariaLabel: snapshot.state.params.target.type === 'rowHeader' ? texts.contextMenuRow : texts.contextMenuCell,
    };
  });

  // ── キー操作 ──
  const keyboard = createKeyboardController<T>();
  connectController(keyboard, () => ({
    uiState: ui(),
    // 端の固定列へ移ったときに中央の横のスクロールを端へ戻す(S12-05。React 版と同じ)。
    scrollContainerRef,
    // イベントの時点の状態は store から読む(core controllers/liveUiState)。
    getUiState: store.getState,
    rowModel: rowModel(),
    visibleColumns: orderedColumns(),
    readOnly: editLocked(),
    canEditCell: canEditCell(),
    setEditorInitialValue,
    dispatch,
    handleCopy: clipboard.handleCopy,
    // 追加(1.10.0 / Excel のキー): Ctrl / ⌘ + X の切り取り(excelShortcuts で外したときは渡さない)と、ほかの 6 つ(機能)。
    handleCut: resolvedExcelShortcuts().cut ? clipboard.handleCut : undefined,
    // 追加(1.10.0 / 入力行): 編集していない入力行の Escape は下書きを捨てる。
    onEscapeNewRow: newRowActive() ? engine.newRow.discardAt : undefined,
    // 追加(1.13.0 の実アプリでの点検 RD3-05 / RD5-07): 削除の行に着いた後の ↑ ↓ はその行から(React 版と同じ)。
    getChangeNavOrigin: diffActive()
      ? () => resolveChangeNavOrigin(store.getViewState(), store.getState().activeCell, rowModel())
      : undefined,
    onTabPastNewRowDraft: newRowActive() ? engine.newRow.commitFromLastColumn : undefined,
    onShortcutKeyDown: excelShortcutCommandsEnabled() ? engine.excelShortcuts.handleKeyDown : undefined,
    openFind: findShortcut() ? openFindFromShortcut : undefined,
    // 追加(1.12.0 / 検索と置換): Ctrl+H で置換の段も開く(置換が使えて shortcut が true のときだけ横取り)。
    openFindReplace: findShortcut() && findReplaceEnabled() ? openFindReplaceFromShortcut : undefined,
    handleCellDoubleClick: tryStartEditCell,
    isWholeGridSelected: isWholeGridSelected(),
    selectEntireGrid,
    onUndo: history.undo,
    onRedo: history.redo,
    onClearSelection: clearSelectedCells,
    enableClearOnDelete: props.enableClearOnDelete ?? true,
    onToggleCheckboxCell: cells.toggleCheckbox,
    onToggleGroup: handleGroupToggle,
    onToggleDetailRow: detailRowEnabled() ? detailRows.toggleFromKeyboard : undefined,
    resolvePageRow,
    openColumnMenu: columnMenuEnabled() ? openColumnMenuForCell : undefined,
    openContextMenu: contextMenuActive() ? openContextMenuFromKeyboard : undefined,
    // 追加(1.18.0 / 画面で書けるメモ): Shift+F2 でアクティブセルのメモの画面(書ける表か、メモがあるセルだけ。React 版と同じ)。
    onOpenCellNote: cellNotesActive() && cellNotesController !== null ? cellNotesController.open : undefined,
    // 最終列の Tab: その行のカードが開いていればカードの最初の要素へ、無ければ表の直後の目印から既定の Tab(段階 2 C-N2 / F-10)。
    onTabPastLastColumn: detailRows.handleTabPastLastColumn,
    // 追加(1.9.0 / ツリーデータ): 木の列のセルの Alt+Shift+↓ / ↑ で開く / 閉じる。
    onToggleTreeRow: treeStage() ? engine.gridApi.toggleTreeCell : undefined,
    // 追加(1.16.0 / セルの結合): 結合から出るとき(入ったセルの行 / 列から)。
    cellSpans: engine.cellSpan,
    // 追加(1.17.0 / 見出しのフィルター欄): 表の 1 行目の ↑ で、その列の欄へ(欄の無い列は今までどおり動かない)。
    onArrowUpFromFirstRow:
      headerFiltersActive() && headerFilterController !== null
        ? (cell: CellCoord | null) => {
            // 行の無い表(null)は最後にいた欄へ(1.17.0 の実アプリの点検 HF1-02)。
            if (cell === null) {
              return headerFilterController.enterFromGrid(null);
            }
            const column = untrack(orderedColumns)[cell.col];
            return column !== undefined && headerFilterController.enterFromGrid(column.key);
          }
        : undefined,
  }), 'render', 'keyboard');

  // ── 編集(コントローラは上のポインタの前で作っている) ──
  connectController(edit, () => ({
    uiState: ui(),
    rows: rows(),
    visibleColumns: orderedColumns(),
    rowModel: rowModel(),
    setEditorInitialValue,
    onRowsChange: spanRowsChange(),
    applyServerSideCellEdits: applyServerSideCellEdits(),
    dispatch,
    gridRootRef,
    // 追加(1.16.0 / セルの結合): Enter / Tab の確定の後の移動は結合の外へ(入ったセルの行 / 列から)。
    cellSpans: engine.cellSpan,
    editorActionGuardRef,
    readOnly: editCommitLocked(),
    startLocked: loading(),
    canEditCell: canEditCell(),
    localeTexts: localeTexts(),
    followsRow: activeRowFollowEnabled(),
    getUiState: store.getState,
    rowKeyGetter: resolvedRowKeyGetter(),
    // 追加(1.7.0 / 検索できる選択エディタ): select の fillRow が書く項目の列(reject の検査に使う。隠した列も含む全部の列)。
    columns: columns(),
  }), 'render', 'edit');
  connectController(cells, () => ({
    rows: rows(),
    rowModel: rowModel(),
    orderedColumns: orderedColumns(),
    uiState: ui(),
    getUiState: store.getState,
    readOnly: editLocked(),
    canEditCell: canEditCell(),
    handleRowsChange: spanRowsChange(),
    applyServerSideCellEdits: applyServerSideCellEdits(),
    startEditWithValue: edit.startEditWithValue,
    dispatch,
  }), 'render', 'cells');
  // 追加(1.10.0 / Excel のキー): 切り取り以外の 6 つのキーのコマンド(core engine/excelShortcutCommands。機能 excelShortcuts)。
  connectController(engine.excelShortcuts, () => ({
    rows: rows(),
    rowModel: rowModel(),
    orderedColumns: orderedColumns(),
    uiState: ui(),
    getUiState: store.getState,
    readOnly: editLocked(),
    canEditCell: canEditCell(),
    handleRowsChange: spanRowsChange(),
    applyServerSideCellEdits: applyServerSideCellEdits(),
    dispatch,
    shortcuts: resolvedExcelShortcuts(),
    localeTexts: localeTexts(),
    commitEdit: (value: unknown) => edit.commitEdit(value),
    endEdit: edit.cancelEdit,
  }), 'render', 'excelShortcuts');
  // ── IME オンのままの直接入力(機能 features/imeDirectInput) ──
  //   imeDirectInput が有効なときだけ、シェルの末尾の透明な入力受けへグリッドのフォーカスを置き、IME の変換をそこで始めます。
  //   変換が確定したら、確定した文字を初期値に通常の編集を始めます(startEditWithValue)。本体は core
  //   controllers/imeInputController(engine.imeInput)。入力受けの位置はセルの要素から測るので、セルを描いた後の 'effect' で
  //   update します(React 版はレイアウト effect)。機能セットに無ければ無効(engine.imeInput も代役)です。
  const imeDirectInputEnabled = createMemo(() => (props.imeDirectInput ?? false) && imeFeature !== undefined);
  connectController(
    engine.imeInput,
    () => {
      // 読むだけ(args には入れない): アクティブセルが描かれたら update し直します。コントローラは描かれていないセルへは
      //   入力受けを合わせられず、次の update で合わせ直す作りで、React 版は描くたびに update するので、画面の外へ跳んだ
      //   アクティブセル(Ctrl+End など)へもスクロールで描かれた後に合う。Solid 版はスクロールでは args が変わらないため。
      activeCellRendered();
      return {
        enabled: imeDirectInputEnabled(),
        gridRootRef,
        editing: ui().editingCell !== null,
        activeCell: ui().activeCell,
        resolveCell: (cell: CellCoord) => {
          const column = untrack(orderedColumns)[cell.col];
          return column ? { colKey: column.key, align: column.align } : null;
        },
        canStartEdit: (cell: CellCoord) =>
          imeFeature?.canStartImeEdit(
            {
              rowModel: untrack(rowModel),
              columns: untrack(orderedColumns),
              readOnly: untrack(editLocked),
              canEditCell: untrack(canEditCell),
            },
            cell,
          ) === true,
        startEdit: edit.startEditWithValue,
        // number の列は確定した文字を半角の数値の表記へ直して編集を始めます(読めない変換は捨てる)。
        resolveEditText: (cell: CellCoord, text: string) =>
          imeFeature ? imeFeature.resolveImeEditText(untrack(orderedColumns), cell, text, untrack(rowModel)) : text,
      };
    },
    'effect',
    'imeInput',
  );
  // 入力受けを外したら(imeDirectInput を false にした)コントローラから切り離します(React 版の ref の null)。
  createEffect(imeDirectInputEnabled, (enabled) => {
    if (!enabled) {
      engine.imeInput.attach(null);
    }
  }, { name: 'imeInputDetach' });

  // ダブルクリック: 利用側の onCellDoubleClick が preventDefault しなければ編集を始める(React 版と同じ)。
  cellDoubleClickRef.current = (cell, event) => {
    if (engine.cellEventNotifier.notifyCellDoubleClick(cell, event)) {
      return;
    }
    tryStartEditCell(cell);
  };

  // ── Escape をグリッドが使うとき、外側(ダイアログなど)へ渡さない(core controllers/escapeClaimController) ──
  //   機能なしの構成ではグリッドのポップアップ(列メニュー / フィルター / ツールパネル / 右クリックメニュー)が無い。
  const escapeClaim = createEscapeClaimController();
  connectController(escapeClaim, () => ({
    gridRootRef,
    isClaimedTarget: (target: Element, root: HTMLElement) => {
      const state = store.getState();
      if (!root.contains(target)) {
        const popupOpen = untrack(isAnyGridPopupOpen);
        if (target.closest(GRID_POPUP_SELECTOR) !== null) {
          return popupOpen || state.editingCell !== null;
        }
        // 右クリックメニューは開くときにフォーカスを外す(blurForPopover)ので、Escape の対象は body になる。その Escape は
        //   メニューを閉じるのに使う(React 版と同じ)。
        const ownerDocument = target.ownerDocument;
        return popupOpen && (target === ownerDocument.body || target === ownerDocument.documentElement);
      }
      // 変更(1.17.0 / レビュー B-3): 見出しのフィルター欄の Escape も(打ちかけを戻して表へ戻るのに使う)。
      if (target.closest('.ssg-cell-editor, [data-ssg-find-bar], .ssg-header-filter-row') !== null) {
        return true;
      }
      if (target === root || target.hasAttribute('data-ssg-ime-input')) {
        // 1 セルのコピーの後の Escape も(コピー範囲の点線を消す。React 版と同じ)。
        return state.editingCell !== null || isClearableSelection(state.selection, state.extraSelections) || untrack(copiedSelection) !== null;
      }
      return false;
    },
    // 追加(1.18.0 の点検 MN1-01): 状態が変わったら、前もって付ける印を見直す(React 版と同じ)。
    subscribe: store.subscribe,
  }), 'render', 'escapeClaim');
  const handleShellKeyDown = (event: KeyboardEvent) => {
    // ポップアップを出している間はグリッドのキー操作を止めます(React 版と同じ)。
    if (!untrack(isAnyGridPopupOpen)) {
      handleRootKeyDown(event);
    }
    if (isEscapeClaimedByGrid(event)) {
      event.stopPropagation();
    }
  };
  const handleRootKeyDown = (event: KeyboardEvent) => {
    keyboard.handleKeyDown({
      key: readEventKey(event),
      ctrlKey: event.ctrlKey,
      metaKey: event.metaKey,
      shiftKey: event.shiftKey,
      altKey: event.altKey,
      isComposing: isImeComposingKeyEvent(event),
      target: event.target,
      preventDefault: () => event.preventDefault(),
    });
    // セルや見出しの中の要素で Tab を押し、表の中にもう止まる要素が無いときは表の外へ(カードがあるときだけ)。
    detailRows.handleRootKeyDownAfter(event);
  };

  // ── 列(並べ替え / 列幅のドラッグ。core engine/columnCommands) ──
  const columnCommands = engine.columnCommands;
  connectController(columnCommands, () => ({
    columns: columns(),
    visibleColumns: visibleColumns(),
    orderedColumns: orderedColumns(),
    columnWidths: paneResolution().effectiveColumnWidths,
    onColumnsChange: inOwnTick(props.onColumnsChange),
    dispatch,
    // 列を変えた後、アクティブセルを列のキーに付いていかせる(S12-01。React 版と同じ)。
    getUiState: store.getState,
    enableSorting: enableSorting(),
    sort: ui().sort,
    globalFilterText: selectGlobalFilter(ui()),
    closeColumnMenu: columnMenu?.close ?? noop,
    openToolPanel,
    openColumnFilterPopover: filterPopover?.open ?? noop,
    runAutosize: columnAutosize?.runAutosize,
    // 列メニューで固定を外した列を同じグループの中央の列の隣へ置く(1.6.0 の実アプリの点検 G3-04。React 版と同じ)。
    placeUnpinnedColumn: placeUnpinnedColumn(),
  }), 'render', 'columnCommands');

  // ── 追加(1.18.0): 画面で書けるメモと右クリックの標準の項目の接続(React 版の GridShell.tsx と同じ)──
  //   メモ(機能 cellNotes): 表・開く口(Shift+F2 / 右クリック / ハンドルの openCellNote)・書く口(onCellNotesChange)。セルの番地は
  //   バーと同じ数え方(通し番号・ラベル行と合成列を数えない)。
  const getCellSpanAt = (row: number, col: number) => engine.cellSpan.current().getSpan(row, col);
  if (cellNotesController) {
    connectController(cellNotesController, () => ({
      active: cellNotesActive(),
      notes: props.cellNotes,
      onCellNotesChange: inOwnTick(props.onCellNotesChange),
      rowModel: rowModel(),
      orderedColumns: orderedColumns(),
      gridRootRef,
      toSpanAnchor: (cell: CellCoord) => {
        const span = getCellSpanAt(cell.row, cell.col);
        return span === null || (span.top === cell.row && span.left === cell.col) ? cell : { row: span.top, col: span.left };
      },
      scrollToCell: (cell: CellCoord) => engine.gridApi.scrollToCellInternal(cell.row, cell.col, 'auto'),
      describeCell: (cell: CellCoord) =>
        formatGridCellLabel(
          { row: cell.row + untrack(pageStart), col: cell.col },
          untrack(columnNamer),
          untrack(rowNumberer),
          untrack(localeTexts),
        ),
    }), 'render', 'cellNotes');
  }
  // 右クリックの標準の項目(機能 standardContextMenu): 押したときの動きは今あるキーの処理(クリップボード・Delete・列メニューの
  //   並べ替え・列フィルター)と、行の挿入と削除(履歴の包み = 元に戻す 1 回)。
  if (standardContextMenu) {
    connectController(standardContextMenu, () => ({
      availability: standardContextMenuParts
        ? standardContextMenuParts.resolveStandardContextMenuAvailability({
            readOnly: readOnly(),
            isServerSide: isServerSide(),
            canWriteCells: isServerSide() ? props.dataSource?.updateRows !== undefined : props.onRowsChange != null,
            hasRowsChange: props.onRowsChange != null,
            hasCreateRow: props.createRow !== undefined,
            grouping: rowGroupingActive(),
            treeData: treeDataActive(),
            notes: cellNotesActive(),
            columnFilter: columnFilterEnabled(),
            sorting: enableSorting(),
            changeTracking: changeTrackingActive(),
          })
        : NO_STANDARD_MENU_AVAILABILITY,
      busy: loading() || refetchingRows(),
      texts: localeTexts() as unknown as Parameters<StandardContextMenu<T>['update']>[0]['texts'],
      isMac: standardContextMenuParts?.isMacPlatform() ?? false,
      rowModel: rowModel(),
      orderedColumns: orderedColumns(),
      rows: rows(),
      createRow: props.createRow,
      onRowsChange: handleRowsChange(),
      getRowKey: resolvedRowKeyGetter(),
      revealAfterRowsChange: engine.gridApi.revealAfterRowsChange,
      dispatch,
      getSpan: getCellSpanAt,
      copy: clipboard.handleCopy,
      cut: clipboard.handleCut,
      pasteText: clipboard.pasteText,
      readClipboardText:
        typeof navigator !== 'undefined' && navigator.clipboard?.readText !== undefined
          ? () => navigator.clipboard.readText()
          : undefined,
      gridRootRef,
      clear: clearSelectedCells,
      isCellWritable: cells.canWriteCell,
      getSort: () => store.getState().sort,
      notes:
        cellNotesActive() && cellNotesController !== null
          ? {
              resolveTarget: cellNotesController.resolveTarget,
              isWritable: cellNotesController.isWritable,
              open: cellNotesController.open,
              remove: cellNotesController.remove,
            }
          : undefined,
      // 列フィルターの無い列(filterType を書いていない)と custom の列では「この値で絞り込む」を押せない形に。
      resolveFilterType: (column: UnboundGridColumn<T>) => {
        if (column.filterType === undefined || column.filterType === 'custom' || !filterPopover) {
          return null;
        }
        const type = filterPopover.resolveColumnFilterType(column as unknown as GridColumn<T>);
        return type === 'custom' ? null : type;
      },
      applyColumnFilter: (columnKey: string, descriptor: ColumnFilterValue) =>
        dispatch(gridActions.setColumnFilter(columnKey, descriptor)),
      sortColumn: columnCommands.handleColumnMenuSortChange,
      multiSelectSeparator: localeTexts().multiSelectSeparator,
      // 追加(1.18.0 の点検 MN4-04): 読み込みが始まったら書き換える項目のメニューを閉じる(React 版と同じ)。
      getOpenMenuParams: () => contextMenu?.snapshot().state?.params ?? null,
      closeMenu: () => contextMenu?.close(),
    }), 'render', 'standardContextMenu');
  }

  // ── 適用中のフィルターの一覧と、列へ移ってフィルターを開く処理(機能 features/filtering。ツールパネルのフィルターのタブと
  //   チップのバーが使う) ──
  const filterManagement = features.filtering?.createFilterManagement<T>({
    columns,
    orderedColumns,
    visibleColumns,
    columnFilters,
    scrollContainerRef,
    gridRootRef,
    paneLayout,
    leftPaneTotalWidth: () => paneResolution().leftPaneTotalWidth,
    centerLeadingWidth: () => paneResolution().centerLeadingWidth,
    rightPaneTotalWidth: () => paneResolution().rightPaneTotalWidth,
    openColumnFilterPopover: filterPopover?.open ?? noop,
    groupColumns: activeGroupColumns,
    localeTexts,
    columnTitles,
  });
  // ツールパネルの「列」タブへ渡す全列(見えていない列も。所属のペインは固定の指定から)。
  const columnChooserItems = createMemo(() =>
    columns().map((column) => ({
      key: column.key,
      title: column.title || column.key,
      visible: column.visible !== false,
      pane: getColumnPane(column),
      // グループ化している間のグループ元の列は表示を切り替えられない印(React 版の DF-22)。
      grouped: rowGroupingActive() && column.rowGroup === true ? true : undefined,
      // 列のグループ(1.6.0。パネルはグループごとにまとめて出す)。
      groups: columnGroupTree()
        ?.pathByColumn.get(column.key)
        ?.map((group) => ({ key: group.key, title: group.title || group.key })),
    })),
  );
  // 列のタブで引いた列も、列見出しのドラッグと同じく自分のグループの中だけ動きます(1.6.0)。
  const clampColumnChooserDrop = createMemo(() => {
    const tree = columnGroupTree();
    return tree && columnGroupsFeature ? columnGroupsFeature.createColumnChooserDropClamp(tree, columns()) : undefined;
  });
  // ツールパネルの「並び替え」タブへ渡す、並び替えに選べる列(見えている列 + グループ化している間のグループ元の列 = グループ元の
  //   列のソートでグループごと並び替わる。合成列は除く。React 版と同じ)。
  const sortManagerColumns = createMemo(() =>
    [...visibleColumns(), ...activeGroupColumns()]
      .filter((column) => !isSyntheticColumnKey(column.key))
      .map((column) => ({ key: column.key, title: columnTitles()?.get(column.key) ?? (column.title || column.key) })),
  );
  // タブのバッジ: フィルター = 適用中の列フィルターの数 + グローバル(文字があれば 1)/ 並び替え = 基準の数。
  const showGlobalFilterRow = () => globalFilterEnabled() && globalFilterText().trim().length > 0;
  const toolPanelTabs = createMemo(() =>
    (toolPanel?.availableTabs() ?? []).map((tab) => {
      const texts = localeTexts();
      if (tab === 'filter') {
        return {
          tab,
          label: texts.toolPanelFilters,
          badge: (filterManagement?.entries().length ?? 0) + (showGlobalFilterRow() ? 1 : 0),
        };
      }
      if (tab === 'sort') {
        return { tab, label: texts.toolPanelSort, badge: ui().sort.length };
      }
      return { tab, label: texts.toolPanelColumns };
    }),
  );

  // 列メニューのグループ化の入口。列のどれかに rowGroup を書いている(false を含む = グループ化を使う表)ときだけ出す(グループ化を
  //   使わない表のメニューは変えない)。列の定義は controlled なので onColumnsChange が要り、グループ化の機能・clientSide が条件
  //   ・ラベル行なし(React 版と同じ)。集計のある列(aggFunc)はグループ化の対象に出さない。
  const columnMenuGroupingAvailable = createMemo(
    () =>
      groupingFeature !== undefined &&
      !isServerSide() &&
      !labelRowEnabled() &&
      props.onColumnsChange !== undefined &&
      columns().some((column) => column.rowGroup !== undefined),
  );

  // ── 列見出しのドラッグによる並べ替え(機能 features/columnReorder。core controllers/columnHeaderDragController) ──
  //   onColumnsChange があるときだけ見出しに grip を出します(React 版と同じ)。ドラッグ中は状態を変えず、ドロップの縦線 /
  //   ゴースト / live 方式の追従はコントローラが DOM へ直接書きます。確定は columnCommands の applyColumnOrderAndPin。
  //   live 方式は motion が 'off' のときゴーストへ(React 版と同じ)。
  // 列のグループがあるときの、列を置ける所の決まり(core logic/columnGroups)。
  const columnGroupDragSupport = createMemo(() => {
    const tree = columnGroupTree();
    return columnGroupsFeature && tree ? { ...columnGroupsFeature, tree } : null;
  });
  const columnReorder = features.columnReorder?.createColumnReorder<T>(() => ({
    enabled: Boolean(props.onColumnsChange),
    columns: columns(),
    paneLayout: paneLayout(),
    leftPaneScrollRef,
    rightPaneScrollRef,
    bodyScrollRef,
    scrollContainerRef,
    leftLeadingWidth: paneResolution().leftLeadingWidth,
    centerLeadingWidth: paneResolution().centerLeadingWidth,
    rightLeadingWidth: paneResolution().rightLeadingWidth,
    applyColumnOrderAndPin: columnCommands.applyColumnOrderAndPin,
    ghostSlot: slots().dragGhost,
    motion: resolvedMotion() === 'off' ? 'ghost' : (props.columnDragMotion ?? 'ghost'),
    // 列のグループ(1.6.0): 列はグループの中でだけ動かし、グループの見出しの掴み手でグループごと動かす。
    columnGroups: columnGroupDragSupport(),
  }));
  const columnDragHandler = createMemo(() =>
    columnReorder && props.onColumnsChange ? columnReorder.onColumnDragHandlePointerDown : undefined,
  );
  const columnGroupDragHandler = createMemo(() =>
    columnReorder && props.onColumnsChange ? columnReorder.onColumnGroupDragHandlePointerDown : undefined,
  );
  // ドロップの縦線(各ペインに常設。表示と位置はコントローラが直接書く)。高さは見出しから合計行までを貫く(React 版と同じ)。
  const renderColumnDropIndicator = (pane: ColumnPane) =>
    columnReorder ? (
      <div
        ref={(element) => columnReorder.setIndicator(pane, element)}
        class="ssg-col-drop-indicator"
        style={{
          position: 'absolute',
          top: '0',
          height: px(headerHeight() + vertical().physicalBodyHeight + footerHeight()),
          transform: 'translateX(-1px)',
          'pointer-events': 'none',
          'z-index': 8,
          display: 'none',
        }}
      />
    ) : null;

  // ── 行の移動(ドラッグの確定 / 命令的 API の moveRow。React 版と同じくシェルに置く = 機能が無くても moveRow は動く) ──
  //   moveArrayItem が何もしない(同じ位置 / 範囲外)なら onRowsChange も onRowMove も呼びません。履歴(handleRowsChange)を
  //   通すので元に戻せます。動かしたら true(ドラッグで離したときのアクティブセルを決めるため)。
  const commitRowMove = (fromIndex: number, toIndex: number): boolean => {
    const onRowsChange = handleRowsChange();
    if (!onRowsChange) {
      return false;
    }
    const currentRows = rows();
    const next = moveArrayItem(currentRows, fromIndex, toIndex);
    if (next === currentRows) {
      return false;
    }
    const movedRow = currentRows[fromIndex] as T;
    const nextRows = next as T[];
    onRowsChange(nextRows);
    if (props.onRowMove) {
      callInOwnTick(props.onRowMove, {
        rowKey: resolvedRowKeyGetter()(movedRow, fromIndex),
        fromIndex,
        toIndex,
        rows: nextRows,
      });
    }
    return true;
  };
  const moveRowByKey = (rowKey: GridRowKey, toIndex: number) => {
    // clientSide(rows + onRowsChange)専用。サーバーサイドでは何もしない(開発時は警告する。React 版と同じ)。
    if (isServerSide()) {
      warnMoveRowOnServerSide();
      return;
    }
    const getKey = resolvedRowKeyGetter();
    const fromIndex = rows().findIndex((row, index) => getKey(row, index) === rowKey);
    if (fromIndex < 0) {
      return;
    }
    commitRowMove(fromIndex, toIndex);
  };
  // ドラッグで離したとき: 行のホバーを外し、離した行(動かした先)をアクティブセルにする。列は今のアクティブセルの列(無いか
  //   合成列なら先頭のデータ列)で、横の見える範囲に丸ごと無ければ、丸ごと見えている先頭のデータ列、それも無ければいちばん
  //   広く見えているデータ列(React 版の GridShell.tsx の commitRowMoveFromDrag と同じ判断。1.0.2 の RV-F3 / QA-6)。
  // 変更(1.15.0 / ページ送り): ドラッグの index はページの中の番号なので、ページの先頭の行を足して rows の index にします
  //   (ページ送りでもドラッグはページの中だけ。React 版と同じ)。
  const commitRowMoveFromDrag = (pageFromIndex: number, pageToIndex: number) => {
    const offset = untrack(pageStart);
    const fromIndex = pageFromIndex + offset;
    const toIndex = pageToIndex + offset;
    const moved = commitRowMove(fromIndex, toIndex);
    applyHoveredRowChange(null);
    const columnsNow = orderedColumns();
    const layout = paneLayout();
    const resolution = paneResolution();
    const isDataCol = (col: number) => {
      const column = columnsNow[col];
      return column !== undefined && !isControlColumnKey(column.key);
    };
    // 列の見えている幅と、丸ごと見えているか(固定ペインの列はいつも見えている)。
    const resolveColVisibility = (col: number): { visible: number; whole: boolean } => {
      const single = computeSinglePaneColumnExtent(layout, col);
      const scrollElement = scrollContainerRef.current;
      if (!single || single.pane !== 'center' || !scrollElement) {
        return single !== null ? { visible: single.extent.width, whole: true } : { visible: 0, whole: false };
      }
      const left = resolution.leftPaneTotalWidth + resolution.centerLeadingWidth + single.extent.start;
      const right = left + single.extent.width;
      const visibleLeft = scrollElement.scrollLeft + resolution.leftPaneTotalWidth;
      const visibleRight = scrollElement.scrollLeft + scrollElement.clientWidth - resolution.rightPaneTotalWidth;
      return {
        visible: Math.max(0, Math.min(right, visibleRight) - Math.max(left, visibleLeft)),
        whole: left >= visibleLeft && right <= visibleRight,
      };
    };
    const activeCol = store.getState().activeCell?.col;
    let col = activeCol !== undefined && isDataCol(activeCol) ? activeCol : resolveFirstDataColIndex(columnsNow);
    if (!resolveColVisibility(col).whole) {
      let widest = -1;
      let widestVisible = 0;
      let wholeCol = -1;
      for (let index = 0; index < columnsNow.length && wholeCol < 0; index += 1) {
        if (!isDataCol(index)) {
          continue;
        }
        const visibility = resolveColVisibility(index);
        if (visibility.whole) {
          wholeCol = index;
        } else if (visibility.visible > widestVisible) {
          widest = index;
          widestVisible = visibility.visible;
        }
      }
      if (wholeCol >= 0) {
        col = wholeCol;
      } else if (widest >= 0 && widestVisible > resolveColVisibility(col).visible) {
        col = widest;
      }
    }
    engine.gridApi.handle.selectCell(moved ? toIndex : fromIndex, col);
  };

  // ── 行ドラッグによる並べ替え(機能 features/rowDrag。core controllers/rowDragController) ──
  //   ハンドル列(合成列)は enableRowDrag で core の列の解決が足し、セルの中身はハンドルの部品(renderCellContent)。
  //   動かせるのは表示順が rows の順のときだけ(ソート / フィルター中はハンドルが淡色)。live 方式は motion が 'off' の
  //   ときゴーストへ(React 版と同じ)。
  const rowDragFeature = features.rowDrag;
  const rowDrag = rowDragFeature?.createRowDrag<T>({
    controller: () => ({
      enabled: rowDragOperable(),
      rowMetrics: vertical().rowMetrics,
      headerHeight: headerHeight(),
      footerHeight: footerHeight(),
      stickyTopHeight: stickyTopHeight(),
      verticalScaleFactor: vertical().verticalScaleFactor,
      windowBaseOffsetPx: vertical().overlayBaseOffset,
      scrollContainerRef,
      bodyScrollRef,
      gridRootRef,
      // 追加(1.4.1 / AP-11 のレビュー): フォーカスを移した後に、開いたままの custom エディタの編集を終える。
      endEditLeftOpen: edit.endEditLeftOpen,
      commitRowMove: commitRowMoveFromDrag,
      ghostSlot: slots().dragGhost,
      motion: resolvedMotion() === 'off' ? 'ghost' : (props.rowDragMotion ?? 'ghost'),
      // 追加(1.16.0 / セルの結合): 引いている間は結合を外す(結合の列があるときだけ)。
      onDraggingChange: cellSpanBaseIndex().active || rowDragging() ? handleRowDraggingChange : undefined,
    }),
    rowModel,
    visibleColumns,
    canDropRow: () => props.canDropRow,
    rows,
    resolveRowKey: resolvedRowKeyGetter,
    hasRowKeys: () => props.rowKeyGetter !== undefined,
    dragRowLabel: () => (localeTexts() as unknown as { dragRowLabel: string }).dragRowLabel,
    rowOffset: pageStart,
  });
  // 行ドロップの位置のガイド線(各ペインの本体の層。左端のペインはキャップ付き)。キャップの有無は class の中で読む(呼ぶ側の式で
  //   読むと、列幅などでペインの解決が変わるたびに要素ごと作り直し、コントローラが書いた位置が消えるため)。
  const renderRowDropIndicator = (pane: ColumnPane, cap: () => boolean) =>
    rowDrag ? (
      <Show when={rowDragAvailable()}>
        <div
          ref={(element) => rowDrag.setIndicator(pane, element)}
          class={['ssg-row-drop-indicator', { 'ssg-row-drop-indicator--cap': cap() }]}
        />
      </Show>
    ) : null;

  // ── 見出しの角 / 行番号 / 列見出しのホバー ──
  const handleCornerHeaderPointerDown = (event: PointerEvent) => {
    event.preventDefault();
    if (event.button !== 0) {
      return;
    }
    if (viewRowCount() === 0 || visibleColumns().length === 0) {
      return;
    }
    gridRootRef.current?.focus({ preventScroll: true });
    // 追加(1.4.1 / AP-11 のレビュー): 開いたままの custom エディタの編集を終えます(セルを押したときと同じ)。
    edit.endEditLeftOpen();
    // 全選択のチェックがあるときは、角で行の選択の全選択 / 解除を切り替えます(表全体のセルの選択より先)。
    if (enableSelectAllRows()) {
      rowSelectionCommands.handleToggleSelectAllRows();
      return;
    }
    if (isWholeGridSelected()) {
      dispatch(gridActions.clearSelection());
      dispatch(gridActions.activateCell(null));
      return;
    }
    selectEntireGrid();
  };
  const handleRowHeaderPointerLeave = (rowIndex: number) => {
    applyHoveredRowChange((current) => (current === rowIndex ? null : current));
  };
  const handleColumnHeaderPointerLeave = (colIndex: number) => {
    setHoveredColumnIndex((current) => (current === colIndex ? null : current));
  };

  // ── 命令的 API(ハンドル) ──
  // args は render の時機で渡す(利用側のコールバック = effect の時機の通知の中でハンドルを読んでも、今の値を返すように)。
  //   末尾への合わせ直し(M-05。scrollToBottom() の後に auto-height の計測で総高が伸びたとき)だけは deferBottomPin で
  //   update から外し、下の effect(DOM の束縛 = スペーサーの高さを書き終えた後)で行う。Solid の render effect は DOM の
  //   束縛と同じ回に走るので、update の中で合わせ直すとブラウザが前の高さで止め、末尾に届かなかった(段階 3-2)。
  // 追加(1.9.0 / ツリーデータ): ハンドル(setTreeRowOpen / expandAllTreeRows / collapseAllTreeRows / revealRow / getState)と
  //   エクスポートが読む木の段と操作(React 版と同じ)。
  const treeApi = createMemo(() => {
    const stage = treeStage();
    const columnKey = treeColumnKey();
    return stage && columnKey !== undefined
      ? {
          stage,
          columnKey,
          filterSignature: treeFilterSignature(),
          getClosedRowKeys: engine.rowPipeline.getClosedTreeRowKeys,
          getOpenResolver: engine.rowPipeline.getTreeOpenResolver,
          getAllOpenDisplay: engine.rowPipeline.getTreeAllOpenDisplay,
          notifyOpenChange: engine.treeRowOpenNotifier.push,
        }
      : undefined;
  });
  connectController(engine.gridApi, () => ({
    scrollContainerRef,
    dispatch,
    // 追加(1.19.0 / 複数の範囲): selectRanges が 2 つ以上を選べる表か(React 版と同じ)。
    multiRangeSelection: multiRangeActive(),
    // 追加(1.16.0 / セルの結合): エクスポートの cellSpans。
    cellSpans: engine.cellSpan,
    // 追加(1.18.0 / 画面で書けるメモ): エクスポートの notes(書いたメモの表)と openCellNote の開く口(React 版と同じ)。
    cellNotes: cellNotesActive() ? cellNoteIndex() : undefined,
    openCellNote: cellNotesActive() && cellNotesController !== null ? cellNotesController.open : undefined,
    // 追加(1.10.0 / 入力行): focusNewRow() が移る最初の編集できる列を決める。
    readOnly: editLocked(),
    rowModel: rowModel(),
    viewRowCount: viewRowCount(),
    leafRowCount: leafRowCount(),
    groupTree: groupTree(),
    rowMetrics: vertical().rowMetrics,
    paneLayout: paneLayout(),
    orderedColumns: orderedColumns(),
    columns: columns(),
    onColumnsChange: inOwnTick(props.onColumnsChange),
    includeGroupingInState: props.includeGroupingInState ?? false,
    uiState: ui(),
    getUiState: store.getState,
    focusGrid: () => gridRootRef.current?.focus({ preventScroll: true }),
    beforeDetailRowsCollapse: detailRows.returnFocusFromCards,
    startEditCell: tryStartEditCell,
    // 追加(1.15.0 / ページ送り): ほかのページのセルの編集を始められるか(ページを替える前に確かめる)と、ページ送りの接続(React 版と同じ)。
    canStartEditCell: cells.canStartEdit,
    pagination:
      pageWindow() === null
        ? null
        : {
            controller: engine.pagination,
            fullRowModel: baseRowModel(),
            hasNewRow: newRowActive() && !loadingEmpty(),
            applyServerSideCellEdits: applyServerSideCellEditsAbsolute(),
          },
    // 列のグループ(1.6.0): setColumnGroupOpen / getState の closedColumnGroups / エクスポートの段。
    columnGroupTree: columnGroupTree(),
    headerHeight: headerHeight(),
    verticalScaleFactor: vertical().verticalScaleFactor,
    leftPaneTotalWidth: paneResolution().leftPaneTotalWidth,
    rightPaneTotalWidth: paneResolution().rightPaneTotalWidth,
    centerLeadingWidth: paneResolution().centerLeadingWidth,
    windowFirstRow: vertical().windowFirstRow,
    windowLastRow: vertical().windowLastRow,
    physicalBodyHeight: vertical().physicalBodyHeight,
    measuredRowHeights: autoHeightActive() || vertical().detailActive,
    deferBottomPin: true,
    rows: rows(),
    isServerSide: isServerSide(),
    serverSideRefresh: serverSide?.refresh ?? noop,
    serverSideRetryFailed: serverSide?.retryFailedBlocks ?? noop,
    serverSideLoading: serverSide?.isLoading,
    resolvedRowKeyGetter: resolvedRowKeyGetter(),
    isRowExportable: props.isRowExportable,
    labelRowExport: labelRowExport(),
    localeTexts: localeTexts(),
    labelViewIndexes: labelViewIndexes(),
    totalRowExport: totalRowExport(),
    pinnedRowsExport: pinnedRowsExport(),
    footerHeight: footerHeight(),
    stickyTopInset: stickyTopInset(),
    activeToolPanelTab: toolPanel?.activeTab() ?? null,
    openToolPanel,
    closeToolPanel: toolPanel?.close ?? noop,
    find: {
      open: engine.find.open,
      close: engine.find.close,
      next: engine.find.next,
      prev: engine.find.prev,
      // 追加(1.12.0 / 検索と置換): openFind({ replace: true }) / replaceNext / replaceAll の委譲先(置換が使えるときだけ)。
      replace: findReplaceEnabled()
        ? {
            open: engine.findReplace.open,
            replaceCurrent: engine.findReplace.replaceCurrent,
            replaceAll: engine.findReplace.replaceAll,
          }
        : undefined,
    },
    undoRows: history.undo,
    redoRows: history.redo,
    canUndoRows: history.canUndo,
    canRedoRows: history.canRedo,
    clearUndoHistory: history.clearHistory,
    applyRowsChange: props.onRowsChange ? history.applyRows : undefined,
    // 追加(1.14.0): setCellValues の書いてよいセルの判定と、serverSide の書き込み口(React 版と同じ)。
    canEditCell: canEditCell(),
    applyServerSideCellEdits: applyServerSideCellEdits(),
    // 追加(1.8.0): 変更の追跡(getChanges / markChangesSaved / revertChanges の委譲先)。
    changeTracker,
    changeTrackingActive: changeTrackingActive(),
    // 追加(1.13.0 / 差分の表示): goToNextChange / goToPrevChange(削除の行に動いたら行に目印)。
    diffActive: diffActive(),
    setChangeNavRow,
    announceChangeNav,
    // 追加(1.9.0 / ツリーデータ): 木の開閉のハンドル・getState の closedTreeRows・エクスポートの深さ・検索の移動。
    treeData: treeApi(),
    detailRowEnabled: detailRowEnabled(),
    detailIsExpandable: props.detailRow?.isExpandable,
    detailIndexCacheRef: engine.detailIndexCache,
    moveRowByKey,
    commitRowSelection: rowSelectionCommands.commitRowSelection,
    pendingRowSelection: rowSelectionCommands.pendingRowSelection,
    markApiScroll: () => {
      viewportSync.cancelFollow();
      return engine.scrollSync.markApiScroll();
    },
  }), 'render', 'gridApi');
  createEffect(
    () => vertical().physicalBodyHeight,
    () => {
      engine.gridApi.settleBottomPin();
    },
    { name: 'gridApiBottomPin' },
  );
  // 追加(1.9.0 の点検 T5-04): revealRow / 検索の移動で親を開いた後のスクロールとセルの選択(開いた後の行モデルで)。末尾の合わせ直しの
  //   effect の中で選ぶと、選択の書き込みでその effect が走り直し、開発ビルドで EFFECT_WRITES_OWN_SOURCE が出ていた。
  createEffect(
    () => rowModel(),
    outsideGraphApply(() => {
      engine.gridApi.flushPendingReveal();
    }),
    { name: 'gridApiReveal' },
  );
  // 変更(0.1.0 の前の実アプリ点検 S5-01): ハンドルは部品を作った時点で ref へ渡します(DOM の ref と同じく、利用者の最初の
  //   createEffect / onSettled より前に入る。これまでは onSettled で渡していたので、そこでは undefined だった)。ハンドルの
  //   メソッドは、描き終わっていればグリッドの最初の処理(primitives/mountGate.ts)を先に済ませてから呼びます(React 版で
  //   利用者の useEffect から呼んだときと同じ状態にする)。部品の本体の中(ref の関数の中など)で呼んだときは、まだ描いて
  //   いないので先に済ませず、そのまま呼びます(コントローラの update の前なので、多くのメソッドは何もしない)。
  //   変更(段階 4 の測り直し S3-22): ref は untrack で読みます(props を作り直すオブジェクトの spread で渡すと、props が merge に
  //   なり、部品の本体で読むと開発時に Solid が STRICT_READ_UNTRACKED を出していた。ref は最初の 1 回だけ渡すもの)。
  //   変更(段階 4 の測り直し S4-23): 描く前(<Loading> の中で行を待っている間など。根の要素がまだ文書の中に無い)に状態を変える
  //   メソッドが呼ばれたら、何もしないことを開発時に 1 回知らせます(devWarnings の warnHandleCallBeforeMount)。
  const handleCallBeforeMountWarned = { current: false };
  applyHandleRef(untrack(() => props.ref), exposeHandle(engine.gridApi.handle, (method) => {
    if (mountGate.done) {
      return;
    }
    if (gridRootRef.current?.isConnected === true) {
      flushMountGate(mountGate);
    } else {
      warnHandleCallBeforeMount(handleCallBeforeMountWarned, method);
    }
  }));

  // ── 状態の通知(onStateChange / onFiltersChange / onSortChange) ──
  // 追加(1.9.0 / ツリーデータ): 閉じている親の行のキー(絞り込みの間の開閉は入れない。内容が同じなら通知しない)。
  const treeClosedRowKeys = createMemo(() =>
    treeStage() ? engine.rowPipeline.getClosedTreeRowKeys(treeOpenState()) : null,
  );
  connectController(
    engine.stateChangeNotifier,
    () => ({
      columnWidths: ui().columnWidths,
      filters: ui().filters,
      sort: ui().sort,
      dragState: ui().dragState,
      columns: columns(),
      collapsedGroupKeys: ui().collapsedGroupKeys,
      includeGroupingInState: props.includeGroupingInState ?? false,
      // 閉じている列のグループ(開閉できるグループがあるときだけ状態に入る)。
      closedColumnGroupKeys: ui().closedColumnGroupKeys,
      columnGroupTree: columnGroupTree(),
      // 追加(1.9.0 / ツリーデータ): 閉じている親の行のキー(ツリーデータのときだけ状態に入る)。ツリーデータでない表では
      //   段の memo を読みません(読むとこの effect がほかの通知の effect の後ろに回り、onColumnGroupOpenChange との順番が
      //   React 版と変わっていた)。
      closedTreeRows: treeDataActive() ? treeClosedRowKeys() : null,
      // 追加(1.15.0 のレビュー): ページと 1 ページの行の数(ページ送りのときだけ状態に入る。getState と同じ今のページ)。ページ送りの
      //   無い表ではページの memo を読みません(木の段と同じく、読むとこの effect の順番が React 版と変わる)。
      ...(paginationOptions() === null
        ? null
        : {
            // 変更(1.15.0 の実アプリの点検): 行が 0 の間(読み込み前)は store に残しているページ(initialState のページ)。
            page: resolveStatePage(pageWindow()),
            pageSize: pageWindow()?.pageSize,
            pageProvisional: pageWindow()?.provisional === true,
          }),
      onStateChange: inOwnTick(props.onStateChange),
      onFiltersChange: inOwnTick(props.onFiltersChange),
      onSortChange: inOwnTick(props.onSortChange),
    }),
    'effect',
    'stateChangeNotifier',
  );
  // 列のグループの開閉の通知(onColumnGroupOpenChange。最初の描画では呼ばない)。
  connectController(
    engine.columnGroupOpenNotifier,
    () => ({
      closedColumnGroupKeys: ui().closedColumnGroupKeys,
      columnGroupTree: columnGroupTree(),
      onColumnGroupOpenChange: inOwnTick(props.onColumnGroupOpenChange),
    }),
    'effect',
    'columnGroupOpenNotifier',
  );
  // 追加(1.9.0 / ツリーデータ): 木の行の開閉の通知(開閉の印・キー・setTreeRowOpen・revealRow・検索の移動で開閉した行ごと)。
  //   通知は開閉したときに溜めて update で呼ぶ形(React 版は描くたびに update)なので、開閉の状態を読んで、変わったら
  //   update を呼び直します。
  connectController(
    engine.treeRowOpenNotifier,
    () => {
      treeOpenState();
      return { onTreeRowOpenChange: inOwnTick(props.onTreeRowOpenChange) };
    },
    'effect',
    'treeRowOpenNotifier',
  );

  // React 版の onPointerMoveCapture / onPointerDownCapture / onKeyDownCapture。Solid 2.0 は oncapture: を無くしたので、
  //   capture のリスナーは自分で付けます(ref の中では onCleanup を使えないので、描き終わった後に付けて、外すのは
  //   onSettled の戻り値で)。
  onGridMounted(() => {
    const element = gridRootRef.current;
    if (!element) {
      return;
    }
    const onMove = (event: PointerEvent) => {
      pointerClientRef.current = { x: event.clientX, y: event.clientY };
      pointer.updateSelectionFromPointer(event.clientX, event.clientY);
    };
    // ポインタで操作を始めたら目印(キーボードで動かしたときだけフォーカスの枠を出す)。
    const onDown = () => element.setAttribute('data-ssg-pointer', '');
    const onKey = () => element.removeAttribute('data-ssg-pointer');
    element.addEventListener('pointermove', onMove, { capture: true });
    element.addEventListener('pointerdown', onDown, { capture: true });
    element.addEventListener('keydown', onKey, { capture: true });
    return () => {
      element.removeEventListener('pointermove', onMove, { capture: true });
      element.removeEventListener('pointerdown', onDown, { capture: true });
      element.removeEventListener('keydown', onKey, { capture: true });
    };
  });

  // ── 上下のバー(core logic/gridBarSummary の文字列。React 版の useGridBarContext と同じ) ──
  const columnNamer = createMemo(() =>
    createDataColumnNamer(orderedColumns(), {
      detail: localeTexts().detailColumnName,
      rowDrag: localeTexts().rowDragColumnName,
    }),
  );
  // 番地と行数はラベル行を飛ばして数えます(行見出しの番号とそろえる)。
  const rowNumberer = createMemo(() => createDataRowNumberer(labelViewIndexes()));
  // 追加(1.15.0 / ページ送り): バーの番地と slotContext の activeCell / selection は通し番号(ページの中の番号に pageStart を足す。
  //   React 版と同じ)。
  const barSelection = createMemo(() => {
    const offset = pageStart();
    const activeCell = ui().activeCell;
    const selection = ui().selection;
    return offset === 0 ? { activeCell, selection } : shiftSelectionRows({ activeCell, selection }, offset);
  });
  // 追加(1.19.0 / 複数の範囲): 足した範囲(通し番号)と、すべての範囲(足した順。最後が selection。React 版の useGridBarContext と同じ)。
  const barExtraSelections = createMemo(() => {
    const extras = extraSelections();
    const offset = pageStart();
    return extras === undefined || offset === 0
      ? extras
      : extras.map(
          (range) =>
            shiftSelectionRows({ activeCell: null, selection: range }, offset).selection as NonNullable<GridSelection>,
        );
  });
  const selectionRanges = createMemo((): readonly NonNullable<GridSelection>[] => {
    const extras = barExtraSelections();
    const selection = barSelection().selection;
    return extras === undefined
      ? selection === null
        ? []
        : [selection]
      : selection === null
        ? extras
        : [...extras, selection];
  });
  // 範囲が 2 つ以上のときの下部バーの範囲の文字(3 つ + 「ほか N」)と数(すべての範囲の和)。
  const rangesSummary = createMemo(() => {
    const ranges = selectionRanges();
    const summarize = multiRangeActive() ? multiRangeParts?.summarizeSelectionRangesForBar : undefined;
    return summarize !== undefined && ranges.length > 1
      ? summarize(
          ranges,
          orderedColumns(),
          // 通し番号の範囲を数えるので、区切る前の行の数で端を切ります(ページの中の数だと 2 ページ目以降の範囲を切ってしまう)。
          pageStart() + viewRowCount(),
          columnNamer(),
          rowNumberer(),
          // 機能の文言(selectionMore)は機能があるときだけ localeTexts に入る(summarize も機能から来る)。
          localeTexts() as FeatureLocaleText<typeof DEFAULT_MULTI_RANGE_SELECTION_LOCALE_TEXT>,
          // 列の範囲はそのページの行だけを数えます(集計・コピーと同じ)。
          pageStart(),
        )
      : null;
  });
  const slotContextBase = createMemo(() => ({
    rows: rows(),
    columns: props.columns as GridColumn<T>[],
    visibleColumns: visibleColumns() as unknown as GridColumn<T>[],
    globalFilterText: globalFilterText(),
    columnFilterValues: columnFilters(),
    sortState: ui().sort,
    activeCell: barSelection().activeCell,
    selection: barSelection().selection,
  }));
  // フィルターの機能が無い構成ではフィルターが行に効かないので、状態にあっても「絞り込み: …」に数えない(React 版の
  //   filtersApplied)。
  const derivedSummary = createMemo((): SpreadsheetGridDerivedSummary => {
    // 並べ替えの文は同じ名前の列を見分ける名前で(1.6.0 の実アプリの点検 G2-03。slotContext.columns は列定義のまま。React 版と同じ)。
    const titles = columnTitles();
    const base = titles
      ? {
          ...slotContextBase(),
          columns: slotContextBase().columns.map((column) => {
            const title = titles.get(column.key);
            return title === undefined ? column : { ...column, title };
          }),
        }
      : slotContextBase();
    const summary = buildGridDerivedSummary(
      filteringAvailable ? base : { ...base, globalFilterText: '', columnFilterValues: NO_COLUMN_FILTERS },
      // 件数はグループ行 / ラベル行を除くデータ行の数(slotContext.filteredRows と同じ)。分母(総データ行数)はラベル行を除く
      //   (ラベル行が無ければ rows の数)。サーバーサイドは rows が空なので、サーバーが返した今の条件での件数(React 版と同じ)。
      leafRowCount(),
      // 変更(1.15.0 / ページ送り): サーバーサイドの分母は区切る前の行の数(React 版と同じ)。
      isServerSide() ? baseRowCount() : labelLayout()?.dataRowCount,
      columnNamer(),
      rowNumberer(),
      localeTexts(),
      rangesSummary(),
    );
    // サーバーで描くときとハイドレーションの間は行を空にしているので、件数(「行 0 / 0」)は出さない(上の hydrated)。
    return hydrated() ? summary : { ...summary, rowSummaryText: '' };
  });
  const setGlobalFilterText = (value: string) => dispatch(gridActions.setGlobalFilter(value));
  // 選択範囲の集計(機能 features/selectionAggregates。無い構成では常に null)。出す先が無いときは計算しない(大きな選択の
  //   走査を省く)。出す先 = 下部バー(既定 / renderBottomBar)か、自前の上部バー(renderTopBar)。既定の上部バーは集計を
  //   出さないので数えない(React 版と同じ)。
  const selectionAggregatesFeature = features.selectionAggregates;
  const selectionAggregates = selectionAggregatesFeature
    ? selectionAggregatesFeature.createSelectionAggregates<T>(() => ({
        enabled:
          (props.showSelectionAggregates ?? true) &&
          ((props.showBottomBar ?? true) || ((props.showTopBar ?? true) && props.renderTopBar !== undefined)),
        selection: ui().selection,
        viewRowCount: viewRowCount(),
        orderedColumns: orderedColumns(),
        rowModel: rowModel(),
        // 追加(1.19.0 / 複数の範囲): すべての範囲の和を数えます(React 版と同じ)。
        extraSelections: extraSelections(),
        multiRange: multiRangeParts,
      }))
    : () => null;
  const liveDerivedSummary = createLiveObject(DERIVED_SUMMARY_KEYS, derivedSummary);
  // 追加(1.15.0 / ページ送り): 下部バー(既定のページ送りの部品と renderBottomBar の ctx.pagination)へ渡す今のページと操作(React 版と同じ)。
  const paginationContext = createMemo((): GridPaginationContext | null => {
    const window = pageWindow();
    const options = paginationOptions();
    return window === null || options === null
      ? null
      : {
          page: window.page,
          pageCount: window.pageCount,
          pageSize: window.pageSize,
          rowCount: window.rowCount,
          firstRow: window.firstRow,
          pageSizeOptions: options.pageSizeOptions,
          // ハンドルと同じ(編集中ならエディタを確定してから替える)。
          setPage: engine.gridApi.handle.setPage,
          setPageSize: engine.gridApi.handle.setPageSize,
        };
  });
  const slotContext = createMemo((): SpreadsheetGridSlotContext<T> => {
    const filteredRows = getFilteredRows();
    return {
      ...slotContextBase(),
      get filteredRows() {
        return filteredRows();
      },
      setGlobalFilterText,
      derivedSummary: liveDerivedSummary,
      globalFilterStatus: globalFilterStatus(),
      globalFilterProgress: globalFilterProgress(),
      selectionAggregates: selectionAggregates(),
      // 追加(1.8.0): 変更の追跡の件数(効いていなければ null)。
      unsavedChanges: unsavedChanges(),
      // 追加(1.15.0): ページ送り(効いていなければ null)と読み込み中。
      pagination: paginationContext(),
      loading: loading(),
      // 追加(1.19.0 / 複数の範囲): すべての範囲(足した順。最後が selection)。
      selectionRanges: selectionRanges(),
    };
  });
  // 利用側のバー(renderTopBar / renderBottomBar)へ渡す文脈。値は読んだときに引く形にして、状態が変わるたびにはバーの関数を
  //   呼び直さない(呼び直すとバーの要素が作り直され、バーの入力欄のフォーカスと打ちかけの文字が消える。React は要素を
  //   使い回す)。JSX の中で読んだ値はその場で追従し、関数の本体で読んだ値(引数の分割代入も)はそれが変わったときに関数を
  //   呼び直す(renderCell と同じ。1 回だけ追跡せずに呼ぶと、React 版の書き方の分割代入の値が古いままだった = R1-1)。
  //   値はキーごとに memo で受けるので、変わらない値(setGlobalFilterText など)を本体で読んでも呼び直さない。
  const liveSlotContext = createLiveObject(SLOT_CONTEXT_KEYS, slotContext);
  //   関数は memo で受ける(親が props を広げ直しても、同じ関数ならバーを作り直さない)。
  const renderTopBarFn = createMemo(() => props.renderTopBar);
  const renderBottomBarFn = createMemo(() => props.renderBottomBar);
  const customTopBar = createMemo(() => {
    const render = renderTopBarFn();
    return render ? render(liveSlotContext) : undefined;
  });
  const customBottomBar = createMemo(() => {
    const render = renderBottomBarFn();
    return render ? render(liveSlotContext) : undefined;
  });
  const showTopBarSummary = () => props.showTopBarSummary ?? true;
  // 既定の上部バーの検索欄は showTopBarFilter かつグローバルフィルターが有効なとき(無効な機能の入力欄は出さない)。要約も
  //   検索欄も出さないときはバーごと描かない(空のバーを出さない。React 版と同じ)。
  const showTopBarFilter = () => (props.showTopBarFilter ?? true) && globalFilterEnabled();
  // 上下のバー(React 版と同じ選び方: 出さない → 利用側のバー → 既定のバー)。条件は Show で分け、条件が変わったときだけ
  //   作り直す(props が広げ直されても既定のバーを作り直さない)。
  const topBar = () => (
    <Show when={props.showTopBar ?? true}>
      <Show
        when={renderTopBarFn() !== undefined}
        fallback={
          <Show when={showTopBarSummary() || showTopBarFilter()}>
            <DefaultGridTopBar
              slot={slots().toolbar}
              derivedSummary={derivedSummary()}
              globalFilterText={globalFilterText()}
              setGlobalFilterText={setGlobalFilterText}
              showSummary={showTopBarSummary()}
              showFilter={showTopBarFilter()}
              showCounts={props.showTopBarCounts ?? true}
              globalFilterPlaceholder={props.globalFilterPlaceholder}
              globalFilterIcon={props.globalFilterIcon}
              // 絞り込みのチップでツールパネルのフィルターのタブを開け閉めする(フィルターかツールパネルが無ければ押せない span)。
              onFilterSummaryClick={columnFilterEnabled() && toolPanel ? toggleFilterManager : undefined}
              filterPanelOpen={toolPanel?.activeTab() === 'filter'}
              loadingText={loading() ? localeTexts().loadingRows : null}
            />
          </Show>
        }
      >
        {customTopBar()}
      </Show>
    </Show>
  );
  // 追加(1.13.0 / 差分の表示 showRemoved): 削除の行の描画設定(行番号の読み上げの名前。React 版と同じ)。
  const removedRowLayer = createMemo((): GridBodyRemovedRowLayer | undefined =>
    diffShowRemoved() && removedViewIndexes()
      ? { description: (localeTexts() as unknown as DiffViewTexts).diffRemovedRow }
      : undefined,
  );
  // 追加(1.13.0 / 差分の表示): 下部バーの差分の件数(追加・削除・変更)と変更を回る ▲ ▼(ユーザー判断 D。React 版と同じ)。
  //   部品は 1 回だけ作り、件数とボタンの状態は props の式が追う(作り直すと押したボタンのフォーカスが外れる)。
  const diffTexts = () => localeTexts() as unknown as DiffViewTexts;
  const diffCanNavigate = () => {
    const snapshot = changeSnapshot();
    return snapshot.cellCount > 0 || snapshot.addedCount > 0 || (diffShowRemoved() && snapshot.removedCount > 0);
  };
  // 変更(1.13.0 の実アプリでの点検 RD3-08): 丸ごと差し替えて比べ直している間も「比べています…」(React 版と同じ)。
  const diffComparing = () => {
    const info = diffInfo();
    return info?.result == null || info.running;
  };
  const diffBarChip = (): JSX.Element => {
    const parts = diffViewParts;
    if (!parts) {
      return null;
    }
    const DiffBarChip = parts.DiffBarChip;
    return (
      <Show when={diffActive()}>
        <DiffBarChip
          parts={parts.formatDiffSummaryParts(changeSnapshot(), !diffComparing(), diffTexts())}
          comparingText={diffTexts().diffComparing}
          separator={diffTexts().unsavedSeparator}
          prevLabel={diffTexts().diffPrevChange}
          nextLabel={diffTexts().diffNextChange}
          canNavigate={diffCanNavigate()}
          onPrev={engine.gridApi.handle.goToPrevChange}
          onNext={engine.gridApi.handle.goToNextChange}
        />
      </Show>
    );
  };
  // 追加(1.15.0 / ページ送り): 既定の下部バーの右のページ送り(renderBottomBar で差し替えた表では描かず ctx.pagination を渡す)と、
  //   下部バーを出さない表の下の帯(ページを替える手段が無くなるため。React 版と同じ)。部品は 1 回だけ作り、ページは props の式が
  //   追う(作り直すと押したボタンのフォーカスが外れる)。
  const Pager = paginationParts?.Pager;
  const barPager = (): JSX.Element =>
    Pager ? (
      <Show when={paginationContext()}>
        {(info) => (
          <Pager info={info()} variant="bar" withCounts={props.showBottomBarCounts ?? true} loading={loading()} />
        )}
      </Show>
    ) : null;
  const pagerBand = (): JSX.Element =>
    Pager ? (
      <Show when={paginationContext()}>
        {(info) => (
          <div class="ssg-pager-band">
            <Pager info={info()} variant="band" loading={loading()} />
          </div>
        )}
      </Show>
    ) : null;
  const bottomBar = () => (
    <Show when={props.showBottomBar ?? true} fallback={pagerBand()}>
      <Show
        when={renderBottomBarFn() !== undefined}
        fallback={
          <DefaultGridBottomBar
            slot={slots().statusBar}
            derivedSummary={derivedSummary()}
            showCounts={props.showBottomBarCounts ?? true}
            selectionAggregates={selectionAggregates()}
            SelectionAggregates={selectionAggregatesFeature?.SelectionAggregates}
            unsavedText={
              changeTrackingParts && !diffActive()
                ? changeTrackingParts.formatUnsavedSummary(unsavedChanges(), localeTexts() as unknown as ChangeTrackingTexts)
                : null
            }
            diffChip={diffBarChip()}
            loadingText={loading() ? localeTexts().loadingRows : null}
            pager={barPager()}
            paged={paginationContext() !== null}
          />
        }
      >
        {customBottomBar()}
      </Show>
    </Show>
  );

  // ── 描画の材料 ──
  // 編集のセッション(エディタを作り直す単位。React 版の CellEditorLayer と同じ決め方): 編集が始まったとき、または
  //   位置と行 / 列のキーが両方変わったとき(閉じずに別のセルの編集が始まった)に新しくする。編集中に rows が変わって行の
  //   位置だけが動いたとき(上に行が足された / 並びが変わった)は同じセッションのまま(打ちかけの文字を残す)。
  const editorSession = createMemo((previous?: EditorSession | null): EditorSession | null => {
    const cell = ui().editingCell;
    if (cell === null) {
      return null;
    }
    // 行が無い(編集中の行が rows から消えた直後。core の editController が編集を終えるまでの間)ときはキーを読まず
    //   (rowKeyGetter に undefined を渡すと利用側の関数が例外を投げ、Solid の反応が止まる)、今のセッションのまま待つ
    //   (React 版の CellEditorLayer も、行の無い間は editorSession が null で前の位置とキーを保つ。監査 RD-3)。
    const model = rowModel();
    // 変更(1.10.0 / 入力行): 入力行は下書きの行(無ければ createRow で作った行)で決める。
    newRowDraft();
    if (peekEditRow(model, cell.row) === undefined) {
      return previous ?? { id: 1, identity: null };
    }
    const identity: EditorIdentity = {
      row: cell.row,
      col: cell.col,
      rowKey: model.getRowKey(cell.row),
      columnKey: orderedColumns()[cell.col]?.key,
    };
    if (!previous) {
      return { id: 1, identity };
    }
    if (previous.identity === null) {
      return { id: previous.id, identity };
    }
    const moved = identity.row !== previous.identity.row || identity.col !== previous.identity.col;
    if (!moved) {
      // 同じ位置でキーだけ変わった(rows の差し替えの直後で、位置の付け替えの前)は前のキーのまま待つ。
      return previous;
    }
    const rekeyed =
      !Object.is(identity.rowKey, previous.identity.rowKey) || identity.columnKey !== previous.identity.columnKey;
    return { id: rekeyed ? previous.id + 1 : previous.id, identity };
  });
  const editorSessionId = createMemo(() => editorSession()?.id ?? null);
  // 編集中のセルの情報(行 / 位置 / 値)。エディタが select の行で決まる候補・開いたときのハイライト・custom の ctx に使う
  //   (編集中だけ非 null。React 版の GridShell の editorSession と同じ)。
  // 編集中の列(エディタの種類と揃えは行に依らず列から引く。React 版の editingColumn と同じ)。
  const editingColumn = createMemo(() => {
    const cell = ui().editingCell;
    return cell === null ? undefined : (orderedColumns()[cell.col] as unknown as GridColumn<T> | undefined);
  });
  const editingSessionInfo = createMemo((): CellEditorSession<T> | null => {
    const cell = ui().editingCell;
    if (cell === null) {
      return null;
    }
    const column = orderedColumns()[cell.col];
    const model = rowModel();
    // 変更(1.10.0 / 入力行): 入力行は下書きの行(無ければ createRow で作った行)。sourceRowIndex は -1(React 版と同じ)。
    newRowDraft();
    const row = peekEditRow(model, cell.row);
    if (!column || !row) {
      return null;
    }
    const { sourceRowIndex, rowKey } = resolveCanEditCellContext(model, cell.row);
    return {
      row,
      // 変更(1.15.0 / ページ送り): custom エディタの ctx.rowIndex は通し番号。
      rowIndex: cell.row + (model.pageStart ?? 0),
      sourceRowIndex,
      rowKey,
      colIndex: cell.col,
      column: column as unknown as GridColumn<T>,
      value: getCellValue(row, column),
    };
  });
  // 追加(1.11.0 / 行ごとのエディタ): 編集しているセルのエディタ(editorForRow のある列はその行で決める)。編集中の位置が一瞬行の無い所を
  //   指す間(session が null)は、同じ編集の最後のエディタのまま(エディタの種類を変えない = 打ちかけを残す)。
  const editingEditor = createMemo((previous: GridColumnEditor<T> | undefined): GridColumnEditor<T> | undefined => {
    const column = editingColumn();
    if (column === undefined) {
      return undefined;
    }
    if (!hasRowEditor(column)) {
      return resolveStaticColumnEditor(column);
    }
    const session = editingSessionInfo();
    return session ? resolveColumnEditor(column, session.row) : previous;
  });
  // ポップアップ(select の候補の一覧)へ付ける修飾子(テーマ + モーション。React 版の portalClassName)。
  const portalClassName = () =>
    [themeClassName(), resolvedMotion() === 'off' ? MOTION_OFF_CLASS_NAME : undefined].filter(Boolean).join(' ') || undefined;
  // renderCell の ctx.setValue: 呼ばれた時点で、描いた行のキーから今の位置を引き直して書く(React 版は描き直しのたびに
  //   描いた時点の rows / rowModel を渡す。Solid 版は中身を作り直さないので、今の値と行のキーで同じ行へ書く)。
  //   行が消えていれば書かない。
  const writeRenderedCellValue = (rowKey: GridRowKey, column: UnboundGridColumn<T>, nextValue: unknown) => {
    const viewIndex = engine.gridApi.handle.getViewRowIndex(rowKey);
    if (viewIndex < 0) {
      return;
    }
    const model = untrack(rowModel);
    const row = model.getRow(viewIndex);
    if (row === undefined) {
      return;
    }
    writeCellValueTo(
      { rows: untrack(rows), rowModel: model, handleRowsChange: untrack(spanRowsChange), applyServerSideCellEdits: untrack(applyServerSideCellEdits) },
      viewIndex,
      row,
      column,
      nextValue,
    );
  };
  // セルの中身。行と列が変わったときだけ作り直す(行の位置とアクティブ / 選択などの状態は cell から読んだときに引く)。
  //   行の並び(rowModel)や rows そのものは読まない(1 セルの編集で表のすべての renderCell を作り直さないように)。
  //   renderCell の本体で位置や状態を読めば、それが変わったときにその列のセルだけ作り直す(React で毎回呼ぶのと同じ結果)。
  // 行ドラッグのハンドル列のセル。isRowDraggable が false の行には出さない(React 版の renderHandleCell と同じ)。押した時点の
  //   行の位置でドラッグを始めます。
  const RowDragHandle = rowDragFeature?.RowDragHandle;
  const rowDragTexts = () =>
    localeTexts() as unknown as { dragRow: string; dragRowDisabled: string; dragRowDisabledRemoved: string };
  const renderRowDragHandleCell = (row: T, cell: GridCellContentContext): JSX.Element => {
    if (!RowDragHandle || !rowDrag) {
      return null;
    }
    const draggable = createMemo(() => {
      const isRowDraggable = props.isRowDraggable;
      return !isRowDraggable || isRowDraggable(row, { rowKey: cell.rowKey, sourceRowIndex: cell.sourceRowIndex });
    });
    return (
      <Show when={draggable()}>
        <RowDragHandle
          operable={rowDragOperable()}
          tooltip={
            rowDragOperable()
              ? rowDragTexts().dragRow
              : orderResolution().rowDragBlockedByRemovedRows
                ? rowDragTexts().dragRowDisabledRemoved
                : rowDragTexts().dragRowDisabled
          }
          onPointerDown={(event) => rowDrag.onRowDragHandlePointerDown(untrack(() => cell.rowIndex), event)}
        />
      </Show>
    );
  };
  // 既定のセルの文字(valueFormatter があれば通す)。
  const cellTextOf = (row: T, column: GridColumn<T>): string => {
    // 変更(1.11.0): 無いときの datetime は 'YYYY-MM-DD HH:mm'(core logic/cellText)。
    return formatCellText(
      column,
      getCellValue(row, column as unknown as UnboundGridColumn<T>),
      row,
      localeTexts().multiSelectSeparator,
    );
  };
  // セル内検索のヒットを <mark> にします(既定のセルだけ。カレントは --current)。カレントの番号は読んだときに引くので、
  //   変わったときは印の class だけが変わります。
  const splitFind = findFeature?.splitTextByFindRanges;
  const highlightFind = (
    content: string,
    ranges: readonly FindRange[] | undefined,
    findCurrentIndex: () => number | null,
  ): JSX.Element => {
    if (!splitFind || !ranges || ranges.length === 0) {
      return content;
    }
    return splitFind(content, ranges).map((segment) => {
      const range = segment.range;
      return range ? (
        <mark class={['ssg-find-mark', { 'ssg-find-mark--current': range.matchIndex === findCurrentIndex() }]}>
          {segment.text}
        </mark>
      ) : (
        segment.text
      );
    });
  };
  // 追加(Solid 版の速さ): 中身が既定の文字だけになる列か(下の renderCellContent の既定の分かれ道と同じ条件。行ドラッグの
  //   ハンドル列・checkbox 列・renderCell・状態チップ・showValue: false のデータバーでない)。GridBodyLayer は飾りの無い
  //   そういう列のセルを、中身の span と文字の式だけで作ります(cellText)。
  // 変更(1.11.0 / 行ごとのエディタ): editorForRow のある列は行ごとにチェックボックスになりうるので外します。
  const isTextCellColumn = (column: GridColumn<T>): boolean =>
    column.key !== ROW_DRAG_HANDLE_COLUMN_KEY &&
    !column.renderCell &&
    !mayHaveEditorType(column, 'checkbox') &&
    // 追加(1.11.0 / 複数選択): 複数選択になりうる列はチップを描くので外します(機能があり valueFormatter の無い列)。
    !(multiSelectParts && column.valueFormatter === undefined && mayBeMultiSelectColumn(column)) &&
    !(
      conditionalFormatFeature &&
      (column.conditionalFormat?.chips !== undefined || column.conditionalFormat?.dataBar?.showValue === false)
    );
  const cellText = (
    row: T,
    column: GridColumn<T>,
    ranges: readonly FindRange[] | undefined,
    findCurrentIndex: () => number | null,
  ): JSX.Element => highlightFind(cellTextOf(row, column), ranges, findCurrentIndex);
  // 変更(1.9.0 / ツリーデータ): 子を持つ行の集計のある列は、renderCell の ctx.value を集計値にします(treeAggregate)。木の列の
  //   字下げと開閉の印、集計のセルの中身は下の renderCellContent が足します。
  const renderDefaultCellContent = (
    currentRow: () => T,
    column: GridColumn<T>,
    cell: GridCellContentContext,
    treeAggregate?: TreeCellAggregate,
    // 追加(1.11.0 / 行ごとのエディタ): editorForRow のある列で、チェックボックスでない行の中身を作るとき(下の分かれ道から)。
    notCheckbox = false,
  ): JSX.Element => {
    // 行ドラッグのハンドル列(合成列)の中身(機能 rowDrag)。
    if (column.key === ROW_DRAG_HANDLE_COLUMN_KEY) {
      return renderRowDragHandleCell(currentRow(), cell);
    }
    const unbound = column as unknown as UnboundGridColumn<T>;
    // checkbox 列の既定のセルは、行が変わっても作り直さず印だけを追従させます(値は描いた後に読む)。押すたびに作り直すと
    //   ダブルクリックの 2 回目の的が外れた要素になり、onCellDoubleClick が届かなかった(React 版は同じ要素を使い回す)。
    const renderCheckbox = (editor: () => Parameters<typeof isCheckboxChecked>[1]) => (
      <CheckboxCell
        slot={slots().checkbox}
        label={column.title || column.key}
        checked={isCheckboxChecked(getCellValue(currentRow(), unbound), editor())}
        readOnly={cell.readOnly}
        onToggle={() => cells.toggleCheckbox({ row: cell.rowIndex, col: cell.colIndex })}
      />
    );
    if (!column.renderCell && !notCheckbox && hasRowEditor(column)) {
      // 変更(1.11.0 / 行ごとのエディタ): editorForRow のある列は、行ごとにチェックボックスかを決めます(使い回した行が替わったら
      //   切り替える)。チェックボックスでない行の中身は下の分かれ道で作ります。
      const checkboxEditor = createMemo(() => {
        const editor = resolveColumnEditor(unbound, currentRow());
        return editor?.type === 'checkbox' ? editor : undefined;
      });
      const otherwise = renderDefaultCellContent(currentRow, column, cell, treeAggregate, true);
      return (
        <Show when={checkboxEditor() !== undefined} fallback={otherwise}>
          {renderCheckbox(() => checkboxEditor() ?? {})}
        </Show>
      );
    }
    const staticEditor = resolveStaticColumnEditor(column);
    if (!column.renderCell && staticEditor?.type === 'checkbox') {
      return renderCheckbox(() => staticEditor);
    }
    if (column.renderCell) {
      // 変更(段 3-3 / R5-3): ctx.row / ctx.value は読んだときに引きます(位置や状態と同じ)。これまでは行が変わるたびに
      //   renderCell を呼び直して中身を作り直したので、セルの中の入力欄で打つたびに ctx.setValue すると 1 文字目でフォーカスが
      //   外れていました(React 版は同じ要素を使い回す)。JSX の中で読めばその式だけが追従し、関数の本体で読めば(引数の
      //   分割代入も)今までどおりそれが変わったときに呼び直します。
      const cellValue = createMemo(() => getCellValue(currentRow(), unbound));
      // ctx.detail(任意のセルからの展開行の開閉の口)。detailRow の指定がある間だけ渡し、値は読んだときに引きます。
      //   開閉は押した時点の行の位置で(React 版は描いた時点の位置。描き直すたびに新しくなるので同じ)。
      //   expanded / expandable はこのセルの行の値だけの memo(開いている行の集合ぜんたいを読むと、どれか 1 行の開閉で
      //   本体でこれを読むその列のすべてのセルを作り直すため)。
      const expanded = createMemo(() => ui().expandedDetailRowKeys.has(cell.rowKey));
      const expandable = createMemo(() =>
        isDetailRowExpandable(detailDrawable(), props.detailRow?.isExpandable, currentRow(), cell.rowKey, cell.sourceRowIndex),
      );
      const detail: CellDetailContext = {
        get expanded() {
          return expanded();
        },
        get expandable() {
          return expandable();
        },
        toggle: () => detailRows.toggleAt(cell.rowKey, untrack(() => cell.rowIndex)),
        setExpanded: (expanded: boolean) => detailRows.setExpandedAt(cell.rowKey, untrack(() => cell.rowIndex), expanded),
      };
      // 展開トグル列(合成列)。開閉できる行だけ ▸ / ▾ を出し、読み上げの名前は「行 7 の詳細を開く」(行見出しと同じ番号)。
      if (column.key === DETAIL_TOGGLE_COLUMN_KEY) {
        // 変更(1.15.0 / ページ送り): 行の番号は通し番号。
        const rowNumber = () => {
          const indexes = labelViewIndexes();
          const publicRowIndex = cell.rowIndex + pageStart();
          return indexes ? resolveDataRowNumber(indexes, publicRowIndex) : publicRowIndex + 1;
        };
        return (
          <Show when={expandable()}>
            <DetailToggleButton detail={detail} rowNumber={rowNumber()} onPress={edit.endEditLeftOpen} />
          </Show>
        );
      }
      const context: CellRenderContext<T> = {
        get row() {
          return currentRow();
        },
        // 変更(1.15.0 / ページ送り): 利用側へ渡す行の番号は通し番号(cell.rowIndex はページの中の番号)。
        get rowIndex() {
          return cell.rowIndex + pageStart();
        },
        get sourceRowIndex() {
          return cell.sourceRowIndex;
        },
        rowKey: cell.rowKey,
        get colIndex() {
          return cell.colIndex;
        },
        get detail() {
          return detailRowEnabled() ? detail : undefined;
        },
        get value() {
          return treeAggregate?.has() ? treeAggregate.value() : cellValue();
        },
        column,
        get isActive() {
          return cell.isActive;
        },
        get isSelected() {
          return cell.isSelected;
        },
        get isEditing() {
          return cell.isEditing;
        },
        get readOnly() {
          return cell.readOnly;
        },
        setValue: (nextValue: unknown) => writeRenderedCellValue(cell.rowKey, unbound, nextValue),
      };
      // 追加(1.9.0 / ツリーデータ): 木の行の深さ・子の有無・開閉と、開閉の操作(onTreeRowOpenChange も呼ぶ)。ツリーデータの間だけ
      //   入れ、読んだときに引きます(React 版はツリーデータの行のときだけ ctx.tree がある)。
      if (treeColumnKey() !== undefined) {
        Object.defineProperty(context, 'tree', {
          enumerable: true,
          get: (): CellTreeContext | undefined => {
            const tree = cell.treeRow;
            return tree
              ? {
                  level: tree.level,
                  hasChildren: tree.hasChildren,
                  open: tree.open,
                  aggregate: treeAggregate?.has() ?? false,
                  setOpen: (open: boolean) => engine.gridApi.handle.setTreeRowOpen(cell.rowKey, open),
                }
              : undefined;
          },
        });
      }
      return column.renderCell(context);
    }
    const textOf = (row: T): string => cellTextOf(row, column);
    // セル内検索のヒットとカレントは cell から読んだときに引くので、変わったときは中の文字だけを描き直します(セルの箱と
    //   中身の span はそのまま)。
    const findCurrentIndex = () => cell.findCurrentIndex;
    const highlightCellFind = (content: string): JSX.Element => highlightFind(content, cell.findRanges, findCurrentIndex);
    // 条件付き書式: データバーの showValue: false は文字を出さない(帯は GridBodyLayer が描く)。機能セットに無ければ指定を無視。
    //   valueFormatter は React 版と同じく呼ぶ。
    const formatRules = conditionalFormatFeature ? unbound.conditionalFormat : undefined;
    if (formatRules?.dataBar?.showValue === false) {
      textOf(currentRow());
      return null;
    }
    // 追加(1.11.0 / 複数選択): 複数選択のセルは、選んだ値の名前のチップ(multiSelect の機能。valueFormatter の列は文字のまま。
    //   React 版と同じ)。名前とセル内検索の印は読んだときに引くので、行や値が替わったら中身だけが追従します。
    if (multiSelectParts && unbound.valueFormatter === undefined && mayBeMultiSelectColumn(unbound)) {
      const { MultiSelectChips, resolveChipLabels, splitRangesByChips } = multiSelectParts;
      const labels = createMemo(() => {
        const row = currentRow();
        return resolveChipLabels(resolveColumnEditor(unbound, row), getCellValue(row, unbound), row);
      });
      const separator = () => localeTexts().multiSelectSeparator;
      const chipRanges = createMemo(() => {
        const list = labels();
        const ranges = cell.findRanges;
        return list && ranges && ranges.length > 0 ? splitRangesByChips(list, separator().length, ranges) : undefined;
      });
      return (
        <Show when={labels()} fallback={<span class="ssg-cell-value">{highlightCellFind(textOf(currentRow()))}</span>}>
          {(list) => (
            <MultiSelectChips
              labels={list()}
              separator={separator()}
              renderLabel={(label, index) => highlightFind(label, chipRanges()?.[index], findCurrentIndex)}
            />
          )}
        </Show>
      );
    }
    // 状態チップ(値 → 色味 / 指定)。ラベルの省略時は表示の文字。チップの関数が位置や状態を読んだときは、その式だけが追従する。
    //   行が替わったら作り直す(本体で行を読む)。
    const chips = formatRules?.chips;
    if (conditionalFormatFeature && chips) {
      const { GridChip, resolveChipSpec } = conditionalFormatFeature;
      const row = currentRow();
      const value = getCellValue(row, unbound);
      const text = textOf(row);
      const chip = createMemo(() =>
        resolveChipSpec<T>(chips, {
          row,
          // 変更(1.15.0 / ページ送り): 通し番号。
          get rowIndex() {
            return cell.rowIndex + pageStart();
          },
          get sourceRowIndex() {
            return cell.sourceRowIndex;
          },
          rowKey: cell.rowKey,
          get colIndex() {
            return cell.colIndex;
          },
          value,
          column: unbound,
          get isActive() {
            return cell.isActive;
          },
          get isSelected() {
            return cell.isSelected;
          },
          get isEditing() {
            return cell.isEditing;
          },
          get readOnly() {
            return cell.readOnly;
          },
        }),
      );
      return (
        <Show when={chip()} fallback={<span class="ssg-cell-value">{highlightCellFind(text)}</span>}>
          {(spec) => <GridChip spec={spec()}>{highlightCellFind(spec().label ?? text)}</GridChip>}
        </Show>
      );
    }
    // 変更(1.5.0): 既定のセルは中の文字だけが行の値に追従します(行が替わっても span を作り直さない。行の要素を別の行に
    //   使い回したときは文字だけを書き換える)。
    return <span class="ssg-cell-value">{highlightCellFind(textOf(currentRow()))}</span>;
  };
  // 追加(1.9.0 / ツリーデータ): ツリーデータの間のセルの中身。子を持つ行の集計のある列(aggFunc)は下にある末端の行の集計を出し
  //   (renderCell の列は ctx.value が集計値)、木の列は中身の前に深さぶんの字下げと開閉の印を置きます(renderCell の列でも。
  //   セルは flex なので、既定の文字の省略記号はそのまま)。木の情報は読んだときに引くので、開閉や絞り込みでは中身を作り直さず、
  //   印と集計だけが追従します。印の読み上げの名前の {row} は木の列の文字(空なら行の番号。React 版と同じ)。
  const renderCellContent = (currentRow: () => T, column: GridColumn<T>, cell: GridCellContentContext): JSX.Element => {
    const treeKey = treeColumnKey();
    const parts = treeDataParts;
    if (treeKey === undefined || !parts || column.key === ROW_DRAG_HANDLE_COLUMN_KEY) {
      return renderDefaultCellContent(currentRow, column, cell);
    }
    let content: JSX.Element;
    if (column.aggFunc != null) {
      const has = createMemo(() => {
        const aggregates = cell.treeRow?.aggregates;
        return aggregates !== undefined && Object.prototype.hasOwnProperty.call(aggregates, column.key);
      });
      const value = createMemo(() => cell.treeRow?.aggregates?.[column.key]);
      const aggregate: TreeCellAggregate = { has, value };
      const TreeAggregateValue = parts.TreeAggregateValue;
      content = column.renderCell ? (
        renderDefaultCellContent(currentRow, column, cell, aggregate)
      ) : (
        <Show when={has()} fallback={renderDefaultCellContent(currentRow, column, cell)}>
          <TreeAggregateValue column={column} value={value()} />
        </Show>
      );
    } else {
      content = renderDefaultCellContent(currentRow, column, cell);
    }
    if (column.key !== treeKey) {
      return content;
    }
    const TreeCellPrefix = parts.TreeCellPrefix;
    const rowLabel = () => cellTextOf(currentRow(), column);
    return (
      <>
        <Show when={cell.treeRow}>
          {(tree) => (
            <TreeCellPrefix
              level={tree().level}
              hasChildren={tree().hasChildren}
              open={tree().open}
              rowLabel={rowLabel()}
              // 変更(1.15.0 / ページ送り): 行の番号は通し番号。
              rowNumber={cell.rowIndex + pageStart() + 1}
              onToggle={(open) => engine.gridApi.handle.setTreeRowOpen(cell.rowKey, open)}
              onPress={edit.endEditLeftOpen}
            />
          )}
        </Show>
        {content}
      </>
    );
  };

  const pinnedPaneStyle = (side: 'left' | 'right', width: number, hasContent: boolean): JSX.CSSProperties => ({
    position: 'sticky',
    ...(side === 'left' ? { left: '0' } : { right: '0' }),
    width: px(width),
    'min-width': px(width),
    'flex-shrink': 0,
    'align-self': 'stretch',
    'z-index': 2,
    ...(hasContent
      ? side === 'left'
        ? { 'border-right': '1px solid var(--ssg-pane-border)', 'box-shadow': 'var(--ssg-pane-shadow-left)' }
        : { 'border-left': '1px solid var(--ssg-pane-border)', 'box-shadow': 'var(--ssg-pane-shadow-right)' }
      : {}),
  });

  // 1 つのペインの中身(見出し + 本体の層)。左 / 中央 / 右で同じ。
  // ── 列のグループの段(1.6.0 / 列見出しの多段化)──
  //   ペインごとの段の見出し(中央は描いている列に重なるものだけ描く = 横の仮想化)。列見出しの行へは、段の高さ(sticky の top)・
  //   行番号・列を上へ伸ばす段の数を渡します(段が無ければ何も渡さない = 今までどおり。React 版と同じ)。
  const ColumnGroupHeader = columnGroupsFeature?.ColumnGroupHeader;
  const HeaderFilterRow = headerFiltersFeature?.HeaderFilterRow;
  const columnGroupStickyInset = createMemo(() => ({
    left: paneResolution().leftPaneTotalWidth + paneResolution().centerLeadingWidth,
    right: paneResolution().rightPaneTotalWidth,
  }));
  const getColumnHeaderSpanRows = (columnKey: string) => {
    const tree = columnGroupTree();
    return tree && columnGroupsFeature ? columnGroupsFeature.columnHeaderSpanRows(tree, columnKey) : 0;
  };

  const renderPane = (
    pane: ColumnPane,
    width: () => number,
    leadingWidth: () => number,
    ownsRowHeader: () => boolean,
    entries: () => readonly PaneColumnEntry<T>[],
  ) => {
    const bodyHeight = () => headerHeight() + vertical().physicalBodyHeight;
    const activeRect = () => placementRectInPane(activeCellPlacement(), pane);
    const editorRect = () => placementRectInPane(editingCellPlacement(), pane);
    // 表示だけの行(固定行 / 合計行)に入ったら行ホバーを外す(直前にいた本体の行を強調したままにしない)。
    const clearHoveredRow = () => applyHoveredRowChange(null);
    const renderPinnedRows = (position: 'top' | 'bottom') =>
      PinnedRows ? (
        <Show when={position === 'top' ? pinnedTop() : pinnedBottom()}>
          {(pinnedRows) => (
            <PinnedRows
              pane={pane}
              position={position}
              ownsRowHeader={ownsRowHeader()}
              leadingWidth={leadingWidth()}
              rowHeaderWidth={rowHeaderWidth()}
              rows={pinnedRows() as readonly T[]}
              rowHeight={rowHeight()}
              stickyOffset={
                position === 'top'
                  ? columnGroupHeight() + columnHeaderHeight() + headerFilterRowHeight()
                  : pinnedBelowTotal()
                    ? 0
                    : totalRowHeight()
              }
              bodyHeight={position === 'top' || pinnedBelowTotal() ? 0 : vertical().physicalBodyHeight}
              entries={entries()}
              rowKeyGetter={resolvedRowKeyGetter()}
              ariaRowIndexStart={
                (position === 'top' ? 2 : ariaBodyRowCount() + 2 + pinnedTopCount() + (pinnedBelowTotal() ? 1 : 0)) +
                headerRowDepth()
              }
              getRowClassName={props.getRowClassName}
              showCellOverflowTooltip={props.showCellOverflowTooltip ?? false}
              conditionalFormat={conditionalFormatFeature}
              conditionalFormatStats={conditionalFormatStats()}
              multiSelect={multiSelectParts}
              slots={slots()}
              onPointerEnter={clearHoveredRow}
            />
          )}
        </Show>
      ) : null;
    const renderTotalRow = () =>
      TotalRow ? (
        <Show when={totalRowEnabled()}>
          <TotalRow
            pane={pane}
            ownsRowHeader={ownsRowHeader()}
            leadingWidth={leadingWidth()}
            rowHeaderWidth={rowHeaderWidth()}
            // 下の固定行があるときは本体ぶんの空きは固定行の器が持つ(合計行はその直後)。下の固定行を合計行の下に置くときは
            //   合計行が持ち、sticky の bottom を固定行の高さぶん上げる。
            bodyHeight={pinnedBottom() && !pinnedBelowTotal() ? 0 : vertical().physicalBodyHeight}
            stickyBottom={pinnedBelowTotal() ? pinnedBottomCount() * rowHeight() : 0}
            height={totalRowHeight()}
            entries={entries()}
            cells={totalRowCells()}
            label={totalRowLabel()}
            labelColumnKey={totalRowLabelColumnKey()}
            ariaRowIndex={
              ariaBodyRowCount() + 2 + pinnedTopCount() + (pinnedBelowTotal() ? 0 : pinnedBottomCount()) + headerRowDepth()
            }
            renderCell={totalRowOptions()?.renderCell}
            rowClassName={totalRowSlot().className}
            rowStyle={totalRowSlot().style}
            slots={slots()}
            onPointerEnter={clearHoveredRow}
          />
        </Show>
      ) : null;
    return (
      <div
        style={{
          position: 'relative',
          overflow: 'clip',
          width: px(width()),
          'min-width': px(width()),
          // 下端に固定する行(合計行 / 下の固定行。箱の下端の sticky の行)の高さを足す。
          height: px(bodyHeight() + footerHeight()),
        }}
      >
        {/* 列のグループの段(1.6.0。列見出しの行の前の sticky の器)。 */}
        {ColumnGroupHeader ? (
          <Show when={columnGroupTree()}>
            {(tree) => (
              <ColumnGroupHeader
                pane={pane}
                tree={tree()}
                groupRowHeight={columnGroupRowHeight()}
                leadingWidth={leadingWidth()}
                entries={paneLayout()[pane].entries}
                renderEntries={pane === 'center' ? centerRenderEntries() : undefined}
                closedKeys={ui().closedColumnGroupKeys}
                selection={selectionSnapshot()}
                selectedColumnRuns={selectedColumnRuns()}
                isWholeGridSelected={isWholeGridSelected()}
                stickyInset={pane === 'center' ? columnGroupStickyInset() : null}
                enableColumnResize={enableColumnResize()}
                slots={slots()}
                dispatch={dispatch}
                onGroupPointerDown={pointer.handleColumnGroupHeaderPointerDown}
                onResizePointerDown={columnCommands.handleColumnGroupResizePointerDown}
                onGripPointerDown={columnGroupDragHandler()}
              />
            )}
          </Show>
        ) : null}
        <GridHeaderRow<T>
          pane={pane}
          ownsRowHeader={ownsRowHeader()}
          leadingWidth={leadingWidth()}
          headerHeight={columnHeaderHeight()}
          stickyTop={columnGroupTree() ? columnGroupHeight() : undefined}
          ariaRowIndex={columnGroupTree() ? columnGroupDepth() + 1 : undefined}
          groupRowHeight={columnGroupTree() ? columnGroupRowHeight() : undefined}
          getHeaderSpanRows={columnGroupTree() ? getColumnHeaderSpanRows : undefined}
          rowHeaderWidth={rowHeaderWidth()}
          slots={slots()}
          isCornerHovered={view().isCornerHovered}
          isWholeGridSelected={isWholeGridSelected()}
          showSelectAllCheckbox={enableSelectAllRows()}
          selectAllState={selectAllRowsState()}
          filteredRowsLength={viewRowCount()}
          visibleColumnsLength={visibleColumns().length}
          entries={entries()}
          hoveredColumnIndex={view().hoveredColumnIndex}
          selection={selectionSnapshot()}
          selectedColumnRuns={selectedColumnRuns()}
          // フィルターの機能が無い構成ではフィルターが行に効かないので、見出しのフィルター中の印も出さない(React 版と同じ)。
          columnFilterValues={filteringAvailable ? columnFilters() : NO_COLUMN_FILTERS}
          sort={ui().sort}
          enableColumnResize={enableColumnResize()}
          onCornerPointerDown={handleCornerHeaderPointerDown}
          onCornerPointerEnter={() => setIsCornerHovered(true)}
          onCornerPointerLeave={() => setIsCornerHovered(false)}
          onColumnHeaderPointerDown={pointer.handleColumnHeaderPointerDown}
          onColumnHeaderPointerEnter={pointer.handleColumnHeaderPointerEnter}
          onColumnHeaderPointerLeave={handleColumnHeaderPointerLeave}
          onColumnResizePointerDown={(column, event) =>
            columnCommands.handleColumnResizePointerDown(column as unknown as UnboundGridColumn<T>, event)
          }
          onColumnDragHandlePointerDown={columnDragHandler()}
          enableColumnMenu={columnMenuEnabled()}
          openedMenuColumnKey={columnMenu?.openedColumnKey() ?? null}
          onColumnMenuButtonPointerDown={openColumnMenuFromButton}
          onColumnMenuButtonClick={columnMenu?.openFromButtonClick}
          onColumnHeaderContextMenu={columnMenu?.openFromContextMenu}
        />
        {/* 追加(1.17.0): 見出しのフィルター欄の段(列見出しの行の直後の sticky の行。中央は描いている列だけ =
            フォーカスのある欄の列は部品の中で外さない)。 */}
        {HeaderFilterRow && headerFilterController !== null ? (
          <Show when={headerFiltersActive()}>
            <HeaderFilterRow<T>
              pane={pane}
              ownsRowHeader={ownsRowHeader()}
              leadingWidth={leadingWidth()}
              rowHeaderWidth={rowHeaderWidth()}
              height={headerFilterRowHeight()}
              stickyTop={columnGroupHeight() + columnHeaderHeight()}
              ariaRowIndex={columnGroupDepth() + 2}
              renderEntries={entries()}
              paneEntries={paneLayout()[pane].entries}
              fields={headerFilterFields()}
              columnFilters={columnFilters()}
              controller={headerFilterController}
              titleOf={headerFilterTitleOf}
              openedPopoverColumnKey={filterPopover?.openedColumn()?.key ?? null}
              slots={slots()}
            />
          </Show>
        ) : null}
        {/* 上に固定する行(列見出しの直後の sticky の器)。 */}
        {renderPinnedRows('top')}
        {/* ラベル行の縦スクロールの固定の層(見出しの直後の sticky。中身は中央ペインだけ)。 */}
        {StickyLabelLayer ? (
          <StickyLabelLayer
            pane={pane}
            ownsRowHeader={ownsRowHeader()}
            entry={stickyLabelEntry()}
            headerHeight={headerHeight()}
            rowHeaderWidth={rowHeaderWidth()}
            renderContent={pane === 'center' ? renderLabelRowContent() : null}
            contentStickyLeft={pane === 'center' ? detailCardStickyLeft() : 0}
            contentWidth={pane === 'center' ? detailCardWidth() : 0}
            rowClassName={stickyLabelSlot().className}
            rowStyle={stickyLabelSlot().style}
            slots={slots()}
            rowIndexOffset={pageStart()}
          />
        ) : null}
        <div
          style={{
            position: 'absolute',
            top: '0',
            left: '0',
            width: px(width()),
            height: px(bodyHeight()),
            transform: vertical().bodyLayerTransform,
          }}
        >
          {/* 追加(1.13.0 / 範囲の飾り): 行と列のキーの範囲の枠と名札(選択の枠より下。React 版と同じ)。 */}
          {RangeDecorationFrames ? (
            <RangeDecorationFrames
              frames={rangeDecorationFramesForPane(pane)}
              headerHeight={headerHeight()}
              leadingWidth={leadingWidth()}
              baseOffset={vertical().overlayBaseOffset}
            />
          ) : null}
          {/* 追加(1.12.0 / 検索と置換): 「選んだ範囲だけ」の範囲の色(選択の枠より下。React 版と同じ)。 */}
          {findReplaceFeature
            ? (() => {
                const { FindScopeOverlay } = findReplaceFeature;
                return (
                  <For each={findScopeRectsForPane(pane)} keyed={false}>
                    {(rect) => (
                      <FindScopeOverlay
                        rect={rect()}
                        headerHeight={headerHeight()}
                        leadingWidth={leadingWidth()}
                        baseOffset={vertical().overlayBaseOffset}
                      />
                    )}
                  </For>
                );
              })()
            : null}
          {/* 追加(1.19.0 / 複数の範囲): 足した範囲の細い枠(最後の範囲の枠より下。React 版と同じ)。 */}
          <For each={extraSelectionRectsForPane(pane)} keyed={false}>
            {(rect) => (
              <Overlay
                class="ssg-selection-overlay ssg-selection-overlay--extra"
                slot={slots().selectionOverlay}
                rect={rect()}
                headerHeight={headerHeight()}
                leadingWidth={leadingWidth()}
                baseOffset={vertical().overlayBaseOffset}
              />
            )}
          </For>
          <For each={selectionRectsForPane(pane)} keyed={false}>
            {(rect) => (
              <Overlay
                class="ssg-selection-overlay"
                slot={slots().selectionOverlay}
                rect={rect()}
                headerHeight={headerHeight()}
                leadingWidth={leadingWidth()}
                baseOffset={vertical().overlayBaseOffset}
              />
            )}
          </For>
          <For each={copyRectsForPane(pane)} keyed={false}>
            {(rect) => (
              <CutRangeOverlay
                slot={slots().copyRangeOverlay}
                rect={rect()}
                headerHeight={headerHeight()}
                leadingWidth={leadingWidth()}
                baseOffset={vertical().overlayBaseOffset}
              />
            )}
          </For>
          {motionExtrasFeature
            ? (() => {
                const { ColumnHoverOverlay } = motionExtrasFeature;
                return (
                  <>
                    <ColumnHoverOverlay
                      rect={columnHoverRectForPane(pane)}
                      headerHeight={headerHeight()}
                      leadingWidth={leadingWidth()}
                      baseOffset={vertical().overlayBaseOffset}
                    />
                  </>
                );
              })()
            : null}
          <Overlay
            class="ssg-active-cell-overlay"
            slot={slots().activeCellOverlay}
            rect={activeRect()}
            headerHeight={headerHeight()}
            leadingWidth={leadingWidth()}
            baseOffset={vertical().overlayBaseOffset}
          />
          {/* フィルハンドル: ハンドル / ドラッグ中の点線 / 埋めたあとのボタン。 */}
          {fill && fillHandleFeature ? (
            <fillHandleFeature.FillHandleLayer
              fill={fill}
              pane={pane}
              headerHeight={headerHeight()}
              leadingWidth={leadingWidth()}
              baseOffset={vertical().overlayBaseOffset}
            />
          ) : null}
          <CellEditorLayer<T>
            rect={editorRect()}
            sessionId={editorSessionId()}
            headerHeight={headerHeight()}
            leadingWidth={leadingWidth()}
            baseOffset={vertical().overlayBaseOffset}
            initialValue={() => view().editorInitialValue ?? store.getViewState().editorInitialValue ?? ''}
            editor={editingEditor()}
            session={editingSessionInfo()}
            themeClassName={portalClassName()}
            slots={slots()}
            onCommit={(
              value: unknown,
              direction?: EditorCommitDirection,
              option?: GridSelectEditorOption,
              forwardText?: string,
            ) => edit.commitEdit(value, direction, option, forwardText)}
            SearchSelectEditor={features.selectSearch?.SearchSelectCellEditor}
            DateTimeEditor={features.dateTimeEditors?.DateTimeCellEditor}
            MultiSelectEditor={features.multiSelect?.MultiSelectCellEditor}
            onCancel={edit.cancelEdit}
            onCommitToSelection={fillSelectionEnabled() ? engine.excelShortcuts.commitToSelection : undefined}
            onRegisterFlush={edit.registerDraftFlush}
            onRegisterLateCommit={edit.registerLateCommitReceiver}
            align={editingColumn()?.align}
            enterMove={props.editorEnterMove}
            domId={cellEditorDomId}
            // 編集中のセルが上にそろえて描かれているか(GridBodyLayer の alignTop と同じ条件。複数行のエディタの 1 行目を
            //   セルの文字にそろえる)。
            alignTop={editorAlignTop()}
            leadingInset={editorLeadingInset()}
          />
          <GridBodyLayer<T>
            pane={pane}
            ownsRowHeader={ownsRowHeader()}
            leadingWidth={leadingWidth()}
            rowHeight={rowHeight()}
            autoHeight={autoHeightActive()}
            verticalAlign={props.verticalAlign}
            conditionalFormat={conditionalFormatFeature}
            conditionalFormatStats={conditionalFormatStats()}
            unsavedTracking={unsavedTracking()}
            closedTreeUnsaved={closedTreeUnsaved()}
            findIndex={findIndex()}
            findCurrentIndex={findCurrentIndex()}
            grouping={groupingFeature}
            collapsedGroupKeys={ui().collapsedGroupKeys}
            onGroupToggle={handleGroupToggle}
            labelRowLayer={pane === 'center' ? labelRowLayerCenter() : labelRowLayerBand()}
            // 変更(1.15.0 / loading): 行が無い読み込み中も骨組みの行(押しても何もしない)。
            skeletonRow={isServerSide() ? serverSideFeature?.BodySkeletonRow : loadingEmpty() ? GridBodySkeletonRow : undefined}
            placeholderRows={loadingEmpty()}
            labelViewIndexes={labelViewIndexes()}
            newRowLayer={newRowLayer()}
            newRowDraft={newRowDraft()}
            removedRowLayer={removedRowLayer()}
            changeNavRowKey={changeNavRowKey()}
            activeCellDecorationText={activeCellDecorationText()}
            rowHeaderWidth={rowHeaderWidth()}
            rows={bodyRowsWithSpans()}
            entries={entries()}
            rowModel={layoutRowModel()}
            ariaRowOffset={pinnedTopCount() + headerRowDepth()}
            activeCell={ui().activeCell}
            editingCell={ui().editingCell}
            selection={selectionSnapshot()}
            selectionLookup={selectionLookup()}
            isWholeGridSelected={isWholeGridSelected()}
            hoveredRowIndex={resolvedHoveredRowIndex()}
            enableRowSelection={enableRowSelection()}
            rowSelectionState={ui().rowSelection}
            readOnly={readOnly()}
            canEditCell={canEditCell()}
            showValidationMarks={props.showValidationMarks ?? true}
            showCellOverflowTooltip={props.showCellOverflowTooltip ?? false}
            getRowClassName={props.getRowClassName}
            slots={slots()}
            activeCellDomId={activeCellDomId}
            cellEditorDomId={cellEditorDomId}
            renderCellContent={renderCellContent}
            isTextCellColumn={isTextCellColumn}
            treeColumnKey={treeStage() ? treeColumnKey() : undefined}
            cellSpans={cellSpanLayout()}
            cellNotes={cellNotesActive() ? cellNoteIndex() : undefined}
            spanStickyTop={spanStickyTop()}
            cellText={cellText}
            onRowHeaderPointerDown={pointer.handleRowHeaderPointerDown}
            onRowHeaderPointerEnter={pointer.handleRowHeaderPointerEnter}
            onRowHeaderPointerLeave={handleRowHeaderPointerLeave}
            onCellPointerDown={pointer.handleCellPointerDown}
            onCellPointerEnter={pointer.handleCellPointerEnter}
            onCellClick={engine.cellEventNotifier.handleCellClick}
            onCellDoubleClick={pointer.handleCellDoubleClick}
          />
          <GridDetailLayer<T>
            entries={vertical().detailEntries}
            mode={pane === 'center' ? 'center' : 'band'}
            paneWidth={width()}
            cardStickyLeft={pane === 'center' ? detailCardStickyLeft() : 0}
            cardWidth={pane === 'center' ? detailCardWidth() : 0}
            cardSlot={detailCardSlot()}
            slots={slots()}
            rowModel={rowModel()}
            renderCard={detailRender()}
            onCollapse={collapseDetailRow}
            onCardKeyDown={detailRows.handleCardKeyDown}
            onCardFocusLost={detailRows.handleCardFocusLost}
          />
          {/* 行ドロップの位置のガイド線(左固定ペイン、または左固定ペインが無いときの中央 = 最左はキャップ付き)。 */}
          {renderRowDropIndicator(pane, () => pane === 'left' || (pane === 'center' && ownsRowHeader()))}
        </div>
        {/* 下端の行(本体ぶんの空きの直後 = 箱の下端の sticky の行)。既定は下の固定行 → 合計行、'belowTotal' は合計行 → 固定行。 */}
        <Show when={pinnedBelowTotal()} fallback={[renderPinnedRows('bottom'), renderTotalRow()]}>
          {renderTotalRow()}
          {renderPinnedRows('bottom')}
        </Show>
        {/* 中央ペインのドロップの縦線(左右のペインは、固定列が 0 本でも線を出せるよう外側の器に置く。React 版と同じ)。 */}
        {pane === 'center' ? renderColumnDropIndicator('center') : null}
      </div>
    );
  };

  // aria-activedescendant は参照先のセルが描かれているときだけ(activeCellRendered)。
  const activeDescendantId = () => (activeCellRendered() ? activeCellDomId : undefined);

  // サーバーサイドは rows がいつも空なので、絞り込みの条件があるかで文言を分ける(React 版と同じ)。
  // 変更(1.13.0 の実アプリでの点検 RD2-10 / RD3-08): changedOnly の空の表は「変更はありません」/「比べています…」(React 版と同じ)。
  const diffEmptyText = (): string | null => {
    if (!diffChangedOnly() || rows().length === 0) {
      return null;
    }
    if (diffComparing()) {
      return diffTexts().diffComparing;
    }
    const snapshot = changeSnapshot();
    return snapshot.cellCount + snapshot.addedCount + snapshot.removedCount === 0 ? diffTexts().diffNoChanges : null;
  };
  const emptyStateText = () =>
    (isServerSide() ? !filterConditionsActive() : rows().length === 0 && !manualFilterActive())
      ? (props.noRowsText ?? localeTexts().noRows)
      : (diffEmptyText() ?? props.noMatchingRowsText ?? localeTexts().noMatchingRows);

  // 根の style(段 3-5 のサーバーの骨組みでは、この上に display: none を重ねる。見せるときは revealServerFrame がこの display へ戻す)。
  const rootStyle = (): JSX.CSSProperties => ({
    ...toSolidStyle(heightLayout().rootStyle),
    ...slots().root?.style,
    ...props.style,
  });

  const shellView = (
    <GridLocaleTextContext value={localeTexts}>
      <GridPortalContext value={portalContext}>
      <div
        // 変更(1.4.1): サーバーで隠す骨組みには ssg-root を付けません(サーバーの HTML の .ssg-root を写しの 1 つだけにする =
        //   React 版と同じ。1.4.0 は 2 つ並んでいた)。見せるときに revealServerFrame が付けます。
        class={[
          mode === 'hiddenFrame' ? undefined : 'ssg-root',
          themeClassName(),
          slots().root?.className,
          props.className,
          {
            [`ssg-root--density-${density()}`]: density() !== 'standard',
            [MOTION_OFF_CLASS_NAME]: resolvedMotion() === 'off',
            'ssg-root--selecting': ui().dragState?.type === 'selection',
            'ssg-root--filling': fill?.filling() ?? false,
            'ssg-root--animate-rows': animateRowsActive(),
            // 追加(1.13.0 のレビュー DA-5): 列の幅を引いている間(範囲の飾りの枠を滑らせない)。
            'ssg-root--resizing-column': ui().dragState?.type === 'columnResize',
            'ssg-root--dim-readonly': props.dimReadOnlyCells ?? false,
            // 追加(1.5.0 / serverSideRefetch="keep"): 取り直しの間に前の行を見せている(行を薄くする)。
            'ssg-root--refetching': refetchingRows(),
            // 追加(1.15.0): 読み込み中(行があるとき。薄くする面と動く線は取り直しと同じ)。
            'ssg-root--loading': loading(),
            // 追加(1.13.0 / 差分の表示): baseline と比べている(変更のセル・追加の行・削除の行を色で塗る。ユーザー判断 C)。
            'ssg-root--diff': diffActive(),
            'ssg-root--fill-height': heightLayout().fillParent,
            // クロスヘア(列見出し / 行番号を選択の色で染める。列の帯は ColumnHoverOverlay)。
            'ssg-root--hover-cross': hoverCross(),
            // 追加(1.16.0 の別視点のレビュー): セルの結合を描いている(内部のクラス。React 版と同じ)。
            'ssg-root--cell-spans': cellSpanIndex().active,
          },
        ]}
        style={{
          ...rootStyle(),
          ...(mode === 'hiddenFrame' ? { display: 'none' } : undefined),
        }}
        // 段 3-5 の印(primitives/serverSnapshot の SERVER_FRAME_ATTRIBUTE / SERVER_SNAPSHOT_ATTRIBUTE。サーバーでだけ付く)。
        //   隠した骨組みには hidden も付ける(兄弟を `:not([hidden])` で数える CSS = Tailwind v3 の space-y-* などが、写しを
        //   2 つめの子として余白を付け、見せたときに位置がずれていた。段 3-9 のレビュー)。
        hidden={mode === 'hiddenFrame' ? true : undefined}
        data-ssg-ssr={mode === 'hiddenFrame' ? '' : undefined}
        data-ssg-ssr-snapshot={mode === 'snapshot' ? '' : undefined}
      >
        {topBar()}
        {/* フィルターのチップのバー(showFilterChipBar)。適用中の列フィルターをチップで並べる(0 件なら出さない)。 */}
        {filterManagement && filteringFeature ? (
          <Show when={props.showFilterChipBar}>
            <filteringFeature.FilterChipBar
              slot={slots().filterChipBar}
              entries={filterManagement.entries()}
              canFilter={columnFilterEnabled()}
              onEditFilter={filterManagement.jumpToColumnFilter}
              onClearFilter={columnCommands.handleFilterManagerClearFilter}
              onClearAllFilters={columnCommands.handleFilterManagerClearAll}
            />
          </Show>
        ) : null}
        <div
          ref={(element) => {
            gridRootRef.current = element;
          }}
          class="ssg-shell"
          style={{ cursor: isAutosizing() ? 'progress' : undefined }}
          // ポップアップを出している間はシェルを Tab の止まる先から外します(React 版と同じ)。
          tabindex={isAnyGridPopupOpen() ? -1 : 0}
          role="group"
          aria-activedescendant={activeDescendantId()}
          data-ssg-has-active-cell={ui().activeCell === null ? undefined : ''}
          onKeyDown={handleShellKeyDown}
          onPaste={(event) => {
            // ポップアップを出している間は貼り付けを受けません(React 版はハンドラを外す)。
            if (untrack(isAnyGridPopupOpen)) {
              return;
            }
            clipboard.handlePaste({
              clipboardData: event.clipboardData,
              preventDefault: () => event.preventDefault(),
              target: event.target,
            });
          }}
          // 本体の右クリックの委譲(機能が無い・enableContextMenu でない・対象が無いときは素通しで標準のメニュー)。
          onContextMenu={handleBodyContextMenu}
          onDragStart={(event) => pointer.handleNativeDragStart(event)}
          onPointerLeave={() => {
            applyHoveredRowChange(null);
            // クロスヘアの列のホバーも本体から出たら消す。
            if (hoverCross()) {
              setHoveredColumnIndex(null);
            }
          }}
          // ラベル行(全幅の帯。固定した帯も)には行のホバーも列の帯も出さない(ラベル行にはセルの pointerenter が無いので、
          //   セルからラベル行へ動かしたときに前の行のホバーと列の帯が残る。React 版と同じ)。
          onPointerOver={(event) => {
            if (
              event.target instanceof Element &&
              event.target.closest('[data-ssg-label-row], [data-ssg-sticky-label]') !== null
            ) {
              applyHoveredRowChange(null);
              if (hoverCross()) {
                setHoveredColumnIndex(null);
              }
            }
          }}
          onFocusOut={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null) && document.hasFocus()) {
              event.currentTarget.removeAttribute('data-ssg-pointer');
            }
          }}
        >
          <div
            ref={(element) => {
              scrollContainerRef.current = element;
            }}
            tabindex={-1}
            onFocusIn={(event) => {
              if (event.target === event.currentTarget) {
                gridRootRef.current?.focus({ preventScroll: true });
                // 追加(1.4.1 / AP-11 のレビュー): 表の余白を押したときも、開いたままの custom エディタの編集を終えます。
                edit.endEditLeftOpen();
              }
            }}
            // 変更(1.9.0 / ツリーデータ): ツリーデータのときは treegrid(行に aria-level / aria-expanded)。
            role={treeStage() ? 'treegrid' : 'grid'}
            aria-label={props.ariaLabel}
            aria-rowcount={
              ariaBodyRowCount() + 1 + pinnedTopCount() + pinnedBottomCount() + (totalRowEnabled() ? 1 : 0) + headerRowDepth()
            }
            aria-colcount={orderedColumns().length + 1}
            aria-multiselectable={enableRangeSelection() ? 'true' : undefined}
            aria-readonly={readOnly() ? 'true' : undefined}
            // 追加(1.5.0 / serverSideRefetch="keep"): 前の行を見せたまま取り直している間は読み込み中。
            // 変更(1.15.0): 読み込み中(loading)も。
            aria-busy={refetchingRows() || loading() ? 'true' : undefined}
            // カスタムスクロールバーのときはネイティブの縦のバーを隠し、右端にガターぶんの余白を空ける(GridScrollHint が描く)。
            class={['ssg-scroll-container', { 'ssg-scroll-container--custom-scrollbar': customScrollbar() }]}
            style={toSolidStyle(heightLayout().scrollContainerStyle)}
          >
            <div
              class="ssg-inner-row"
              style={{
                width: px(paneResolution().totalScrollWidth),
                'min-width': px(paneResolution().totalScrollWidth),
                height: px(headerHeight() + vertical().physicalBodyHeight + footerHeight()),
              }}
            >
              <div
                ref={(element) => {
                  leftPaneScrollRef.current = element;
                }}
                style={pinnedPaneStyle('left', paneResolution().leftPaneTotalWidth, paneLayout().left.entries.length > 0)}
              >
                <Show when={paneResolution().hasLeftPane}>
                  {renderPane(
                    'left',
                    () => paneResolution().leftPaneTotalWidth,
                    () => paneResolution().leftLeadingWidth,
                    () => true,
                    () => paneLayout().left.entries,
                  )}
                </Show>
                {renderColumnDropIndicator('left')}
              </div>
              <div
                ref={(element) => {
                  bodyScrollRef.current = element;
                }}
                class="ssg-center-pane"
                style={{
                  width: px(paneResolution().centerContentWidth),
                  'min-width': px(paneResolution().centerContentWidth),
                }}
              >
                {renderPane(
                  'center',
                  () => paneResolution().centerContentWidth,
                  () => paneResolution().centerLeadingWidth,
                  () => paneResolution().centerOwnsRowHeader,
                  centerRenderEntries,
                )}
              </div>
              <div
                ref={(element) => {
                  rightPaneScrollRef.current = element;
                }}
                style={pinnedPaneStyle('right', paneResolution().rightPaneTotalWidth, paneLayout().right.entries.length > 0)}
              >
                <Show when={paneResolution().hasRightPane}>
                  {renderPane(
                    'right',
                    () => paneResolution().rightPaneTotalWidth,
                    () => paneResolution().rightLeadingWidth,
                    () => false,
                    () => paneLayout().right.entries,
                  )}
                </Show>
                {renderColumnDropIndicator('right')}
              </div>
            </div>
            {/* 変更(1.15.0): 読み込み中で行が無い間は骨組みの行を描くので、空の文言は出しません。 */}
            <Show when={viewRowCount() === 0 && hydrated() && !loadingEmpty()}>
              <div class={['ssg-empty-state', slots().emptyState?.className]} style={slots().emptyState?.style}>
                {emptyStateText()}
              </div>
            </Show>
          </div>
          <span
            ref={(element) => {
              tableExitRef.current = element;
            }}
            class="ssg-tab-exit"
            // Tab の順番に入れるのは展開行のカードが描かれているときだけ(段階 2 C-N2)。
            tabindex={hasDetailCards() ? 0 : -1}
            // Tab の順番に入れている間は aria-hidden を付けない(フォーカスできる要素を隠すと読み上げで迷う。1.3.0 / S6-02)。
            //   中身は空で、フォーカスが来たらすぐ表の外へ移す。
            aria-hidden={hasDetailCards() ? undefined : 'true'}
            onFocus={(event) => detailRows.handleTableExitFocus(event.relatedTarget)}
          />
          <Show when={scrollHintFeature !== undefined && activeScrollHint()}>
            {(options) => {
              const ScrollHint = scrollHintFeature!.ScrollHint;
              return (
                <ScrollHint<T>
                  slot={slots().scrollHint}
                  options={options()}
                  scrollContainerRef={scrollContainerRef}
                  scrollTop={viewScrollTop()}
                  viewportHeight={viewportHeight()}
                  headerHeight={headerHeight()}
                  physicalBodyHeight={vertical().physicalBodyHeight}
                  verticalScaleFactor={vertical().verticalScaleFactor}
                  rowMetrics={vertical().rowMetrics}
                  rowModel={rowModel()}
                  labelViewIndexes={labelViewIndexes()}
                  rowOffset={pageStart()}
                  totalDataRowCount={pageWindow() === null ? undefined : leafRowCount()}
                />
              );
            }}
          </Show>
          {/* 列幅の自動調整の計測中の overlay(遅れて出す。pointer-events: none で操作は素通し)。 */}
          <Show when={isAutosizing()}>
            <div class="ssg-autosize-overlay">
              <span class="ssg-autosize-pill">{localeTexts().sizingColumns}</span>
            </div>
          </Show>
          {/* 追加(1.13.0 の実アプリでの点検 RD4-02): ▲ ▼ で回った先の読み上げ(見た目には出さない。差分の表示の間だけ置く)。 */}
          <Show when={diffActive() && diffViewParts !== undefined}>
            <span class="ssg-visually-hidden" aria-live="polite" aria-atomic="true">
              {changeNavAnnouncement()}
            </span>
          </Show>
          {/* グローバルフィルターの適用中の overlay(しきい値を超える表の時間分割の間だけ。pointer-events: none)。 */}
          <Show when={globalFilterStatus() === 'filtering'}>
            <div class="ssg-filter-overlay">
              <span class="ssg-filter-overlay-chip" role="status" aria-live="polite">
                <span class="ssg-filter-spinner" aria-hidden="true" />
                <span class="ssg-filter-overlay-text">
                  {formatLocaleText(localeTexts().applyingFilter, { percent: Math.round(globalFilterProgress() * 100) })}
                </span>
              </span>
            </div>
          </Show>
          {/* セル内検索のバー(右上に浮く。見出しの直下)。開いているときだけ描きます。 */}
          <Show when={findSnapshot().open}>
            {FindBar && (
              <FindBar
                snapshot={findSnapshot()}
                headerHeight={headerHeight()}
                onQueryChange={engine.find.setQuery}
                onNext={engine.find.next}
                onPrev={engine.find.prev}
                onClose={closeFindAndRefocus}
                slot={slots().findBar}
                replaceParts={findReplaceEnabled() ? findReplaceFeature : undefined}
                replaceSnapshot={findReplaceSnapshot()}
                onReplaceToggle={() => engine.findReplace.setExpanded(!engine.findReplace.getSnapshot().expanded)}
                onReplacementChange={engine.findReplace.setReplacement}
                onReplace={() => {
                  engine.findReplace.replaceCurrent();
                }}
                onReplaceAll={() => {
                  void engine.findReplace.replaceAll();
                }}
                onScopeChange={engine.findReplace.setScopeEnabled}
                onReplaceShortcut={() => engine.findReplace.setExpanded(true)}
              />
            )}
          </Show>
          {/* サーバーサイドのエラーバー(取得の失敗の再試行 / 保存の失敗。機能 features/serverSide の部品)。 */}
          {serverSide && serverSideFeature ? (
            <Show when={isServerSide()}>
              <serverSideFeature.ErrorBars
                loadError={serverSide.loadError()}
                writeError={serverSide.writeError()}
                onRetry={serverSide.retryFailedBlocks}
                slot={slots().errorBar}
                localeTexts={localeTexts()}
              />
            </Show>
          ) : null}
          {/* 追加(1.5.0 / serverSideRefetch="keep"): 前の行を見せたまま取り直している間、本体の見えている所を薄くする面と、
              列見出しの下に流れる線(大きさはスクロールバーを除いた見える範囲。測る前は CSS の left / right / bottom。React 版と同じ)。 */}
          {/* 変更(1.15.0): 読み込み中(loading)で行があるときも同じ面と線。 */}
          <Show when={refetchingRows() || loadingWithRows()}>
            <div
              class="ssg-refetch-veil"
              aria-hidden="true"
              style={{
                top: `${headerHeight()}px`,
                width: viewportWidth() > 0 ? `${viewportWidth()}px` : undefined,
                height: viewportHeight() > headerHeight() ? `${viewportHeight() - headerHeight()}px` : undefined,
              }}
            />
            <div
              class="ssg-refetch-bar"
              aria-hidden="true"
              style={{ top: `${headerHeight()}px`, width: viewportWidth() > 0 ? `${viewportWidth()}px` : undefined }}
            />
          </Show>
          {/* IME オンのままの直接入力の入力受け(imeDirectInput が有効なときだけ)。値 / 位置 / 変換中の見た目はコントローラが
              直接扱います。Tab の順番には入れません(タブストップはシェルのまま)。 */}
          <Show when={imeDirectInputEnabled()}>
            <input
              ref={(element) => engine.imeInput.attach(element)}
              {...{ [IME_INPUT_ATTRIBUTE]: '' }}
              class="ssg-ime-input"
              type="text"
              tabindex={-1}
              autocomplete="off"
              autocorrect="off"
              autocapitalize="off"
              spellcheck="false"
              aria-label={localeTexts().cellInput}
            />
          </Show>
        </div>
        {bottomBar()}
        {/* 列メニュー(グリッドの外のポップアップ)。 */}
        {columnMenu && columnMenuFeature ? (
          <Show when={columnMenu.openedColumn()}>
            {(column) => (
              <Show when={columnMenu.layout()}>
                {(layout) => (
                  <columnMenuFeature.ColumnMenuPopover
                    slots={slots()}
                    themeClassName={portalClassName()}
                    title={column().title || column().key}
                    columnKey={column().key}
                    canFilter={columnFilterEnabled() && Boolean(column().filterType)}
                    onOpenFilter={() => columnCommands.handleColumnMenuOpenFilter(column())}
                    canSort={enableSorting()}
                    sortDirection={ui().sort.find((entry) => entry.columnKey === column().key)?.direction ?? null}
                    onSortChange={(direction) => columnCommands.handleColumnMenuSortChange(column().key, direction)}
                    onOpenSortManager={toolPanel ? columnCommands.handleColumnMenuOpenSortManager : undefined}
                    canManageFilters={columnFilterEnabled()}
                    onOpenFilterManager={toolPanel ? columnCommands.handleColumnMenuOpenFilterManager : undefined}
                    pinned={column().pinned}
                    canChangePinned={props.onColumnsChange !== undefined}
                    layout={layout()}
                    panelRef={columnMenu.panelRef}
                    onPinnedChange={columnCommands.handleColumnMenuPinnedChange}
                    onAutosizeColumn={columnAutosize ? columnCommands.handleColumnMenuAutosizeColumn : undefined}
                    onAutosizeAllColumns={columnAutosize ? columnCommands.handleColumnMenuAutosizeAllColumns : undefined}
                    onOpenColumnChooser={toolPanel ? columnCommands.handleColumnMenuOpenChooser : undefined}
                    canResetColumns={props.onColumnsChange !== undefined}
                    onResetColumns={columnCommands.handleColumnMenuResetColumns}
                    onGroupByColumn={
                      // 表に出ている最後のデータ列は出さない(自動グループ列だけが残ると列メニューが無くなり、「グループ化を外す」へ
                      //   戻れない。React 版と同じ)。
                      columnMenuGroupingAvailable() &&
                      column().aggFunc == null &&
                      column().rowGroup !== true &&
                      visibleColumns().some(
                        (candidate) =>
                          candidate.key !== column().key &&
                          candidate.rowGroup !== true &&
                          !isSyntheticColumnKey(candidate.key),
                      )
                        ? () => columnCommands.handleColumnMenuGroupBy(column().key)
                        : undefined
                    }
                    onUngroup={
                      columnMenuGroupingAvailable() && rowGroupingActive()
                        ? columnCommands.handleColumnMenuUngroup
                        : undefined
                    }
                    columnGroupToggles={(() => {
                      // この列が入っている開閉できるグループ(1.6.0 の実アプリの点検 G5-02。React 版と同じ)。
                      const tree = columnGroupTree();
                      return columnGroupsFeature && tree
                        ? columnGroupsFeature
                            .resolveColumnMenuGroupToggles(tree, ui().closedColumnGroupKeys, column().key)
                            .map((toggle) => ({
                              key: toggle.key,
                              open: toggle.open,
                              label: formatLocaleText(
                                toggle.open
                                  ? (localeTexts() as FeatureLocaleText<typeof DEFAULT_COLUMN_GROUPS_LOCALE_TEXT>).collapseColumnGroup
                                  : (localeTexts() as FeatureLocaleText<typeof DEFAULT_COLUMN_GROUPS_LOCALE_TEXT>).expandColumnGroup,
                                { group: toggle.title },
                              ),
                            }))
                        : undefined;
                    })()}
                    onToggleColumnGroup={(groupKey, open) => {
                      columnMenu.close();
                      dispatch(gridActions.setColumnGroupOpen(groupKey, open));
                    }}
                    onRequestClose={columnMenu.close}
                  />
                )}
              </Show>
            )}
          </Show>
        ) : null}
        {/* 列フィルターのポップオーバー(グリッドの外のポップアップ。閉じている間は何も描かない)。 */}
        {filterPopover && FilterPopoverHost && filterPopoverViews ? (
          <FilterPopoverHost
            filterPopover={filterPopover}
            views={filterPopoverViews}
            rows={filterCandidateRows()}
            columnFilters={columnFilters()}
            globalFilterText={globalFilterText()}
            getFilterOptions={props.getFilterOptions as never}
            isServerSide={isServerSide()}
            dispatch={dispatch}
            renderFilterDateInput={props.renderFilterDateInput}
            popoverSlot={slots().popover}
            themeClassName={portalClassName()}
            localeTexts={localeTexts()}
            columnTitles={columnTitles()}
          />
        ) : null}
        {/* ツールパネル(グリッドの外のポップアップ。開いている間だけ描く)。タブを切り替えると中身を作り直す(タブの中の検索の
            文字などは戻る。React 版と同じ)。 */}
        {toolPanel && toolPanelViews ? (
          <Show when={toolPanel.activeTab()}>
            {(tab) => (
              <Show when={toolPanel.layout()}>
                {(layout) => (
                  <Show when={toolPanelViews()}>
                    {(views) => {
                      // 読み込んだ部品は変わらない(1 回読めば同じもの)ので、追わずに読む。
                      const { ToolPanel, FilterManagementPanel, ColumnChooserPanel, SortManagementPanel } = untrack(views);
                      return (
                        <ToolPanel
                          popoverSlot={slots().popover}
                          themeClassName={portalClassName()}
                          activeTab={tab()}
                          flashTick={toolPanel.flashTick()}
                          tabs={toolPanelTabs()}
                          layout={layout()}
                          panelRef={toolPanel.panelRef}
                          onSelectTab={toolPanel.open}
                          onRequestClose={toolPanel.close}
                          onPanelMove={toolPanel.move}
                        >
                          <Switch>
                            <Match when={tab() === 'filter'}>
                              <FilterManagementPanel
                                entries={filterManagement?.entries() ?? []}
                                addableColumns={filterManagement?.addableColumns() ?? []}
                                showGlobalFilterRow={showGlobalFilterRow()}
                                globalFilterText={globalFilterText()}
                                canFilter={columnFilterEnabled()}
                                onEditFilter={filterManagement?.jumpToColumnFilter ?? noop}
                                onAddFilter={filterManagement?.jumpToColumnFilter ?? noop}
                                onClearFilter={columnCommands.handleFilterManagerClearFilter}
                                onClearAllFilters={columnCommands.handleFilterManagerClearAll}
                                onClearGlobalFilter={columnCommands.handleFilterManagerClearGlobal}
                              />
                            </Match>
                            <Match when={tab() === 'columns'}>
                              <ColumnChooserPanel
                                items={columnChooserItems()}
                                canToggle={props.onColumnsChange !== undefined}
                                onToggleColumnVisibility={columnCommands.handleColumnChooserToggleVisibility}
                                onToggleColumnsVisibility={columnCommands.handleColumnChooserToggleColumnsVisibility}
                                clampDropIndex={clampColumnChooserDrop()}
                                onShowAllColumns={columnCommands.handleColumnChooserShowAll}
                                onHideAllColumns={columnCommands.handleColumnChooserHideAll}
                                onResetColumns={columnCommands.handleColumnChooserReset}
                                onReorderColumns={columnCommands.handleColumnChooserReorder}
                              />
                            </Match>
                            <Match when={tab() === 'sort'}>
                              <SortManagementPanel
                                entries={ui().sort}
                                columns={sortManagerColumns()}
                                canSort={enableSorting()}
                                onAddLevel={columnCommands.handleSortManagerAddLevel}
                                onChangeDirection={columnCommands.handleSortManagerChangeDirection}
                                onChangeColumn={columnCommands.handleSortManagerChangeColumn}
                                onRemoveLevel={columnCommands.handleSortManagerRemoveLevel}
                                onClearAll={columnCommands.handleSortManagerClearAll}
                                onMove={columnCommands.handleSortManagerMove}
                              />
                            </Match>
                          </Switch>
                        </ToolPanel>
                      );
                    }}
                  </Show>
                )}
              </Show>
            )}
          </Show>
        ) : null}
        {/* セル / 行番号の右クリックメニュー(グリッドの外のポップアップ)。 */}
        {contextMenu && contextMenuFeature ? (
          <Show when={contextMenuView()}>
            {(open) => (
              <contextMenuFeature.CellContextMenuPopover
                items={open().items}
                layout={open().layout}
                panelRef={contextMenu.panelRef}
                onRequestClose={contextMenu.close}
                ariaLabel={open().ariaLabel}
                themeClassName={portalClassName()}
                slots={slots()}
              />
            )}
          </Show>
        ) : null}
        {/* 追加(1.18.0 / 画面で書けるメモ): メモの画面(機能 cellNotes。開いている間だけ部品を読んで描く。グリッドの外のポップアップ)。 */}
        {cellNotesParts && noteEditor ? (
          <cellNotesParts.NoteEditorHost
            controller={noteEditor}
            snapshot={noteEditorSnapshot()}
            texts={localeTexts() as unknown as Parameters<typeof cellNotesParts.NoteEditorHost>[0]['texts']}
            prefetch={cellNotesActive()}
            themeClassName={portalClassName()}
            slots={slots()}
          />
        ) : null}
        {/* フィルハンドルの埋めたあとのメニュー / ドラッグ中の値のツールチップ(グリッドの外のポップアップ)。 */}
        {fill && fillHandleFeature ? (
          <fillHandleFeature.FillHandlePortals fill={fill} themeClassName={portalClassName()} />
        ) : null}
      </div>
      </GridPortalContext>
    </GridLocaleTextContext>
  );
  // ここまでに登録した描き終わった後の処理がすべて走ったら、待ち行列を閉じる(onSettled は登録した順に走る)。
  closeMountGateOnSettled(mountGate);
  return shellView;
}