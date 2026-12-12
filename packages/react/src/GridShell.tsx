// 注記(非依存化 ②〜本体分解 E-6): 旧 @tanstack/react-virtual 時代に Compiler 系 lint の解析対象外だった本ファイルは、
//   非依存化 ②で latest-ref イディオム(レンダー中の ref.current 参照 / 代入)16 件が表面化し file 単位で
//   react-hooks/refs・immutability・set-state-in-effect を無効化していました。本体分解 E-1〜E-6 でエンジン /
//   コントローラへ移設して全件解消したため、ディレクティブはすべて外しています(新規の latest-ref は増やさないこと)。
// 追加: 列フィルター UI 整備 + ソート/フィルター見た目強化を反映します。
import {
  useEffect,
  // 追加(audit V-05): アクティブセルの DOM id(aria-activedescendant)をグリッドごとに一意にします。
  useId,
  useMemo,
  useCallback,
  // 追加(11-B7): グローバルフィルタ評価の遅延化(Transition 化)に使います。
  useDeferredValue,
  useImperativeHandle,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type FocusEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent,
  type MouseEvent as ReactMouseEvent,
  // 追加(UP-1): 統合ツールパネルのタブ別コンテンツテーブルの型に使います。
  type ReactNode,
} from 'react';
// 追加(1.16.0 / セルの結合): 行のドラッグを始めるときは、結合を外した描画を先に済ませてから行の位置を控えます。
import { flushSync } from 'react-dom';
import { INERT_CELL_SPAN_INDEX } from '@ishibashi0112/spreadsheet-grid-core/internal/engine/features';

// 追加(UI CSS移行): 基底スタイル(トークン + .ssg-* クラス)を読み込みます(THEME-1 で未レイヤー化)。
import './styles.css';
import { cx } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/cx';
import { mergeStyles, resolveSlotProps } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/slotProps';
import { resolveGridHeightLayout } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/gridHeight';
import {
  useResolvedGridSlot,
  useResolvedGridSlots,
} from './hooks/useResolvedGridSlots';

import { useVirtualizerCore } from './hooks/useVirtualizerCore';
// 追加(本体分解 E-7): グリッドエンジン(リゾルバ / コマンド / 通知 / DOM コントローラ / store の束ね。React 非依存)。
import { createGridEngine } from '@ishibashi0112/spreadsheet-grid-core/internal/engine/createGridEngine';
import { useControllerLifecycle, useIsomorphicLayoutEffect, type ControllerLike } from './hooks/useController';
import type {
  HeaderFilterColumnInfo,
  HeaderFilterControllerArgs,
  HeaderFilterFieldPart,
  HeaderFilterGridTarget,
} from '@ishibashi0112/spreadsheet-grid-core/internal/controllers/headerFilterController';
import {
  findHeaderFilterFocusTarget,
  releaseHeaderFilterCaret,
} from '@ishibashi0112/spreadsheet-grid-core/internal/utils/headerFilterFocus';
import { createCellCommands, writeCellValueTo } from '@ishibashi0112/spreadsheet-grid-core/internal/engine/cellCommands';
import { GRID_DENSITY_DIMENSIONS } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/density';
import {
  isActiveCellRendered,
  placementRectInPane,
  resolveCellPlacement,
  resolveColumnHoverRect,
  resolvePaneBandRect,
  resolvePaneSegmentRects,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/cellPlacement';
import {
  GRID_POPUP_SELECTOR,
  createEscapeClaimController,
  isClearableSelection,
  isEscapeClaimedByGrid,
} from '@ishibashi0112/spreadsheet-grid-core/internal/controllers/escapeClaimController';
// 追加(G-2): IME オンのままの直接入力(imeDirectInput)の入力受けの属性名です。
// 変更(差し込み式 段階 2): 入力してよいセルの判定 / 編集の初期値の決定は機能セット(features.imeDirectInput)から。
import { IME_INPUT_ATTRIBUTE } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/domGuards';

import { gridActions } from '@ishibashi0112/spreadsheet-grid-core/internal/model/gridActions';
import {
  resolveChangeNavOrigin,
  resolveRowOffRemovedRow,
  shouldClearChangeNavMark,
  type ChangeTarget,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/changeNavigation';
import { isCopiedRangeCurrent } from '@ishibashi0112/spreadsheet-grid-core/internal/model/gridStore';
import {
  resolveExcelShortcuts,
  usesExcelShortcutCommands,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/excelShortcuts';
import { resolveFirstDataCell } from '@ishibashi0112/spreadsheet-grid-core/internal/controllers/keyboardController';
// 変更(Solid 版 段階 1-3): 展開行の開閉と、カードと Tab の順番(最終列 → その行のカード → 表の外。Shift+Tab は逆順)。
import { createDetailRowController } from '@ishibashi0112/spreadsheet-grid-core/internal/controllers/detailRowController';
import { createHistoryRowLocator, pageHistoryRowLocator } from '@ishibashi0112/spreadsheet-grid-core/internal/controllers/historyController';
import type { FindNavigateCause } from '@ishibashi0112/spreadsheet-grid-core/internal/controllers/findController';
import { findScopeParts, findScopeRowRuns } from '@ishibashi0112/spreadsheet-grid-core/internal/controllers/findController';
import { useGridStore, useGridViewState } from './hooks/useGridStore';
import { PopupContainerContext, PortalTokenSourceContext } from './hooks/usePortalTokens';
import {
  registerPopupContainer,
  resolvePopupContainer,
} from '@ishibashi0112/spreadsheet-grid-core/internal/utils/popupContainer';
import { GridLocaleTextContext, mergeFeatureLocaleDefaults } from './hooks/useGridLocaleText';
import { DetailToggleButton } from './view/DetailToggleButton';
import {
  buildSelectionSnapshot,
  getSelectionRanges,
} from '@ishibashi0112/spreadsheet-grid-core/internal/model/gridSelectors';
import SelectionOverlay, {
  type SelectionOverlayRect,
} from './SelectionOverlay';
// 変更(差し込み式 段階 2): 検索バー / ヒット分割は機能セット(features.find)から受け取ります。
// 追加(F-3): 条件付き書式(チップの解決。帯 / 背景色は GridBodyLayer 側)。
import ActiveCellOverlay, {
  type ActiveCellOverlayRect,
} from './ActiveCellOverlay';
import CellEditorLayer from './CellEditorLayer';
// 追加(13-A): 列メニュー(「⋮」+ 右クリック)の popover controller です。
import { useGridClipboardController } from './hooks/useGridClipboardController';
import { useGridBarContext } from './hooks/useGridBarContext';
import { createLocaleTextResolver, formatLocaleText, type FeatureLocaleText } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeText';
import type {
  DEFAULT_COLUMN_GROUPS_LOCALE_TEXT,
  DEFAULT_MULTI_RANGE_SELECTION_LOCALE_TEXT,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeTextFeatures';
// 追加(選択範囲の集計)
import { useGridEditController } from './hooks/useGridEditController';
import { createEditController } from '@ishibashi0112/spreadsheet-grid-core/internal/controllers/editController';
import { useGridHistoryController } from './hooks/useGridHistoryController';
import { useGridKeyboardInteractions } from './hooks/useGridKeyboardInteractions';
import { useGridPointerInteractions } from './hooks/useGridPointerInteractions';
import { useGridViewportSync } from './hooks/useGridViewportSync';
// 追加(TT-1): title 属性置き換えのカスタムツールチップ(data-ssg-tooltip 委譲)です。
import { useGridTooltip } from './hooks/useGridTooltip';
import {
  hideActiveCellTooltip,
  scheduleActiveCellTooltip,
} from '@ishibashi0112/spreadsheet-grid-core/internal/controllers/tooltipController';
// 追加(TH-DK-2): theme prop('light' | 'dark' | 'auto')の実効テーマ解決フックです。
import { useResolvedGridTheme } from './hooks/useResolvedGridTheme';
import { useResolvedGridMotion } from './hooks/useResolvedGridMotion';
import { MOTION_OFF_CLASS_NAME } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/motion';
import { isUrgentFilters } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/urgentFilters';
// 追加(1.15.0 / ページ送り): 選択の行をページの中の番号から通し番号へ(バーの番地と slotContext)。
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
  resolveSelectionBand,
  resolveSelectionBandSegments,
  resolveSelectionExtents,
  resolveRowRunsPaneRects,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/selectionOverlayGeometry';
// 変更(差し込み式 段階 2): ヘッダー D&D 列並べ替えは機能セット(features.columnReorder)から受け取ります(無ければ代役)。
// 変更(差し込み式 段階 2): 行ドラッグ並び替えは機能セット(features.rowDrag)から受け取ります(無ければ代役)。
// 変更(差し込み式 段階 5): フィルター(logic/filtering / filterSummary / dateFilterPresets / inferFilterType)を使う処理は
//   機能セット(features.filtering)へ移りました(ポップオーバー / 適用中フィルターの一覧 / チップバー)。
// 変更(10-C): 3ペインレイアウト構築用の helper / 型を追加インポートします。
// 変更理由: reorderColumnsByPane / buildGridPaneLayout を SpreadsheetGrid で使い、
//           PaneColumnEntry 型を各ペインの描画エントリ受け渡しに使うためです。
// 変更(10-D): Overlay / Editor をペイン別座標系で配置するための helper / 型を追加インポートします。
// 変更理由: SelectionOverlay / ActiveCellOverlay / CellEditorLayer を各ペイン内へ
//           ペインローカル座標で描画するため、論理列 index 範囲 → 各ペイン extent の
//           変換 helper（computePaneColumnExtents 等）が必要になりました。
// 変更(11-B4): paneLayout の一括構築(buildGridPaneLayout)をやめ、
//             ペイン別 useMemo 用の helper（splitOrderedColumnsByPane /
//             buildPaneWidthsKey / buildPaneGeometryFromWidthsKey）へ切り替えます。
// 変更理由: ライブリサイズ中は columnWidths が毎 pointermove で参照更新されるため、
//           一括 useMemo では 3 ペイン全ての entries 参照が毎回作り直され、
//           幅が変わっていない固定ペインの全行まで memo を突破していました。
//           ペインごとに「列ソース + そのペインの幅 join キー」だけへ依存を絞ることで、
//           中央列リサイズ中も固定ペインの renderEntries 参照を不変に保ちます。
import {
  buildColumnMeasurements,
  computeSinglePaneColumnExtent,
  // 追加(13-B3-1.5): 列の所属ペイン(pinned 由来)を columnChooserItems へ付与するために使います。
  getColumnPane,
  type PaneColumnEntry,
  type ColumnPane,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/geometry';
// 追加: データ投入時の列幅自動フィットの発火判定(純関数)です。
// 追加(13-B2-5): 列リセットの再構成純ロジック(幅 / 固定 / 表示 / 並び順の完全復元)です。
// 追加(scroll-space 仮想化): 縦ジオメトリのシーム(uniform window + pixel scaling)です。
//   1M 行で innerRowStyle.height がブラウザ要素高さ上限を超える機能ブロッカーを解消します。
import {
  MAX_BODY_PX,
  AUTO_HEIGHT_MAX_ROWS,
  // 追加(label-row ③.5): 縦固定の現在セクション判定で物理 scrollTop を論理へ換算します。
  physicalToLogicalScrollTop,
  resolvePageTargetRow,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/verticalGeometry';
import type { StickyTopInset } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/scrollTargets';
// 追加(detail ③): 展開行(Master/Detail)の純ロジック(トグル列キー / rowKey→view index 解決 / 選択帯分割)です。
import {
  DEFAULT_DETAIL_ROW_HEIGHT,
  DETAIL_TOGGLE_COLUMN_KEY,
  isControlColumnKey,
  isDetailRowExpandable,
  isInsideDetailCardOf,
  isSyntheticColumnKey,
  resolveFirstDataColIndex,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/detailRow';
// 追加(1.18.0 / 右クリックの標準の項目): メニューを開くときの項目(標準の項目の名前を広げる)。
import type { StandardContextMenuAvailability } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/contextMenuItems';
// 追加(1.18.0): 右クリックの標準の項目の部品の型・メモの画面の状態の型・メモの画面の名前に添えるセルの番地。
import type { StandardContextMenu } from '@ishibashi0112/spreadsheet-grid-core/internal/engine/standardContextMenu';
import type { NoteEditorSnapshot } from '@ishibashi0112/spreadsheet-grid-core/internal/controllers/noteEditorController';
import {
  createDataColumnNamer,
  createDataRowNumberer,
  formatGridCellLabel,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/gridBarSummary';
import { resolveDataRowNumber } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/labelRows';
// 変更(差し込み式 段階 5): ラベル行(見出し / 区切り行)の SSRM ラッパ / 縦スクロール固定の解決 / 部品は機能セット
//   (features.labelRow)から受け取ります。
import type { GridBodyLabelRowLayer } from './view/GridBodyLayer';
import type { GridStickyLabelEntry } from './view/GridStickyLabelLayer';
// 追加(row-drag ③): 行ドラッグ並び替えの純ロジック(ハンドル列キー / 配列移動 / ゲート判定)です。
import {
  ROW_DRAG_HANDLE_COLUMN_KEY,
  moveArrayItem,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/rowReorder';
// 追加(imperative API #1): CSV エクスポート / スクロール先算出の純ロジックです。
// 追加(行選択): チェックボックス行選択の純ロジックです。
import {
  createSelectedRowsInOrderCounter,
  getSelectAllState,
  resolveSelectAllState,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/rowSelection';
// 追加(state #1): 列状態 get/apply の純ロジックです(snapshot 組み立て / 外部入力の正規化)。
// 追加(state #2): onStateChange の発火可否判定(decideStateChangeEmit)も同モジュールから読みます。
// 追加(state v2): 列メタ(可視 / 順序 / ピン)の抽出 / 適用(extractColumnState / applyColumnState)。
// 変更(差し込み式 段階 2): 列幅自動調整のランナーは機能セット(features.columnAutosize)から受け取ります(無ければ代役)。
// 変更(差し込み式 段階 5): グローバルフィルタの時間分割(非ブロック)適用フックは機能セット(features.filtering)から受け取ります。
// 変更(差し込み式 段階 5): serverSide(SSRM)の RowModel を供給するフックは機能セット(features.serverSide)から受け取ります。
// 追加(grouping ②): 行グルーピングの純ロジック(ツリー構築 / 開閉適用 flatten / エンコード)です。
import type {
  CellCoord,
  CellRenderState,
  ColumnFilterValue,
  GridColumn,
  // 追加(1.8.0): 右クリックメニューの「変更を取り消す」の項目の型です。
  GridContextMenuItem,
  GridContextMenuTarget,
  // 追加(1.18.0): 右クリックの標準の項目の名前と、メニューを開くときの params。
  GridContextMenuItemName,
  GridContextMenuParams,
  // 追加(C1): auto-height 実測キャッシュのキー型です。
  GridRowKey,
  // 追加(detail ③): 展開行の描画コンテキスト / セルへ渡す detail コンテキスト型です。
  CellDetailContext,
  DetailRowRenderContext,
  // 追加(label-row ②): ラベル行の記述子 / スロット値の型です。
  GridLabelRow,
  GridSlotProps,
  // 追加(1.1.0 / 固定行): 固定行の位置('top' / 'bottom')。
  GridPinnedRowPosition,
  // 追加(DS-3-0): 行モデルのシーム契約型です(rowModel の構築に使います)。
  // 追加(記述子化): commit 経路で text/date/select/custom を記述子化する際の型です。
  // 追加(12-A): set フィルター値の構築に使います。
  // 追加(imperative API #1): ref ハンドルと関連型です。
  // 追加(行選択): 公開記述子と内部状態型です。
  RowSelectionModel,
  // 追加(imperative API: getExportData): scope 解決と整形済みデータ型に使います。
  // 追加(proposals ⑧): onScroll 通知パラメータの型です。
  SpreadsheetGridProps,
  // 追加(state #2): onStateChange の lastEmitted 保持 / snapshot 型に使います。
  // 追加(1.6.0 の実アプリの点検 G5-01): 列のグループの開閉に付いていく部品の型。
  GridUiState,
  // 追加(1.9.0 / ツリーデータ): 木の行の情報(rowModel.getTreeRow)。
  GridTreeRow,
  CellTreeContext,
  // 追加(1.13.0 / 範囲の飾り)
  GridRangeDecoration,
  GridPaginationContext,
} from './model/gridTypes';
import type { RangeDecorationFrame } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/rangeDecorations';
import { getCellValue, resolveCanEditCellContext } from '@ishibashi0112/spreadsheet-grid-core/internal/utils/permissions';
import { peekEditRow, resolveFirstEditableColIndex } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/newRow';
import { resolveColumnEditor } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/columnEditor';
import { isCheckboxChecked } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/checkboxEditor';
import { CheckboxCell } from './editors/CheckboxCell';
// 変更(lazy-popups): 列フィルターポップオーバーとツールパネル(+ 3 タブ)は別チャンクへ分けて遅延読み込みします
//   (view/lazyPopups。シェルから部品を静的に import しないこと = 初期チャンクへ戻ってしまう)。
import type { ToolPanelViews } from './view/lazyPopups';
// 追加(13-A): 列メニュー popover(列固定の切替 UI)です。
import DefaultGridBottomBar from './view/DefaultGridBottomBar';
import DefaultGridTopBar from './view/DefaultGridTopBar';
import { resolveGridSlot } from './view/gridBarHelpers';
import GridBodyLayer from './view/GridBodyLayer';
// 追加(detail ③): 展開行の帯 + カードを各ペインへ描くレイヤーです。
import GridDetailLayer from './view/GridDetailLayer';
import type { GridDetailLayerEntry } from './view/GridDetailLayer';
import GridHeaderRow, { type GridPaneKind } from './view/GridHeaderRow';
// 追加(合計行 3A): 下端に固定する合計行と、その集計(core)。
// 変更(差し込み式 段階 2): 描画部品と集計 / 表示の関数は機能セット(features.totalRow)から受け取ります。
import { EMPTY_TOTAL_ROW_CELLS } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/totalRow';
import type { AutosizeChipOf, AutosizeTotalRowText } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/columnAutosize';
// 変更(UP-1): フィルター管理 / 列の表示 / 並び替えの独立 3 パネルを統合ツールパネル
//   (ToolPanel + useToolPanelController)へ集約しました。旧 3 controller
//   (useColumnChooserController / useSortManagementController / useFilterManagementController)
//   は削除し、各 view はタブコンテンツ(フレームなし)として ToolPanel の children に入ります。
import type { ToolPanelTab } from './hooks/useToolPanelController';
import type { ToolPanelTabDescriptor } from './view/ToolPanel';
import type { ColumnChooserItem } from './view/ColumnChooserPanel';
import type { SortManagementColumn } from './view/SortManagementPanel';
// 変更(差し込み式 段階 5): フィルターチップバーは機能セット(features.filtering)から受け取ります(無ければ代役)。
// 変更(差し込み式 段階 2): スクロール位置インジケーターは機能セット(features.scrollHint)から受け取ります。
// 追加(バッチ②/コンテキストメニュー): 対象解決(純ロジック)/ controller / portal popover。
// 変更(差し込み式 段階 2): フィルハンドルの部品は機能セット(features.fillHandle)から受け取ります(無ければ代役)。
import type { ReactGridTypes } from './model/gridTypes';
// 追加(差し込み式 段階 2): シェルが受け取る機能セットの型です(無い機能の代役と警告は createSpreadsheetGrid 側)。
import type { GridShellFeatures } from './features/types';
import { CopyRangeOverlay as CutRangeOverlay } from './CopyRangeOverlay';
import { formatCellText } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/cellText';
import { describeMultiSelectColumnProblems } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/multiSelect';
// import ColumnChooserPanel, {
//   type ColumnChooserItem,
// } from './view/ColumnChooserPanel';

// 型だけの宣言です(利用側のバンドラが process.env.NODE_ENV を文字列へ置き換える。hooks/useUnregisteredFeatureWarnings と同じ)。
// 変更(英語対応): 開発時の警告は import.meta.env.DEV ではなくこれで判定します(import.meta.env.DEV はライブラリのビルド時に
//   false へ固定され、利用側の開発時にも警告が出ていなかった)。警告の文は日本語の行と英語の行の 2 行です。
declare const process: { env: { NODE_ENV?: string } };

// 追加(①-3): rows 未指定(serverSide 等)時の安定既定値です。参照同一を保ち、order パイプ
//   ライン / rowModel など既存 memo を不要に揺らさないよう module スコープで 1 つだけ持ちます。
//   never[] は任意の T[] に代入可能で、destructure 既定値として rows の型を T[] に保ちます。
const EMPTY_ROWS: never[] = [];
// 追加(作り直しの確認 lite-1): フィルターの機能が無い構成で見出しへ渡す、空の列フィルター(参照を保つ)。
const NO_HEADER_COLUMN_FILTERS: Record<string, never> = {};
// 追加(段階 2 DU-11): グルーピングしていないときのグループ元の列(参照を保つ)。
const EMPTY_GROUP_COLUMNS: never[] = [];
// 追加(1.17.0 / 見出しのフィルター欄): 欄の段が無いときの欄のある列(参照を安定させる)と、機能が無い構成のコントローラの代わり。
const EMPTY_HEADER_FILTER_COLUMNS: HeaderFilterColumnInfo[] = [];
const NOOP_HEADER_FILTER_CONTROLLER: ControllerLike<HeaderFilterControllerArgs> = { update: () => {} };
// 追加(1.18.0): 機能(cellNotes / standardContextMenu)が無い構成でコントローラの代わりにつなぐ何もしない口。
const NOOP_CONTROLLER: ControllerLike<unknown> = { update: () => {} };
// 追加(1.18.0 / 画面で書けるメモ): メモの機能が無いときの画面の状態(閉じたまま)。
const CLOSED_NOTE_EDITOR_SNAPSHOT: NoteEditorSnapshot = { target: null, layout: null };
const subscribeNothing = () => () => {};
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
const getClosedNoteEditorSnapshot = () => CLOSED_NOTE_EDITOR_SNAPSHOT;

// 追加(stage ②): serverSide query 構築/debounce 用の安定既定値・定数です。
//   clientSide では query を空に保ち(フックは inert)、参照同一で memo/effect を不要に揺らしません。

// 追加(B3): flex 非適用時(未計測 / flex 列なし)に返す共有の空 map です。参照同一性で
//   「flex 素通し(= effectiveColumnWidths は uiState.columnWidths そのまま)」を判定します。
// 追加(バッチ②): コンテキストメニュー closed 時に popover へ渡す空 items(参照不変)。
// 追加(detail ③): 展開行なし時の安定な空配列(参照同一で再計算を誘発しない)。
// 追加(#2): リサイズハンドルのダブルクリック判定しきい値です。native dblclick は pointerdown の
//   preventDefault でブラウザ差により抑止されることがあるため、時刻 + 位置で自前判定します
//   (native と同じ「短時間 + 近接位置」の 2 条件)。位置チェックは「リサイズ直後の再ドラッグ」を
//   ダブルクリックと誤検知しないために必要です(リサイズで境界が動けば位置差で弾けます)。
// query(filter/sort)変更をサーバへ送る前の debounce(ms)です。入力欄の即時反映とは別系統で、
//   キーストロークごとの再フェッチ(block 0 取り直し)を合体します。フック内の 120ms(レンジ要求
//   debounce)とは役割が異なり併存します。

// 追加: Grid 本体です。
// 追加(本体分解 E-1): 展開行トグル列(T1)のセル本体です。列定義自体は engine/columnLayout.ts が合成し、
//   フレームワーク依存のセル描画だけをここから渡します(モジュールレベルで参照安定)。
// 変更(英語対応): 読み上げの名前を文言(localeText)から読むため、ボタンを部品にしました。
// 変更(1.3.0 / 要望): ボタンは renderCellContent が描きます(読み上げの名前に行見出しと同じ番号を入れるため。番号は
//   ラベル行を数えないので、描く側の行の並びが要る)。列定義の renderCell は合成列の印として置くだけです。
const renderDetailToggleCell = () => null;

// 追加(1.0.2 / G-14): 開発時の警告を、グリッド 1 つにつき種類(id)ごとに 1 回だけ出します。
// 追加(1.13.0 / 範囲の飾り): 飾りが無いときの空の並び(参照を変えない)。
const EMPTY_RANGE_DECORATIONS: readonly GridRangeDecoration[] = [];
const EMPTY_DECORATION_FRAMES: readonly RangeDecorationFrame[] = [];
// 追加(1.13.0 のレビュー DB-5): 差分の段の入力の空の条件(参照を変えない = 削除の行の控えを使い回す)。
const EMPTY_DIFF_COLUMN_FILTERS: Record<string, never> = {};
const EMPTY_DIFF_SORT: never[] = [];

const warnOncePerGrid = (warned: Set<string>, id: string, message: string) => {
  if (warned.has(id)) {
    return;
  }
  warned.add(id);
  console.warn(message);
};

// 変更(差し込み式 段階 2): グリッド本体(旧 SpreadsheetGrid コンポーネントの中身)を、機能セット(features)を受け取る
//   hook にしました。公開コンポーネントは SpreadsheetGrid.tsx(全部入りの機能セットを渡す)で、ここは描画まで含めた
//   本体です。機能セットはモジュールの読み込み時に決まり描画のあいだ変わらない前提です(機能ごとの hook を
//   features から選んで呼ぶため、レンダー間で変えると hook の順番が崩れる)。一部の機能だけの構成は
//   createSpreadsheetGrid.tsx が代役を入れてそろえ、使われたのに無い機能の prop を開発時に警告します。
export function useGridShell<T extends object>({
  // 変更(①-3): rows に安定既定値(EMPTY_ROWS)を当てます。rows が optional でも全 consumer は
  //   従来どおり T[] を見ます(serverSide 時は dataSource を使い rows は空のまま)。
  rows: rowsProp = EMPTY_ROWS,
  // 追加(①-3): serverSide データ供給口。指定時に serverSide モードへ分岐します(rows と排他)。
  dataSource,
  // 追加(stage ③): serverSide ソフトリフレッシュ用トークン。値を増やすと query 不変のまま
  //   キャッシュ破棄+可視レンジ取り直し(スクロール保持)。フックへ refreshToken として渡します。
  serverSideRefreshToken,
  // 追加(1.5.0): 取り直しの間の見せ方('keep' = 新しい行が届くまで前の行を薄く見せる)。フックへ refetch として渡します。
  serverSideRefetch,
  // 追加(1.15.0): 読み込み中の表示(行が無ければ骨組みの行、行があれば薄くする面と動く線。編集は止める)。
  loading = false,
  // 追加(1.15.0 / ページ送り): 見た目の行を pageSize ごとに区切る(機能 pagination)と、ページが変わったときの通知。
  pagination,
  onPageChange,
  // 追加(batch 9): getRows 失敗の外部通知です(内蔵エラーバーとは独立)。フックへ渡します。
  onServerSideLoadError,
  onServerSideWriteError,
  columns: columnsProp,
  onRowsChange,
  onColumnsChange,
  rowKeyGetter,
  // 追加(proposals ⑪): コピー / CSV / getExportData の対象行フィルタです。
  isRowExportable,
  createRow,
  createOverflowColumn,
  // 追加(1.1.0 / AP-09): 貼り付けで書かなかったセルの通知。
  onPasteSkipped,
  // 追加(1.2.0 / A-08): 1 セルのコピーで選んだ範囲を埋めるか(既定 true は clipboardController が持つ)。
  pasteFillsSelection,
  // 追加(1.19.0 / 複数の範囲): Ctrl / ⌘ で範囲を足せる(機能 multiRangeSelection。範囲の選択 enableRangeSelection も要る)。
  multiRangeSelection,
  // 追加(1.12.0 / 書式つきコピー): 'rich' = TSV と一緒に text/html の表も(機能 richCopy)。copyHeaders = 見出しの行(本体)。
  copyFormat,
  copyHeaders,
  // 追加(1.10.0 / Excel のキー): 既定(省略)は切り取りだけ。
  excelShortcuts,
  // 追加(1.10.0 / 入力行): 表の最後に空の入力行を出す(既定 false = opt-in)。
  newRow,
  // 変更(THEME-2): rowHeight / headerHeight の既定は density プリセットから解決します(本体冒頭)。
  rowHeight: rowHeightProp,
  autoHeight = false,
  estimateRowHeight,
  // 追加(段階 2 DU-32): 背の高い行での縦の揃え(列の verticalAlign が優先)。
  verticalAlign,
  headerHeight: headerHeightProp,
  density = 'standard',
  theme = 'light',
  // 追加(motion-0): モーションの有効化('auto' = prefers-reduced-motion を尊重)。
  motion = 'auto',
  // 追加(1.1.0 / AP-07): ポップアップを描く場所('auto' = グリッドを囲むダイアログの中、無ければ body)。
  popupContainer = 'auto',
  // 追加(motion-3 / M-4・M-5): 行の並び替えアニメ(既定 true。auto-height / serverSide では自動 OFF)。
  animateRows = true,
  // 追加(motion-4 / M-3): コピー範囲の動く点線(既定 true)。
  showCopyRange = true,
  // 追加(motion-5 / M-6): ホバーの強調範囲('row' = 従来 / 'cross' = クロスヘア)。
  hoverHighlight = 'row',
  // 追加(motion-6 / M-2): 変更セルのフラッシュ + 数値トゥイーン(既定 false。clientSide 専用)。
  highlightChanges = false,
  // 追加(motion-7 / M-9): SSRM 書き戻しのセル単位の保存状態(既定 true)。
  showSaveStatus = true,
  // 追加(motion-8 / M-11): 行ドラッグの表示方式('ghost' = 従来 / 'live' = 周りの行が退避)。
  rowDragMotion = 'ghost',
  // 追加(motion-9 / M-12): 列ドラッグの表示方式('ghost' = 従来 / 'live' = 周りの列が退避)。
  columnDragMotion = 'ghost',
  // 追加(F-2): セル内検索(既定 無効)。
  find = false,
  onFindChange,
  rowHeaderWidth = 56,
  // 追加: グリッド高さの外部制御。height で明示高さ、maxHeight でスクロール領域の上限。
  //   '%' を含む height はバー込みのグリッド全体を親へ追従させます(fill-height。logic/gridHeight)。
  //   両者未指定時は CSS 既定(.ssg-scroll-container max-height:480px)に委ねます。
  height,
  maxHeight,
  readOnly = false,
  // 追加(THEME-3): readonly セルの組み込み淡色表示の opt-in(既定 false = 色変化なし)。
  dimReadOnlyCells = false,
  // 変更(SSRM 書き戻し): 生 prop は canEditCellProp として受け、serverSide の書き戻し可否と
  //   合成した canEditCell を下(serverSide フック直後)で再定義します(下流の consumer は従来名のまま)。
  canEditCell: canEditCellProp,
  // 追加(undo/redo): 編集の取り消し/やり直しです(既定 on)。clientSide + onRowsChange 時のみ実効。
  enableUndoRedo = true,
  // 追加(clear opt-out): Delete / Backspace の選択セル値クリアです(既定 on = 現行どおり)。
  enableClearOnDelete = true,
  // 追加(enter-move ②): 組み込みエディタの Enter 確定後の移動先です(既定 'down' = 従来どおり)。
  editorEnterMove = 'down',
  // 追加(G-2): IME オンのままの直接入力です(既定 false = opt-in)。
  imeDirectInput = false,
  undoHistoryLimit = 100,
  onUndoRedoStateChange,
  // 追加(1.8.0): 変更の追跡(既定 false = opt-in)。
  trackChanges = false,
  // 追加(1.13.0 / 範囲の飾り)
  rangeDecorations,
  onChangesChange,
  enableRangeSelection = true,
  // ── 追加(行選択): チェックボックス行選択(既定 false=完全無効) ──
  enableRowSelection = false,
  rowSelectionMode = 'multiple',
  // enableSelectAllRows は既定を後段で解決します(enableRowSelection && multiple)。
  enableSelectAllRows: enableSelectAllRowsProp,
  rowSelection: rowSelectionProp,
  selectedRowKeys: selectedRowKeysProp,
  onRowSelectionChange,
  enableGlobalFilter = true,
  // 追加(1.1.0 / AP-08): グローバルフィルターが照らし合わせる文字(既定 'value' = 値の文字)。
  globalFilterMatch = 'value',
  enableColumnFilter = true,
  // 追加(date-input): dateSet 条件の日付入力を利用側コンポーネントへ差し替えるスロットです。
  renderFilterDateInput,
  // 追加(async-options): set / select / 複合列の候補を非同期に供給するコールバック(任意)。
  getFilterOptions,
  enableSorting = true,
  // 追加(manual-mode): 絞り込み / 並べ替えをグリッドで行わない(UI と状態通知はそのまま)。既定 false。
  manualFiltering = false,
  manualSorting = false,
  // 追加(①): 列リサイズのグリッド既定(既定 true=現行挙動)。列の resizable で個別上書き可。
  enableColumnResize = true,
  // 追加: データ投入時に全列幅を内容へ自動フィットさせるモード(既定 false)。
  //   詳細は gridTypes の AutoSizeColumnsMode。列個別の除外は列の suppressAutoSize で行います。
  autoSizeColumns = false,
  // 追加: セル省略(…)時にホバーで全文ツールチップを表示(既定 false)。既定テキストセルのみ対象。
  showCellOverflowTooltip = false,
  // 追加(validation 表示制御): invalid マークの表示可否(既定 true=現行の常時表示)。
  //   false でマーク非表示 + 可視セルの validate 評価スキップ。getInvalidCells / reject は不変。
  showValidationMarks = true,
  // 追加(UI hover): 行ホバー(既定 true) / 列ヘッダーホバー(既定 true)。
  enableRowHover = true,
  enableColumnHeaderHover = true,
  // 追加(proposals ⑩): 行ホバーの controlled 値と変更通知です(optionally controlled)。
  hoveredRowIndex: hoveredRowIndexProp,
  onHoveredRowChange,
  // 追加(G-1): セル操作の通知(データセルのクリック / ダブルクリック / アクティブセルの変化)。
  onCellClick,
  onCellDoubleClick,
  onActiveCellChange,
  // 追加(13-A): 列メニュー(「⋮」+ 右クリック)の有効化フラグです(既定 true)。
  enableColumnMenu = true,
  // 追加(12-B): 0 行時の空状態テキストです(AG Grid のオーバーレイ相当)。
  // 変更(英語対応): 未指定は文言(localeText の noMatchingRows / noRows)。
  noMatchingRowsText,
  noRowsText,
  // 追加(audit V-05): 表(role="grid")のアクセシブル名。
  ariaLabel,
  // 追加: top/bottom バーの表示有無です(既定 true)。false で当該バーを一切描画しません
  //   (renderTopBar / renderBottomBar / enableGlobalFilter より優先のマスタースイッチ)。
  showTopBar = true,
  showBottomBar = true,
  // 追加: 既定トップバーの内訳(summary chips / グローバルフィルター入力)の表示有無です(既定 true)。
  //   renderTopBar 未指定時のみ効きます。フィルター入力は enableGlobalFilter=true が前提です。
  showTopBarSummary = true,
  showTopBarFilter = true,
  // 追加: 既定トップバーのグローバルフィルター入力の placeholder / 左アイコンです。
  //   既定はバー側(DefaultGridTopBar)で解決します(placeholder='グローバルフィルター'・icon=検索)。
  globalFilterPlaceholder,
  globalFilterIcon,
  // 追加(段階 2 DU-18): 文言(今は上部 / 下部バー)。既定は日本語。
  localeText,
  // 追加: 各バーの Rows / Columns 件数 chips セットの表示有無です(既定 true)。
  //   トップは showTopBarSummary=true のとき内側で効き、ボトムは左側の件数グループを制御します。
  showTopBarCounts = true,
  showBottomBarCounts = true,
  // 追加(選択範囲の集計): 2 セル以上を選んだときの平均 / データの個数 / 合計(既定 true)。
  showSelectionAggregates = true,
  // 追加(FM-2): フィルターチップバー(適用中の列フィルターの常時表示)。既定 false(opt-in)。
  showFilterChipBar = false,
  renderTopBar,
  renderBottomBar,
  className,
  // 追加(slot-props): ルート要素のインライン style(classNames.root の style と合成、こちらが後勝ち)。
  style,
  // 追加(UI CSS移行): パーツ別の追加 className スロット。
  classNames,
  // 追加(UI CSS移行): 行ごとの条件付き className。
  getRowClassName,
  // 追加(detail ②): 展開行(Master/Detail)。未指定なら機能は完全に休眠します。
  detailRow,
  onExpandedDetailRowKeysChange,
  // 追加(label-row ②): ラベル行(見出し / 区切り行)。未指定なら機能は完全に休眠します。
  labelRow,
  // 追加(合計行 3A): 表の下端に固定する合計行。未指定 / false なら機能は完全に休眠します。
  totalRow,
  // 追加(1.1.0 / 固定行): 表の上下に固定する行(表示だけ)。未指定 / 空なら機能は完全に休眠します。
  pinnedTopRows,
  pinnedBottomRows,
  // 追加(1.2.0 / RV3-要望): 下の固定行を合計行の上(既定)か下か。
  pinnedBottomRowsPlacement = 'aboveTotal',
  // 追加(1.6.0 / 列見出しの多段化): 列のグループ(多段の列見出し)。
  columnGroups: columnGroupsProp,
  columnGroupHeaderHeight: columnGroupHeaderHeightProp,
  onColumnGroupOpenChange,
  // 追加(1.17.0 / 見出しのフィルター欄と 2 つの条件)。
  headerFilters,
  headerFilterHeight: headerFilterHeightProp,
  filterConditions,
  // 追加(1.9.0 / ツリーデータ): 平らな rows と親の行のキーから作る開閉できる階層の表。
  treeData,
  onTreeRowOpenChange,
  // 追加(フィルハンドル 1A): 選択範囲の右下の四角を引いて埋める。未指定 / false なら機能は完全に休眠します。
  fillHandle,
  // 追加(row-drag ③): 行ドラッグ並び替え(既定 OFF)。
  enableRowDrag = false,
  isRowDraggable,
  onRowMove,
  // 追加(1.2.0 / E-07): 行ドラッグで落とせるか。
  canDropRow,
  // 追加(バッチ②/コンテキストメニュー): 有効化フラグ(既定 false=OFF)+ 項目供給 / 開通知。
  //   他機能の enable* と同じく既定無効。true かつ getContextMenuItems 指定時のみ発火します。
  enableContextMenu = false,
  getContextMenuItems,
  onContextMenuOpen,
  // 追加(1.18.0 / 画面で書けるメモ): 利用者が画面で書くセルのメモ(機能 cellNotes)と、書いたときの通知。
  cellNotes: cellNotesProp,
  onCellNotesChange,
  // 追加(scrollHint): スクロール位置インジケーターです(既定 undefined = 完全無効)。
  scrollHint,
  // 追加(imperative API #1): React 19 の ref-as-prop。命令的ハンドルを受け取ります。
  ref,
  // 追加(state #2): 永続スライス変化の通知口(保存タイミング signal)。発火規約は型定義のコメント参照。
  onStateChange,
  initialState,
  // 追加(1.2.0 / H-04): 行グルーピングの列と折りたたんだグループを状態に入れるか。
  includeGroupingInState = false,
  // 追加(1.2.0 / B-04): 並びが変わったときにアクティブセルを行に付いていかせるか。
  activeCellFollows,
  // 追加(change-callbacks): フィルター / ソートのスライス単位の変更通知。
  onFiltersChange,
  onSortChange,
  // 追加(proposals ⑧): スクロール位置の変化通知です(rAF 間引き・source 付き)。
  onScroll,
}: SpreadsheetGridProps<T>,
  features: GridShellFeatures,
) {
  // 変更(proposals ②): rows / columns は readonly 配列も受け付けます。グリッドは入力配列を
  //   破壊的に変更しない設計(編集は onRowsChange / onColumnsChange が新配列を返す)のため、
  //   内部の既存シグネチャ(mutable T[])へはこの境界で 1 回だけ型を絞って渡します
  //   (実行時コピーはせず、参照同一性・memo 化はすべて従来どおり)。
  // 修正(audit RD-8): dataSource(serverSide)指定時は rows を空配列として扱います(ドキュメントどおり「無視」。
  //   併用時に clientSide のフィルター / ソート / 候補収集が使われない rows に対して空走していた)。
  const rows = (dataSource != null ? EMPTY_ROWS : rowsProp) as T[];
  const columns = columnsProp as GridColumn<T>[];

  // 追加(段階 2 DU-18): 文言を既定と合わせます(中身が同じなら同じ参照 = localeText={{ … }} をその場で書いても要約を作り直さない)。
  // 変更(英語対応): グリッドのすべての文言になったので、機能の hook より前で解決し、部品へは context で渡します。
  // 変更(英語対応): 既定は本体の既定に、機能セットの機能の文言の既定(機能の localeText)を重ねたもの。
  const [resolveLocaleText] = useState(() => createLocaleTextResolver(mergeFeatureLocaleDefaults(features)));
  const localeTexts = useMemo(() => resolveLocaleText(localeText), [resolveLocaleText, localeText]);
  // 追加(1.19.0 / 複数の範囲): 範囲を足せる表か(prop・機能・範囲の選択)。足せない表では足した範囲は作られません。
  const multiRangeParts = features.multiRangeSelection;
  const multiRangeActive = multiRangeSelection === true && multiRangeParts !== undefined && enableRangeSelection;

  // 追加(THEME-2): density プリセットの既定寸法を解決します(明示 prop が常に優先)。
  //   変更(Solid 版 段階 0-4): 表は core logic/density の GRID_DENSITY_DIMENSIONS(Solid 版と共用)。
  const rowHeight = rowHeightProp ?? GRID_DENSITY_DIMENSIONS[density].rowHeight;
  // 変更(1.1.0 / 固定行): 列見出しの行の高さ。上の固定行があるときは、本体の上端(headerHeight)= 列見出し + 上の固定行
  //   (下の合計行の後で決める)。列見出しの行そのものの高さが要るところ(GridHeaderRow ほか)はこちら。
  const columnHeaderHeight = headerHeightProp ?? GRID_DENSITY_DIMENSIONS[density].headerHeight;

  // 追加(scrollHint): スクロール位置インジケーターのオプション解決です。
  //   null = 完全無効(オーバーレイ自体を描画しない)。boolean / オブジェクトの両形を吸収します。
  // 変更(差し込み式 段階 2): 解決と描画部品は機能セット(features.scrollHint)から。無い構成では常に null(無効)。
  const resolveScrollHint = features.scrollHint?.resolveScrollHintOptions;
  const ScrollHint = features.scrollHint?.ScrollHint;
  const resolvedScrollHint = useMemo(
    () => (resolveScrollHint ? resolveScrollHint<T, ReactGridTypes>(scrollHint) : null),
    [resolveScrollHint, scrollHint],
  );

  // ── refs ──────────────────────────────────────────────
  const gridRootRef = useRef<HTMLDivElement | null>(null);
  // 追加(1.1.0 / 2026-11-09 実アプリの総点検 AP-07): ポップアップを描く場所を決める関数です(core utils/popupContainer)。
  //   React のポップアップは PopupContainerContext から開いている間の描画ごとに呼び、ツールチップとドラッグのゴースト
  //   (core の命令的な要素)は表の要素の登録から引きます。
  const getPopupContainer = useCallback(
    () => resolvePopupContainer(gridRootRef.current, popupContainer),
    [popupContainer],
  );
  useIsomorphicLayoutEffect(() => {
    const shell = gridRootRef.current;
    return registerPopupContainer([shell, shell?.closest('.ssg-root')], getPopupContainer);
  }, [getPopupContainer]);
  const pointerClientRef = useRef<{ x: number; y: number } | null>(null);
  const autoScrollFrameRef = useRef<number | null>(null);
  const bodyScrollRef = useRef<HTMLDivElement | null>(null);
  const editorActionGuardRef = useRef(false);

  // 追加(10-G): 縦横ともにネイティブスクロールする「共有スクロールコンテナ」の ref です。
  // 変更理由: 中央ペインだけをネイティブスクロールさせ、左右固定ペインを JS の transform で
  //           追従させる方式では、コンポジタ(中央)とメインスレッド(固定)が同一フレームで
  //           一致せず、固定列がチカチカ（ティアリング）します。縦横スクロールを 1 つの要素へ
  //           集約し、固定列は position: sticky で横方向だけ留めることで、全ペインが同一
  //           ネイティブスクロールで動き、ズレが原理的に発生しなくなります。
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  // 追加(段階 2 C-N2): 表の直後の目印(展開行があるときだけ描く)。表の外へ出す Tab の既定動作の起点にし、表の後ろから
  //   Shift+Tab で戻ってきたときはアクティブセルの行のカード(無ければシェル)へ移します。
  const tableExitRef = useRef<HTMLSpanElement | null>(null);

  // 追加(10-B): 左固定ペインの要素 ref です（clientX のペイン判定に使います）。
  const leftPaneScrollRef = useRef<HTMLDivElement | null>(null);
  // 追加(10-B): 右固定ペインの要素 ref です（clientX のペイン判定に使います）。
  const rightPaneScrollRef = useRef<HTMLDivElement | null>(null);

  // ── local state ───────────────────────────────────────
  // 変更(11-B6): editorValue(毎キーストロークで更新されるドラフト state)を廃止し、
  //   「編集開始時の初期値」だけを持つ editorInitialValue へ置き換えます。
  // 変更理由: 旧実装はドラフトを SpreadsheetGrid の state として持ち、
  //   CellEditorLayer×3 ペインへ value/onChange を渡していたため、編集中の
  //   毎キーストロークで親全体（3 ペインのヘッダー/ボディ含む）が再レンダーして
  //   いました。ドラフトを CellEditorLayer ローカル state へ移すことで、
  //   タイピング中は editor の input だけが更新されます。
  //   本 state が更新されるのは編集開始時のみで、同一イベント内の
  //   dispatch(startEdit) と React が自動バッチするため、編集開始時の
  //   親レンダー回数は従来どおり 1 回です。
  //   変更(作り直しの確認 N-1): 初期値は store の view スライス(editorInitialValue)へ移しました(下の
  //   useGridViewState)。React の state だと、イベントの外から startEditing() を呼んだときに編集中のセル
  //   (store)だけが先に描かれ、エディタが 1 つ前の初期値で開いていたためです。


  // ── columns ───────────────────────────────────────────
  // 追加(grouping ③): 行グルーピングの列解決です。rowGroup 列(columns 出現順 = 階層順)と
  //   aggFunc 列は「全列定義」から導出します(visible の影響を受けません)。
  //   グルーピングは clientSide 限定です(SSRM は v1 対象外。stage 側の開発時警告参照)。
  // 変更(本体分解 E-1): 合成列の注入 / 可視列 / ペイン順の解決は engine/columnLayout.ts(React 非依存)へ
  //   移設しました。展開行トグル列のセル本体(JSX)だけを描画側から渡します。
  const detailToggleColumnActive =
    detailRow != null && detailRow.showToggleColumn !== false;
  // 変更(本体分解 E-7): リゾルバ / コマンド群 / 通知 / DOM コントローラ / 外部 store は engine/createGridEngine.ts が
  //   1 インスタンスとして生成します(React 非依存)。本シェルはレンダーごとにリゾルバへ入力を渡し、各コントローラへは
  //   useControllerLifecycle(update / dispose)で接続します。初期 store 状態(初回 visibleColumns)もエンジン側で作ります。
  const [engine] = useState(() =>
    createGridEngine<T>({
      features,
      // 追加(段階 2 DU-12): 状態の初期値(マウント時だけ使う)。
      initialState,
      columnInputs: {
        columns,
        isServerSide: dataSource != null,
        enableRowDrag,
        hasRowsChange: onRowsChange != null,
        detailToggleColumnActive,
        renderDetailToggleCell: renderDetailToggleCell as NonNullable<
          GridColumn<T>['renderCell']
        >,
      },
      serverSide: {
        isServerSide: dataSource != null,
        enableGlobalFilter,
        enableColumnFilter,
        enableSorting,
      },
    }),
  );

  const resolvedRowKeyGetter = useMemo(
    () => rowKeyGetter ?? ((_row: T, index: number) => index),
    [rowKeyGetter],
  );

  // ── serverSide(SSRM)モード分岐(①-3 / stage ②) ───────────
  // dataSource 指定で serverSide モードへ切り替えます。clientSide(dataSource 不在)は従来
  //   経路を一切変えません(以降の各 consumer は rowModel シーム越しで透過に動きます)。
  const isServerSide = dataSource != null;
  // ── 追加(1.8.0): 変更の追跡(trackChanges)──
  //   実体は engine.changeTracker(core controllers/changeTracker)。グリッドの変更は履歴のコントローラが onGridRowsChange で
  //   知らせ(元に戻す / やり直す・applyRows も)、外からの rows の差し替えは控えません。clientSide + onRowsChange + rowKeyGetter
  //   のときだけ効きます(行のキーで追うため。serverSide は 1.8.0 では対象外)。機能セットに無ければ代役(何も控えない)。
  const changeTrackingParts = features.changeTracking;
  // 変更(1.10.0): trackChanges はオブジェクトでも書ける({ rows: true } で行の追加と削除も追う。{} は true と同じ)。
  const trackChangesOn = trackChanges === true || (typeof trackChanges === 'object' && trackChanges !== null);
  const trackChangesOptions = typeof trackChanges === 'object' && trackChanges !== null ? trackChanges : null;
  // 追加(1.13.0 / 差分の表示): baseline を渡すと、比べる相手が baseline になります(機能 diffView が要る)。baseline と比べる
  //   ときは onRowsChange が無くても効きます(見比べるだけの表)。
  const diffViewParts = features.diffView;
  const diffBaseline = trackChangesOptions?.baseline;
  const diffRequested = diffBaseline !== undefined && diffViewParts !== undefined;
  const changeTrackingActive =
    trackChangesOn &&
    changeTrackingParts !== undefined &&
    !isServerSide &&
    rowKeyGetter !== undefined &&
    (onRowsChange != null || diffRequested);
  const diffActive = changeTrackingActive && diffRequested;
  // 変更(1.13.0): baseline と比べるときは行の追加と削除もいつも追います(キーの比較で決まる)。
  const trackRowChanges = changeTrackingActive && (trackChangesOptions?.rows === true || diffActive);
  const diffShowOriginal = diffActive && trackChangesOptions?.showOriginal === true;
  const changeTracker = engine.changeTracker;
  // 追加(1.13.0): 変更の追跡の件数と版(差分の表示では行の並びの段が比べた結果を読むので、行の並びより前で購読します)。
  const changeSnapshot = useSyncExternalStore(changeTracker.subscribe, changeTracker.getSnapshot, changeTracker.getSnapshot);
  const hasRowKeyGetter = rowKeyGetter !== undefined;
  const hasOnRowsChange = onRowsChange != null;
  // 変更(1.8.0 の実アプリでの点検 C1-06): onRowsChange が無いときも警告し、グリッド 1 つにつき種類ごとに 1 回だけ出します
  //   (StrictMode の effect の 2 回目で同じ警告を出さない)。
  const trackChangesWarnedRef = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (process.env.NODE_ENV === 'production' || !trackChangesOn || changeTrackingParts === undefined) {
      return;
    }
    trackChangesWarnedRef.current ??= new Set();
    if (isServerSide) {
      warnOncePerGrid(
        trackChangesWarnedRef.current,
        'trackChangesServerSide',
        '[SpreadsheetGrid] trackChanges は serverSide(dataSource)では使えません(印も getChanges() も出ません)。\n' +
          '[SpreadsheetGrid] trackChanges does not work with serverSide (dataSource). No marks are shown and getChanges() is empty.',
      );
    } else if (!hasRowKeyGetter) {
      warnOncePerGrid(
        trackChangesWarnedRef.current,
        'trackChangesRowKeyGetter',
        '[SpreadsheetGrid] trackChanges には rowKeyGetter が要ります(行のキーで変更を追うため。指定するまで何もしません)。\n' +
          '[SpreadsheetGrid] trackChanges needs rowKeyGetter (changes are tracked by row key). It does nothing until you set it.',
      );
    } else if (!hasOnRowsChange && !diffRequested) {
      warnOncePerGrid(
        trackChangesWarnedRef.current,
        'trackChangesOnRowsChange',
        '[SpreadsheetGrid] trackChanges には onRowsChange が要ります(グリッドで直した行を受け取るため。指定するまで何もしません)。\n' +
          '[SpreadsheetGrid] trackChanges needs onRowsChange (to receive the rows edited in the grid). It does nothing until you set it.',
      );
    }
  }, [trackChangesOn, changeTrackingParts, isServerSide, hasRowKeyGetter, hasOnRowsChange, diffRequested]);
  // ── 追加(1.18.0): 画面で書けるメモ(cellNotes / onCellNotesChange)──
  //   機能セットに cellNotes があり、cellNotes か onCellNotesChange を渡し、rowKeyGetter があるときだけ効きます(メモは行のキー ×
  //   列のキーで持つため)。機能セットは作った後に変わらないので、無い構成では作りません。表(行のキー × 列のキー)は描く途中に
  //   今の props から求めます(配列が変わったときだけ作り直す)。
  const cellNotesParts = features.cellNotes;
  const [cellNotesController] = useState(() => cellNotesParts?.createCellNotesController<T>() ?? null);
  const cellNotesWanted = cellNotesProp !== undefined || onCellNotesChange !== undefined;
  const cellNotesActive = cellNotesController !== null && cellNotesWanted && hasRowKeyGetter;
  const cellNoteIndex = cellNotesController?.resolveIndex(cellNotesActive, cellNotesProp);
  const cellNotesWarnedRef = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (process.env.NODE_ENV === 'production' || cellNotesParts === undefined || !cellNotesWanted || hasRowKeyGetter) {
      return;
    }
    cellNotesWarnedRef.current ??= new Set();
    warnOncePerGrid(
      cellNotesWarnedRef.current,
      'cellNotesRowKeyGetter',
      '[SpreadsheetGrid] cellNotes には rowKeyGetter が要ります(メモを行のキーで持つため。指定するまでメモは出ません)。\n' +
        '[SpreadsheetGrid] cellNotes needs rowKeyGetter (notes are kept by row key). No notes are shown until you set it.',
    );
  }, [cellNotesParts, cellNotesWanted, hasRowKeyGetter]);
  // ── 追加(1.9.0): ツリーデータ(treeData)──
  //   rows は平らなまま、treeData.getParentKey が返す親の行のキーで木にします(行の並びの段 = core engine/rowPipeline のツリーの段)。
  //   clientSide + rowKeyGetter のときだけ効き(親を行のキーで探すため)、行グルーピング・ラベル行・行ドラッグより優先します
  //   (それらは効かない)。機能セットに無ければ効きません(開発時に警告)。
  const treeDataParts = features.treeData;
  const treeDataActive = treeData != null && treeDataParts !== undefined && !isServerSide && hasRowKeyGetter;
  const treeGetParentKey = treeData?.getParentKey;
  const treeColumnKey = treeDataActive ? treeData?.column : undefined;
  const treeDefaultOpenDepth = treeData?.defaultOpenDepth ?? 'all';
  const treeDataGiven = treeData != null;
  const treeHasRowGroup = treeDataGiven && columns.some((column) => column.rowGroup === true);
  const treeHasLabelRow = treeDataGiven && labelRow?.isLabelRow != null;
  // 追加(1.9.0 の点検 T4-02 / T5-07): treeData.column の列が columns にあるか(無ければ開発時に警告)。
  const treeColumnGiven = treeData?.column;
  const treeHasColumn = !treeDataGiven || columns.some((column) => column.key === treeColumnGiven);
  const treeDataWarnedRef = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (process.env.NODE_ENV === 'production' || !treeDataGiven || treeDataParts === undefined) {
      return;
    }
    treeDataWarnedRef.current ??= new Set();
    const problems = treeDataParts.resolveTreeDataProblems({
      isServerSide,
      hasRowKeyGetter,
      hasRowGroup: treeHasRowGroup,
      hasLabelRow: treeHasLabelRow,
      hasRowDrag: enableRowDrag,
      hasTreeColumn: treeHasColumn,
    });
    for (const problem of problems) {
      warnOncePerGrid(
        treeDataWarnedRef.current,
        `treeData:${problem}`,
        treeDataParts.describeTreeDataProblem(problem, treeColumnGiven),
      );
    }
  }, [
    treeDataGiven,
    treeDataParts,
    isServerSide,
    hasRowKeyGetter,
    treeHasRowGroup,
    treeHasLabelRow,
    enableRowDrag,
    treeHasColumn,
    treeColumnGiven,
  ]);
  // 追加(1.16.0 / セルの結合): serverSide では結ばないことを開発時に 1 回警告します。木の列に書いた結合も(実アプリの点検 CS3-04)。
  const cellSpanWarnedRef = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (process.env.NODE_ENV === 'production') {
      return;
    }
    const warnings = engine.cellSpan.warnings({ isServerSide, columns, treeColumnKey });
    if (warnings.length === 0) {
      return;
    }
    cellSpanWarnedRef.current ??= new Set();
    for (const warning of warnings) {
      warnOncePerGrid(cellSpanWarnedRef.current, warning.id, warning.message);
    }
  }, [engine, isServerSide, columns, treeColumnKey]);
  // 追加(1.11.0 / 複数選択): 複数選択の列でこの版では効かない書き方(allowFreeText / fillRow / rowGroup)を開発時に 1 回ずつ警告します。
  const multiSelectWarnedRef = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (process.env.NODE_ENV === 'production') {
      return;
    }
    multiSelectWarnedRef.current ??= new Set();
    for (const problem of describeMultiSelectColumnProblems(columns)) {
      warnOncePerGrid(multiSelectWarnedRef.current, problem.id, problem.message);
    }
  }, [columns]);
  // 追加(motion-0): motion prop を実効値へ解決します('auto' は prefers-reduced-motion 追従)。
  //   'off' のとき root と全ポータル root へ .ssg-motion-off を付与し、継続時間トークンを 0 にします
  //   (styles.css)。ゴースト / ツールチップはテーマと同じく DOM の祖先から解決します。
  //   (配置: motion-2 の rowEnter 接続より前に要るためここで解決。ポータル用の合成はテーマ解決の直後)
  const resolvedMotion = useResolvedGridMotion(motion);
  const motionClassName =
    resolvedMotion === 'off' ? MOTION_OFF_CLASS_NAME : undefined;
  // 変更(stage ②): serverSide でも sort/filter/global-filter の UI を有効化します。ローカル並べ替えは
  //   行わず(serverSide 時は rows=空のため clientSide パイプラインは空走行=ゼロコストでバイパス)、
  //   状態を下の ServerSideQuery に載せて getRows へ送出します。利用者がサーバ非対応の操作を塞ぎたい
  //   場合は enableSorting / enableColumnFilter / enableGlobalFilter を false にできます。
  //   serverSide query / queryKey は uiState 確定後に下方(rowModel シーム付近)で構築します。
  const sortingEnabled = enableSorting;
  const columnFilterEnabled = enableColumnFilter;
  const globalFilterEnabled = enableGlobalFilter;

  // ── store(非依存化 ④-1)──────────────────────────────
  // 変更: useReducer → React 非依存の外部 store(model/gridStore)+ useSyncExternalStore 購読。
  //   reducer / 初期 state / dispatch の呼び出し形は従来どおりで挙動不変。store はマウント時に
  //   1 回だけ生成します(useState 初期化子。初期 state は従来と同じく初回の visibleColumns)。
  const gridStore = engine.store;
  const [uiState, dispatch] = useGridStore(gridStore);
  // 追加(1.19.0 / 複数の範囲): 足した範囲(最後の範囲より前。最後の範囲は uiState.selection)。機能が効いていなければ undefined。
  const extraSelections = multiRangeActive ? uiState.extraSelections : undefined;
  // ── 列のグループ(1.6.0 / 列見出しの多段化)──────────────────
  // 定義の木(機能セットに columnGroups が無ければ無効。開発時に警告)、閉じたグループで隠す列、段の数と高さ。段の数は定義の
  //   深さで決まり、開閉・列の表示で変わりません。本体の上端(headerHeight)はグループの段 + 列見出し + 上の固定行。
  const columnGroupsFeature = features.columnGroups;
  // 木に入れるのは列定義にある列だけ(列の key の並びが同じなら、幅や表示を変えても木を作り直さない)。
  const columnKeySignature = useMemo(() => columns.map((column) => column.key).join('\u0000'), [columns]);
  const columnGroupTree = useMemo(
    () =>
      columnGroupsFeature && columnGroupsProp
        ? columnGroupsFeature.buildColumnGroupTree(columnGroupsProp, new Set(columnKeySignature.split('\u0000')))
        : null,
    [columnGroupsFeature, columnGroupsProp, columnKeySignature],
  );
  // 閉じたグループで隠す列を決める関数(列の解決が、表示しうる列 = 行のグループ化の間はグループ元の列を除いた列で呼ぶ)。
  const collapseColumns = useMemo(
    () =>
      columnGroupsFeature && columnGroupTree && columnGroupTree.hasCollapsible
        ? (displayColumns: GridColumn<T>[]) =>
            columnGroupsFeature.resolveCollapsedColumnKeys(columnGroupTree, uiState.closedColumnGroupKeys, displayColumns)
        : null,
    [columnGroupsFeature, columnGroupTree, uiState.closedColumnGroupKeys],
  );
  // 追加(1.6.0 の実アプリの点検 G5-01): 開閉したとき、アクティブセルと選択を列の key で付いていかせる部品(エンジンの store が
  //   開閉の操作の中で使う)。
  const columnGroupFollow = useMemo(
    () =>
      columnGroupsFeature && columnGroupTree && columnGroupTree.hasCollapsible
        ? {
            collapseFor:
              (closedKeys: ReadonlySet<string> | undefined) =>
              (displayColumns: GridColumn<T>[]) =>
                columnGroupsFeature.resolveCollapsedColumnKeys(columnGroupTree, closedKeys, displayColumns),
            remap: (state: GridUiState, prevKeys: readonly string[], nextKeys: readonly string[]) =>
              columnGroupsFeature.followColumnKeysAfterColumnGroupChange(columnGroupTree, state, prevKeys, nextKeys),
          }
        : null,
    [columnGroupsFeature, columnGroupTree],
  );
  // 追加(1.6.0 の実アプリの点検 G2-03): 同じ名前の列を見分ける名前(並べ替えとフィルターのパネル・チップ・バーの並べ替えの文・
  //   フィルターの見出し)。同じ名前の列が無ければ null。
  const columnTitles = useMemo(
    () =>
      columnGroupsFeature && columnGroupTree ? columnGroupsFeature.resolveColumnGroupDistinctTitles(columnGroupTree, columns) : null,
    [columnGroupsFeature, columnGroupTree, columns],
  );
  // 追加(1.6.0 の実アプリの点検 G3-04): 列メニューで固定を外した列を同じグループの中央の列の隣へ置く。
  const placeUnpinnedColumn = useMemo(
    () =>
      columnGroupsFeature && columnGroupTree
        ? (nextColumns: GridColumn<T>[], columnKey: string) =>
            columnGroupsFeature.placeUnpinnedColumnInGroup(columnGroupTree, nextColumns, columnKey)
        : null,
    [columnGroupsFeature, columnGroupTree],
  );
  useEffect(() => {
    columnGroupsFeature?.warnUnknownColumnGroupKeys(columnGroupsProp, columns);
  }, [columnGroupsFeature, columnGroupsProp, columns]);
  const columnGroupDepth = columnGroupTree?.depth ?? 0;
  const columnGroupRowHeight = Math.max(0, columnGroupHeaderHeightProp ?? columnHeaderHeight);
  const columnGroupHeight = columnGroupDepth * columnGroupRowHeight;
  const { resolveColumns } = engine;
  const {
    groupColumns,
    aggColumns,
    rowGroupingActive,
    rowDragAvailable,
    filterSortColumns,
    visibleColumns,
    orderedColumns,
  } = useMemo(
    () =>
      resolveColumns({
        columns,
        // 追加(1.6.0 / 列見出しの多段化): 閉じた列のグループで隠す列を決める関数。
        collapseColumns,
        columnGroupFollow,
        isServerSide: dataSource != null,
        enableRowDrag,
        // 追加(1.9.0 / ツリーデータ): ツリーデータのときは行グルーピングと行ドラッグを効かせません。
        treeDataActive,
        hasRowsChange: onRowsChange != null,
        detailToggleColumnActive,
        renderDetailToggleCell: renderDetailToggleCell as NonNullable<
          GridColumn<T>['renderCell']
        >,
      }),
    // 注記: useMemo は React Compiler の lint(preserve-manual-memoization)向けの外皮で、細粒度の参照安定は
    //   リゾルバ内の createMemo が担います。
    [
      resolveColumns,
      columns,
      collapseColumns,
      columnGroupFollow,
      dataSource,
      enableRowDrag,
      treeDataActive,
      onRowsChange,
      detailToggleColumnActive,
    ],
  );
  // 追加(非依存化 ④-2): view スライス(ビューポート計測 / ホバー)。旧 useState 6 個の置き換えで、
  //   setter の呼び出し形(値 or 関数)と参照安定性は従来どおりです。
  const [
    {
      scrollTop,
      viewportWidth,
      viewportHeight,
      hoveredRowIndex,
      hoveredColumnIndex,
      isCornerHovered,
      // 追加(motion-4 / M-3): コピー範囲(動く点線)。
      copiedRange,
      // 追加(作り直しの確認 N-1): 編集を始めるときのエディタの初期値(旧 useState)。
      editorInitialValue = '',
      // 追加(1.5.0 の後): 縮めたスクロールの上限(Firefox だけ下げる。core の scrollSyncController が書く)。
      maxBodyPx,
      // 追加(1.13.0 / 差分の表示): 変更を回って着いた削除の行のキー(行に目印)。
      changeNavRowKey = null,
      // 追加(1.13.0 の実アプリでの点検 RD4-02): 回った先の読み上げ(aria-live)。
      changeNavAnnouncement = '',
    },
    {
      // 注記: viewportWidth / viewportHeight は scroll / resize effect が gridStore.setViewState で
      //   まとめて更新するため、個別 setter はここでは使いません。
      setScrollTop,
      setHoveredRowIndex,
      setHoveredColumnIndex,
      setIsCornerHovered,
      setEditorInitialValue,
    },
  ] = useGridViewState(gridStore);
  // 追加(1.13.0 / 差分の表示): 削除の行の目印を書く / 消す(アクティブセルが動いたら消す)。
  //   変更(1.13.0 のレビュー DB-7): 付けたときのアクティブセルも覚え、それと違うアクティブセルになったときだけ消します。
  const setChangeNavRow = useCallback(
    (rowKey: GridRowKey | null) => {
      if ((gridStore.getViewState().changeNavRowKey ?? null) !== rowKey || rowKey !== null) {
        gridStore.setViewState({
          changeNavRowKey: rowKey,
          changeNavActiveCell: rowKey === null ? null : gridStore.getState().activeCell,
        });
      }
    },
    [gridStore],
  );
  const activeCellForChangeNav = uiState.activeCell;
  useEffect(() => {
    if (shouldClearChangeNavMark(gridStore.getViewState(), activeCellForChangeNav)) {
      setChangeNavRow(null);
    }
  }, [activeCellForChangeNav, setChangeNavRow, gridStore]);

  // 追加(detail ②): 展開行キー集合の変更通知です。初回マウント(空集合)は通知しません。
  //   コールバックは useEffect で同期する latest-ref(RS-AS 方式)越しに読み、通知 effect の deps は
  //   集合の参照だけにします(コールバック識別子の変化で再通知しない)。
  // 変更(本体分解 E-6a): 通知は engine/notifiers.ts の createDetailKeysNotifier へ(passive = ペイント後、旧 effect と同じ)。
  useControllerLifecycle(
    engine.detailKeysNotifier,
    {
      expandedKeys: uiState.expandedDetailRowKeys,
      onChange: onExpandedDetailRowKeysChange,
    },
    'passive',
  );

  // 追加(detail ③): 展開行の有効判定と rowKey → view index 解決キャッシュです。
  //   セル側のトグルは「そのセルの view index」でキャッシュを seed してから dispatch します
  //   (serverSide でも全行走査なしで帯の位置が決まる)。
  const detailRowEnabled = detailRow != null;
  // 追加(段階 2 DF-25): 展開中の行が rows から消えたら、そのキーを外します(通知は上の detailKeysNotifier)。
  //   serverSide は rows がすべての行ではないので見ません。
  useControllerLifecycle(engine.detailKeysPruner, {
    enabled: detailRowEnabled && !isServerSide,
    rows,
    expandedKeys: uiState.expandedDetailRowKeys,
    keyOf: resolvedRowKeyGetter,
    setExpandedKeys: (keys: ReadonlySet<GridRowKey>) => dispatch(gridActions.setExpandedDetailRowKeys(keys)),
  });
  // 変更(本体分解 E-6c): useRef → 差し替え可能なホルダー(logic/detailRow.createDetailIndexCacheHolder)。
  const detailIndexCacheHolder = engine.detailIndexCache;
  // 変更(Solid 版 段階 1-3): 開閉(閉じる前にカードの中のフォーカスを表へ戻す = 段階 2 の確かめ直し C-N6 / C-N7)と、展開行の
  //   カードと Tab の順(段階 2 C-N2)は core controllers/detailRowController(Solid 版と共用)。接続(update)は下の
  //   useControllerLifecycle で行います(メソッドは参照安定で、呼ばれた時点の最新の args を読む)。
  const [detailRows] = useState(createDetailRowController<T>);
  // 追加(label-row ②): ラベル行(見出し / 区切り行)のオプションを分解します(下流の memo 依存を
  //   プリミティブ / 関数参照にするため。labelRow オブジェクトをインラインで渡しても各段は揺れません)。
  // 変更(1.9.0 / ツリーデータ): ツリーデータのときはラベル行を効かせません(ラベル行もふつうの行として木に入る)。
  const labelIsLabelRow = treeDataActive ? undefined : labelRow?.isLabelRow;
  const labelGetLabel = labelRow?.getLabel;
  const labelRender = labelRow?.render;
  const labelRowClassName = labelRow?.className;
  const labelRowHeightOption = labelRow?.height;
  const labelSortMode = labelRow?.sortMode ?? 'section';
  const labelSticky = labelRow?.sticky === true;
  const labelExportText = labelRow?.exportText;
  const labelKeepEmptySections = labelRow?.keepEmptySections ?? false;
  // 変更(差し込み式 段階 5): 機能セットに labelRow が無ければ無効(createSpreadsheetGrid が labelRow を外す)。
  const labelRowFeature = features.labelRow;
  const StickyLabelLayer = labelRowFeature?.StickyLabelLayer;
  const labelRowEnabled = labelIsLabelRow != null && labelGetLabel != null && labelRowFeature !== undefined;
  // 追加(合計行 3A): 合計行のオプションを分解します(true は既定値だけで有効化)。footerHeight は下端に固定する行の
  //   高さで、スクロール計算(見える高さ / 末尾 / 行を見せる位置)に渡します。無効時は 0 = 従来どおり。
  const totalRowOptions = typeof totalRow === 'object' && totalRow !== null ? totalRow : null;
  // 変更(差し込み式 段階 2): 機能セットに totalRow が無ければ無効(prop は何もしない。開発時に警告)。
  const totalRowFeature = features.totalRow;
  const totalRowEnabled = (totalRow === true || totalRowOptions !== null) && totalRowFeature !== undefined;
  const totalRowLabel = totalRowOptions?.label ?? localeTexts.totalRowLabel;
  const totalRowValues = totalRowOptions?.values;
  const totalRowRenderCell = totalRowOptions?.renderCell;
  const totalRowHeight = totalRowEnabled ? Math.max(0, totalRowOptions?.height ?? rowHeight) : 0;
  // 追加(1.1.0 / 固定行): 表の上下に固定する行(表示だけ。選択 / 編集 / キー操作に入らない)。機能セットに pinnedRows が
  //   無ければ無効(開発時に警告)。本体の上端(headerHeight)は列見出し + 上の固定行、下端に固定する高さ(footerHeight)は
  //   下の固定行 + 合計行として、今までの幾何(スクロール / 行を見せる位置 / ヒットテスト / 選択枠)へそのまま通します。
  const PinnedRows = features.pinnedRows?.PinnedRows;
  const pinnedTop = PinnedRows && pinnedTopRows && pinnedTopRows.length > 0 ? pinnedTopRows : null;
  const pinnedBottom = PinnedRows && pinnedBottomRows && pinnedBottomRows.length > 0 ? pinnedBottomRows : null;
  const pinnedTopCount = pinnedTop?.length ?? 0;
  const pinnedBottomCount = pinnedBottom?.length ?? 0;
  // 追加(1.17.0 / 見出しのフィルター欄): 列見出しの下の欄の段(機能セットに headerFilters があり、列フィルターが使えるときだけ。
  //   無ければ 0 = 今までどおり)。段の行の数(headerRowDepth)は aria-rowindex をずらすのに使います(列見出しの行の番号は変えない)。
  const headerFiltersFeature = features.headerFilters;
  const headerFiltersActive =
    headerFiltersFeature !== undefined && headerFilters !== undefined && headerFilters !== false && columnFilterEnabled;
  const headerFilterRowHeight = headerFiltersActive ? Math.max(0, headerFilterHeightProp ?? columnHeaderHeight) : 0;
  const headerRowDepth = columnGroupDepth + (headerFiltersActive ? 1 : 0);
  // 欄のコントローラ(機能セットは作った後に変わらないので、無い構成では作らない)。
  const [headerFilterController] = useState(() => headerFiltersFeature?.createHeaderFilterController() ?? null);
  // 変更(1.6.0 / 列見出しの多段化): 列のグループの段の高さも足します(無ければ 0)。
  // 変更(1.17.0 / 見出しのフィルター欄): 欄の段の高さも足します(無ければ 0)。
  const headerHeight = columnGroupHeight + columnHeaderHeight + headerFilterRowHeight + pinnedTopCount * rowHeight;
  const footerHeight = totalRowHeight + pinnedBottomCount * rowHeight;
  // 追加(1.2.0 / 1.1.0 の確かめ直し RV3-要望): 下の固定行を合計行の下に置く(小計 → 消費税 → 税込の順)。合計行が無ければ
  //   いつもどおり。下端に固定する高さ(footerHeight)は同じで、並び(描く順・sticky の bottom・aria-rowindex・エクスポート)だけ変わる。
  const pinnedBelowTotal = pinnedBottomRowsPlacement === 'belowTotal' && pinnedBottom !== null && totalRowEnabled;
  // ドラッグ(範囲選択 / フィルハンドル / 行ドラッグ)のヒットテストと上の自動スクロールの帯に渡す、上端に固定する高さ。
  //   上の固定行があるときだけ(無ければ 0 = 従来どおり、列見出しの上端から 24px の帯)。
  // 変更(1.6.0 / 列見出しの多段化): 列のグループの段があるときも(段の上で範囲選択の自動スクロールが始まらないように)。
  // 変更(1.17.0 / 見出しのフィルター欄): 欄の段があるときも(欄の上で範囲選択の自動スクロールが始まらないように)。
  const stickyTopHeight = pinnedTopCount > 0 || columnGroupHeight > 0 || headerFilterRowHeight > 0 ? headerHeight : 0;



  // 注記(13-B2-2 → 本体分解 E-4a): 列リセット用の「初期 column defs スナップショット」は engine/columnCommands が
  //   最初の update で退避します(以後 columns が変わっても更新しない = ユーザー操作後の状態を「初期」と誤認しない)。

  // 追加(11-A): GridBodyLayer / GridHeaderRow へ uiState を渡さないための
  //             正規化済み選択スナップショットです。
  // 変更理由: uiState を丸ごと子へ渡すと、selection / dragState 等のあらゆる更新で
  //           GridBodyRow(memo) の比較が全行不一致になっていました。
  //           selection が変わったときだけ参照が変わる小さなオブジェクトに畳み込み、
  //           行側はここから導出したプリミティブ値だけを受け取ります。
  const selectionSnapshot = useMemo(
    () => buildSelectionSnapshot(uiState.selection),
    [uiState.selection],
  );

  // ── 3ペイン geometry（10-B → 11-B4） ──────────────────
  // 変更(11-B4): paneLayout を「一括 useMemo」から「3 ペイン独立の useMemo」へ分割します。
  // 変更理由: ライブリサイズ中は uiState.columnWidths が毎 pointermove で参照更新されるため、
  //           一括構築では幅が変わっていないペインまで entries 参照が毎回作り直され、
  //           固定ペイン全行（GridBodyRow の memo）が renderEntries 不一致で再レンダーして
  //           いました。各ペインの依存を「そのペインの列ソース + そのペインの幅 join キー」
  //           へ絞ることで、中央列のリサイズ中は左右固定ペインの geometry / entries 参照が
  //           完全に不変になります。

  // 追加(11-B4): orderedColumns を 3 ペインの列ソース（列 + 論理 index）へ分割します。
  //             columnWidths に依存しないため、列構成が変わらない限り参照は不変です。
  // 変更(本体分解 E-1): flex 解決と 3 ペイン geometry は engine/columnLayout.ts(React 非依存)へ移設しました
  //   (メモ単位は旧 useMemo と同じ = ライブリサイズ中に幅が変わらないペインの参照は不変)。
  const { resolvePaneLayout } = engine;
  const {
    effectiveColumnWidths,
    paneLayout,
    hasLeftPane,
    hasRightPane,
    centerOwnsRowHeader,
    leftLeadingWidth,
    centerLeadingWidth,
    rightLeadingWidth,
    leftPaneTotalWidth,
    rightPaneTotalWidth,
    centerContentWidth,
    totalScrollWidth,
  } = useMemo(
    () =>
      resolvePaneLayout({
        orderedColumns,
        columnWidths: uiState.columnWidths,
        viewportWidth,
        rowHeaderWidth,
      }),
    [
      resolvePaneLayout,
      orderedColumns,
      uiState.columnWidths,
      viewportWidth,
      rowHeaderWidth,
    ],
  );


  // ── filter popover ────────────────────────────────────
  // 変更(差し込み式 段階 5): 列フィルターのポップオーバーの controller の接続('auto' 列の種別の推定とキャッシュ込み)は
  //   フィルターの機能(features/filtering)へ移しました(元の位置で呼ぶ)。無い構成では代役(閉じたまま)。
  // 追加(段階 2 DU-11): 行グルーピング中のグループ元の列(表示から外れているが絞り込める)。グルーピングしていなければ空。
  const activeGroupColumns = rowGroupingActive ? groupColumns : EMPTY_GROUP_COLUMNS;
  const filterPopover = features.filtering.useFilterPopover<T>({
    visibleColumns,
    columnFilters: uiState.filters.columnFilters,
    columnFilterEnabled,
    gridRootRef,
    isServerSide,
    rows,
    isLabelRow: labelRowEnabled ? labelIsLabelRow : undefined,
    groupColumns: activeGroupColumns,
    filterConditions,
  });
  const {
    filterPopoverRef,
    isFilterPopoverOpen,
    openedFilterColumn,
    openColumnFilterPopover,
    closeColumnFilterPopover,
  } = filterPopover;

  // ── column menu(13-A) ────────────────────────────────
  // 追加(13-A): 列メニュー(「⋮」ボタン + ヘッダー右クリック)の controller です。
  //             filter popover と独立した popover ですが、open / close / outside click /
  //             layout の作法は useFilterPopoverController と同型です。
  //             相互排他は両 controller の outside-pointerdown close が自然に担います
  //             (片方を開く操作はもう片方にとって outside click になるためです)。
  // 変更(差し込み式 段階 3): controller の接続と popover は機能セットの columnMenu から受けます(元の位置で呼ぶので
  //   hook の順番は従来どおり)。機能セットに無ければ代役(available: false = 閉じたまま)で、⋮ ボタンとヘッダーの
  //   右クリックを出しません(columnMenuEnabled)。ツールパネルの「列」タブの可否は従来どおり enableColumnMenu です。
  const {
    available: columnMenuAvailable,
    columnMenuLayout,
    columnMenuRef,
    isColumnMenuOpen,
    openedMenuColumnKey,
    openedMenuColumn,
    openColumnMenuFromButton,
    openColumnMenuFromButtonClick,
    openColumnMenuFromContextMenu,
    openColumnMenuFromKeyboard,
    closeColumnMenu,
  } = features.columnMenu.useColumnMenu<T>({
    visibleColumns,
    enableColumnMenu,
    gridRootRef,
  });
  const columnMenuEnabled = enableColumnMenu && columnMenuAvailable;
  // 追加(1.0.2 / 2026-11-09 実アプリの総点検 C-09): 列フィルターを開いたまま別の列(同じ列も)の ⋮ を押すと、列メニューが
  //   フィルターに重なって開き、Escape の後もフィルターが残っていました。⋮ の pointerdown はヘッダーの列の範囲選択と
  //   ぶつからないよう伝播を止めるので、フィルター側の「外を押したら閉じる」に届きません。⋮ を押したらここで閉じます
  //   (外を押して閉じたときと同じくフォーカスはグリッドへ)。
  const openColumnMenuFromButtonClosingFilter = useCallback(
    (column: GridColumn<T>, event: PointerEvent<HTMLButtonElement>) => {
      if (isFilterPopoverOpen && event.button === 0) {
        closeColumnFilterPopover();
      }
      openColumnMenuFromButton(column, event);
    },
    [isFilterPopoverOpen, closeColumnFilterPopover, openColumnMenuFromButton],
  );

  // ── tool panel(UP-1) ─────────────────────────────────
  // 変更(UP-1): フィルター管理 / 列の表示 / 並び替えの独立 3 パネルを、SegmentedControl で
  //             タブ切替する統合ツールパネル 1 枚へ集約しました。controller も 1 本です。
  //             タブ可用性は各機能フラグに紐づきます(filter=enableColumnFilter /
  //             columns=enableColumnMenu / sort=enableSorting)。
  //             フィルター popover との共存(旧 FM-1 拡張)はパネル全体へ引き継ぎます:
  //               - outside-close: alliedRef(filterPopoverRef)内の pointerdown では閉じない
  //               - Escape: popover open 中はパネルを閉じず popover の close へ委譲
  //                 (1 押し目 = popover / 2 押し目 = パネル。フォーカス位置に依りません)
  // 変更(差し込み式 段階 3): controller の接続は機能セットの toolPanel から受けます(元の位置で呼ぶ)。機能セットに
  //   無ければ代役(available: false = 閉じたまま)で、パネルを開く入口(列メニューの 3 項目 / Filters チップ)を出しません。
  const {
    available: toolPanelAvailable,
    activeToolPanelTab,
    availableToolPanelTabs,
    toolPanelLayout,
    toolPanelFlashTick,
    toolPanelRef,
    openToolPanel,
    closeToolPanel,
    moveToolPanel,
  } = features.toolPanel.useToolPanel({
    canUseFilterTab: columnFilterEnabled,
    canUseColumnsTab: enableColumnMenu,
    canUseSortTab: sortingEnabled,
    gridRootRef,
    alliedRef: filterPopoverRef,
    suppressEscape: isFilterPopoverOpen,
    onSuppressedEscape: closeColumnFilterPopover,
  });

  // 追加(lazy-popups): 列フィルターポップオーバー / ツールパネルの部品(別チャンク)の読み込み状態です。
  //   読み込み前は null(部品を描画しない)。使える機能ならマウント後の暇なときに先読みし、先読み前に
  //   開かれたらその場で読み込みます。読み込み完了でシェルごと再描画され、コントローラの update が
  //   描画済みのパネルを見て位置の追従 / 入力欄フォーカスを始めます。読み込みに失敗したら閉じます。
  // 変更(差し込み式 段階 3): 列フィルターポップオーバーを開く入口は列メニューとツールパネルだけなので、どちらの機能も
  //   無い構成では先読みしない(全部入りでは両方あるので従来どおり)。
  // 変更(差し込み式 段階 5): 列フィルターポップオーバーの部品の読み込みは機能セットの filtering から(元の位置)。
  const filterPopoverViews = features.filtering.useFilterPopoverViews({
    needed: openedFilterColumn !== null,
    prefetch:
      columnFilterEnabled &&
      (columnMenuAvailable || toolPanelAvailable) &&
      visibleColumns.some((column) => Boolean(column.filterType)),
    onLoadError: closeColumnFilterPopover,
  });
  // 変更(差し込み式 段階 3): ツールパネルの部品の読み込みは機能セットの toolPanel から(元の位置 = 列フィルターの直後)。
  const toolPanelViews = features.toolPanel.useToolPanelViews({
    needed: activeToolPanelTab !== null,
    prefetch: availableToolPanelTabs.length > 0,
    retainAfterNeeded: true,
    onLoadError: closeToolPanel,
  });

  // ── cell context menu(バッチ②) ──────────────────────
  // 追加(バッチ②): セル/行の汎用コンテキストメニュー(完全カスタム)の controller です。
  //             配置(右クリック座標)/ outside click / Escape / scroll close を管理します。
  //             対象解決・項目供給は下の handleBodyContextMenu(委譲)で行い、確定 params + items を
  //             openContextMenu へ渡します。相互排他は他 popover と同じく outside-pointerdown が担います。
  // 変更(差し込み式 段階 2): controller の接続と popover は機能(features/contextMenu)へ移しました。
  const { isContextMenuOpen, openContextMenu, renderContextMenuPopover, contextMenuParams, closeContextMenu } =
    features.contextMenu.useCellContextMenu<T>({ gridRootRef, localeTexts });
  const buildBodyContextMenuParams = features.contextMenu.buildBodyContextMenuParams;
  const buildCellContextMenuParams = features.contextMenu.buildCellContextMenuParams;
  // 追加(1.18.0): 開くときの項目(標準の項目の名前は項目へ広げる。機能の部品 = 機能なしの構成の初期 JS に入れない)。
  const resolveContextMenuItemsToOpen = features.contextMenu.resolveItemsToOpen;
  // 追加(1.18.0 / 右クリックの標準の項目): 標準の項目の名前(params.defaultItems)と、名前を項目へ広げて押したときの動きをつなぐ部品
  //   (機能 standardContextMenu。無い構成では作らず、defaultItems は [] = 名前は項目にならない)。動きの接続(update)は
  //   クリップボードや列のコマンドがそろう下流で行います。
  const [standardContextMenu] = useState(() => features.standardContextMenu?.createStandardContextMenu<T>() ?? null);
  // 名前を項目へ広げます(押したときの対象は開いた時点の選択とアクティブセルで決める)。
  const expandStandardMenuItem = useCallback(
    (params: GridContextMenuParams<T>) =>
      standardContextMenu === null
        ? undefined
        : (name: GridContextMenuItemName) => {
            const live = gridStore.getState();
            return standardContextMenu.expand(name, params, {
              selection: live.selection,
              activeCell: live.activeCell,
              // 追加(1.19.0 / 複数の範囲): 範囲の中の右クリックは、すべての範囲が対象。
              extraSelections: multiRangeActive ? live.extraSelections : undefined,
            });
          },
    [standardContextMenu, gridStore, multiRangeActive],
  );
  // 追加(1.1.0 / AP-33): キーボードで開こうとした時刻(ms)と開いたか。続けてブラウザが送る contextmenu(Shift+F10 / メニューキーの
  //   既定の動作)で、開いたときは標準のメニューを止め、開かなかった(項目が無い)ときは標準のメニューのままにします(項目をもう一度
  //   問い合わせない)。
  const keyboardContextMenuRef = useRef<{ at: number; opened: boolean } | null>(null);

  // ── column widths sync ────────────────────────────────
  // 変更(監査 RD-5 / M-03): フル置換(resetColumnWidths。columns の参照が変わるたびに全列を column.width
  //   で作り直していた)→ 整合(reconcileColumnWidths)へ変更しました。列幅 state は手動リサイズ /
  //   autosize / applyState で決まった列だけを持ち、columns の参照変化(インライン columns={[...]} の
  //   再レンダー等)では消えません。列の削除 / flex 変化 / width の指定し直しがあった列のエントリだけを
  //   捨てます(fixed→flex 切替で古い固定エントリが残らない点は B3 と同じ)。比較のため直前の columns を
  //   effect 内で保持します。
  const prevColumnsForWidths = useRef<GridColumn<T>[] | null>(null);
  useEffect(() => {
    dispatch(gridActions.reconcileColumnWidths(prevColumnsForWidths.current, columns));
    prevColumnsForWidths.current = columns;
    // 注記(非依存化 ④-1): dispatch は store のメソッドで参照安定ですが、useReducer 由来ではなくなった
    //   ため exhaustive-deps が安定と判定できません。deps に明示します(再実行は起きません)。
  }, [columns, dispatch]);

  // ── row models (source → filtered → sorted) ──────────
  // 変更(DS-4 #1): 候補収集は logic/selectOptions の共有コレクタへ移管しました。
  //   開いている列の候補は useColumnSelectOptionsCollector が「通常規模=同期 / 大規模=
  //   時間分割の非同期」で出し分けます(下部 filter popover actions 参照)。

  // 変更(11-A3): 依存を uiState 丸ごと → filters.globalText(string) へ縮小します。
  // 変更理由: これが「全行 memo が毎親レンダーで破られる」症状の根本原因でした。
  //   旧実装は依存配列に uiState を丸ごと持っていたため、selection 更新などの
  //   あらゆる dispatch のたびにこの useMemo が再計算され、行モデルチェーン全体
  //   (globallyFiltered → columnFiltered → sorted → filteredRows /
  //    filteredRowSourceIndexes / filteredRowKeys)が毎回新しい配列参照になって
  //   いました。その結果、filteredRowSourceIndexes を依存に持つ renderCellContent と
  //   filteredRows を依存に持つ onCellDoubleClick の参照が毎 dispatch で変わり、
  //   GridBodyRow(memo) の props 比較が全行で不一致になっていました(11-A / 11-A2 の
  //   修正が効かなかった理由)。あわせて 5000 行のフィルター/ソート再計算が
  //   毎 dispatch 走る CPU 浪費も解消されます。
  //   なお下流の columnFiltered / sorted は元から狭い依存
  //   (uiState.filters.columnFilters / uiState.sort)になっており、起点のここだけが
  //   丸ごと依存でした。
  const globalFilterText = uiState.filters.globalText;

  // 注記(F-async): グローバルフィルタの「入力非ブロック化」は useGlobalFilteredOrder へ移しました
  //   (旧 11-B7 の useDeferredValue は同フック内部へ内包。差し込み式 段階 5 以降は features/filtering 経由)。同フックは評価値の遅延化(連続入力の
  //   合体)に加え、しきい値超では時間分割(yieldToMain)で適用するため、1M 行 × 多列でも入力/
  //   スクロールが詰まりません。入力欄の value は従来どおり即時値 globalFilterText
  //   (useGridBarContext → slotContext 経由)を参照します。pending 表示も同フックの status/
  //   progress を slotContext へ載せて実現します(下記参照)。

  // 追加(12-B): 列フィルター評価値を useDeferredValue で遅延化します(11-B7 と同型)。
  // 変更理由: 12-A で set フィルターが「チェック操作ごとの即時適用」になったため、
  //   columnFilters の更新頻度が popover の Apply 押下時代より大きく上がりました。
  //   従来はチェック 1 回ごとの同期レンダー内で filterOrderByColumns(最大 5,000 行)と
  //   下流チェーン(sorted → filteredRows / SourceIndexes / Keys → 仮想行再構築)が
  //   走り、連続クリック時にチェックボックスの応答がブロックされ得ます。
  //   依存を deferred 値へ差し替えることで、クリック直後の緊急レンダーでは
  //   チェックボックス表示(openedSetSelection は即時値 uiState を参照)・
  //   ヘッダーバッジ・bar 件数だけが即時更新され、行の再フィルタは低優先度の
  //   遅延レンダーへ移ります。連続クリック中の中間値計算は中断・破棄され、
  //   最終値での 1 回に収束します。
  // 注記: text / number フィルターの Apply 押下や「クリア」も同じ経路ですが、
  //   これらは単発操作のため体感差はなく、挙動は等価です。
  const columnFilters = uiState.filters.columnFilters;
  // 変更(dogfood DF-18): applyState で入れたフィルターは遅らせずに評価します(フィルターと並べ替えを一度に渡したとき、
  //   並べ替えだけの画面が 1〜2 フレーム出ていた)。画面からの操作は従来どおり遅らせます(core logic/urgentFilters)。
  const filtersUrgent = isUrgentFilters(uiState.filters);
  const laggingColumnFilters = useDeferredValue(columnFilters);
  const deferredColumnFilters = filtersUrgent ? columnFilters : laggingColumnFilters;

  // ── row order pipeline (DS-2) ─────────────────────────
  // 変更(DS-2): オブジェクト配列チェーン(source→global→column→sort の {row,...}[])を
  //   order(RowOrder = Int32Array)チェーンへ差し替えます。各段は DS-1 で追加・検証済みの
  //   純関数で、ビュー順は旧オブジェクト版と厳密に等価です(39 アサーション PASS)。
  //   旧チェーンと同じ依存構造を踏襲するため、no-op dispatch(selection 等)では
  //   全 useMemo がスキップされ、order 参照が不変に保たれます
  //   (= 11-A3 / 11-B7 / 12-B の最適化を維持)。
  //
  //   filteredRows / filteredRowSourceIndexes / filteredRowKeys は order からの
  //   「派生ビュー」として materialize し続けます(全 consumer をバイト等価で無改修に保つため)。
  //   この materialize は DS-3 で consumer を rowModel.getRow 等へ移行後に撤去予定です。
  //
  //   baseOrder は恒等 order [0..n-1]。長さのみ依存のため、rows の identity が変わっても
  //   同一長なら参照が安定します(下流の filterOrder* は rows 依存で再計算)。
  // 変更(本体分解 E-2): order パイプライン / グルーピング / RowModel シーム / serverSide query の派生値計算は
  //   engine/rowPipeline.ts(React 非依存)へ移設しました。useMemo は React Compiler lint 向けの外皮で、
  //   細粒度の参照安定はリゾルバ内の createMemo が担います。
  const { rowPipeline } = engine;
  // 追加(label-row ②): ラベル行の配置(rows / 述語が変わったときだけ 1 パス)。clientSide のみ
  //   (serverSide はブロック内の行を述語で判定するラッパへ = 下の rowModel)。
  const labelLayout = useMemo(
    () => rowPipeline.resolveLabelRowLayout(rows, isServerSide ? undefined : labelIsLabelRow),
    [rowPipeline, rows, isServerSide, labelIsLabelRow],
  );
  // 追加(dogfood DF-12): 列フィルターの候補(set / textSet の rows からの自動収集)はデータ行だけから集めます
  //   (ラベル行の値や、ラベル行の空の値による「(空白)」が候補に混ざっていた)。ラベル行が無ければ rows のまま。
  const filterCandidateRows = useMemo(() => {
    if (!labelLayout) {
      return rows;
    }
    const labels = labelLayout.labelIndexes;
    const dataRows: T[] = [];
    let next = 0;
    for (let index = 0; index < rows.length; index += 1) {
      if (next < labels.length && labels[next] === index) {
        next += 1;
        continue;
      }
      dataRows.push(rows[index]);
    }
    return dataRows;
  }, [rows, labelLayout]);
  // 変更(label-row ②): ラベル行があるときはラベル行を除いた恒等 order(データ行のみ)。無ければ従来どおり
  //   長さのみ依存の恒等 order。
  const baseOrder = useMemo(
    () => rowPipeline.resolveBaseOrder(rows.length, labelLayout),
    [rowPipeline, rows.length, labelLayout],
  );

  // 変更(差し込み式 段階 5): グローバルフィルターの適用(F-async の時間分割)と相対日付プリセットの基準日(監査 L-15)は
  //   フィルターの機能(features/filtering)へ移しました(同じ位置・同じ順番で hook を呼ぶ)。無い構成では恒等 order のまま。
  // 追加(dogfood DU-05): 行グルーピング中は、グループ元列(表示から外れて自動グループ列に値が出ている列)もグローバル
  //   フィルターの対象にします(「関東」でグループ化しているのに「関東」で探すと 0 件になっていた)。
  const globalFilterColumns = useMemo(
    () => (rowGroupingActive && groupColumns.length > 0 ? [...visibleColumns, ...groupColumns] : visibleColumns),
    [rowGroupingActive, groupColumns, visibleColumns],
  );
  const {
    globalFilteredOrder,
    globalFilterStatus,
    globalFilterProgress,
    relativeDateKey,
    available: filteringAvailable = true,
  } = features.filtering.useFilterOrder({
      rows,
      baseOrder,
      visibleColumns: globalFilterColumns,
      // 変更(1.0 前の最終チェック FC-08): 相対日付プリセットの見張りもグループ元列の列フィルターを含めて見ます。
      effectiveColumns: filterSortColumns,
      globalFilterText,
      globalFilterMatch,
      // 追加(dogfood DF-18): applyState で入れた検索の文字も遅らせずに評価します。
      globalFilterUrgent: filtersUrgent,
      globalFilterEnabled,
      columnFilterEnabled,
      columnFilters,
      deferredColumnFilters,
      manualFiltering,
      isServerSide,
      dateRollover: engine.dateRollover,
    });

  // 追加(1.13.0 / 差分の表示): baseline と比べた結果(変更の追跡が持つ。比べ終えるたびに版が変わる)と、行の並びの差分の段の
  //   入力(changedOnly = 変更のある行だけ・showRemoved = 削除の行を差し込む)。削除の行はデータの行と同じ条件で絞って並べます
  //   (全体の検索の文字はツリーデータと同じく遅れた値)。削除の行は行グルーピング・ラベル行・ツリーデータのときは差し込みません。
  const laggingTreeGlobalText = useDeferredValue(globalFilterText);
  const treeGlobalText = filtersUrgent ? globalFilterText : laggingTreeGlobalText;
  const diffChangedOnly = diffActive && trackChangesOptions?.changedOnly === true;
  const diffShowRemoved =
    diffActive && trackChangesOptions?.showRemoved === true && !rowGroupingActive && !labelRowEnabled && !treeDataActive;
  const diffShowRemovedBlocked =
    diffActive && trackChangesOptions?.showRemoved === true && (rowGroupingActive || labelRowEnabled || treeDataActive);
  useEffect(() => {
    if (process.env.NODE_ENV === 'production' || !diffShowRemovedBlocked) {
      return;
    }
    trackChangesWarnedRef.current ??= new Set();
    warnOncePerGrid(
      trackChangesWarnedRef.current,
      'diffShowRemovedBlocked',
      '[SpreadsheetGrid] trackChanges の showRemoved は行のグループ化(rowGroup)・ラベル行(labelRow)・ツリーデータ(treeData)と一緒のときは削除の行を表に出しません(件数と getChanges() には入ります)。\n' +
        '[SpreadsheetGrid] trackChanges showRemoved does not show removed rows in the grid together with row grouping (rowGroup), label rows (labelRow) or tree data (treeData). They are still counted and returned by getChanges().',
    );
  }, [diffShowRemovedBlocked]);
  const changeVersion = changeSnapshot.version;
  const diffInfo = useMemo(
    // changeVersion: 比べ終えるたびに読み直す(getDiff は変わる値を返す)。
    () => (diffActive && changeVersion >= 0 ? (changeTracker.getDiff?.() ?? null) : null),
    [diffActive, changeTracker, changeVersion],
  );
  const diffStageInputs = useMemo(
    () =>
      diffInfo && (diffChangedOnly || diffShowRemoved)
        ? {
            diff: diffInfo.result,
            baselineIndex: diffInfo.baselineIndex,
            changedOnly: diffChangedOnly,
            showRemoved: diffShowRemoved,
            filterSortColumns,
            columnFilters: manualFiltering || !filteringAvailable ? EMPTY_DIFF_COLUMN_FILTERS : deferredColumnFilters,
            relativeDateKey,
            globalFilterColumns,
            globalFilterMatch,
            globalText: globalFilterEnabled && !manualFiltering && filteringAvailable ? treeGlobalText : '',
            sort: manualSorting ? EMPTY_DIFF_SORT : uiState.sort,
          }
        : null,
    [
      diffInfo,
      diffChangedOnly,
      diffShowRemoved,
      filterSortColumns,
      manualFiltering,
      filteringAvailable,
      deferredColumnFilters,
      relativeDateKey,
      globalFilterColumns,
      globalFilterMatch,
      globalFilterEnabled,
      treeGlobalText,
      manualSorting,
      uiState.sort,
    ],
  );

  const { order, rowDragOperable, rowDragBlockedByRemovedRows } = useMemo(
    () =>
      rowPipeline.resolveOrder({
        rows,
        labelLayout,
        // 変更(監査 L-02): 非表示列も含めてフィルター / ソートを評価します(バー表示・管理パネルと結果を一致)。
        // 変更(1.0 前の最終チェック FC-08): グルーピング中は表示から外したグループ元列も含めます(グループ元列のソートで
        //   グループごと並び替わる / フィルターで絞れる。旧実装は黙って無視していた)。
        filterSortColumns,
        columnFilters: deferredColumnFilters,
        globalFilteredOrder,
        sort: uiState.sort,
        rowDragAvailable,
        manualFiltering,
        manualSorting,
        relativeDateKey,
        // 追加(1.9.0 / ツリーデータ): 全体を並べず、絞り込んだ行を rows の順で返します(きょうだいの中で並べるのは木の段)。
        treeActive: treeDataActive,
        // 追加(1.13.0 / 差分の表示): changedOnly で変更のある行だけに絞ります。
        diff: diffStageInputs,
        rowKeyGetter: resolvedRowKeyGetter,
      }),
    [
      rowPipeline,
      rows,
      labelLayout,
      filterSortColumns,
      deferredColumnFilters,
      globalFilteredOrder,
      uiState.sort,
      rowDragAvailable,
      manualFiltering,
      manualSorting,
      relativeDateKey,
      treeDataActive,
      diffStageInputs,
      resolvedRowKeyGetter,
    ],
  );

  // ── 行グルーピング stage(grouping ②) ───────────────────
  // sorted order の後段に挿す表示変換です。groupColumns / aggColumns / rowGroupingActive は
  //   columns 節(grouping ③)で導出済みです。rowGroup 列が無ければ groupedDisplay は null に
  //   なり、下の clientSideRowModel は従来の order 直参照へフォールバックします
  //   (非グルーピング経路はバイト等価)。
  // SSRM で rowGroup 列が指定されたときの開発時警告です(例外は投げず、グルーピングを
  //   無視して通常表示を継続します)。
  useEffect(() => {
    if (process.env.NODE_ENV === 'production') {
      return;
    }
    if (isServerSide && groupColumns.length > 0) {
      console.warn(
        '[SpreadsheetGrid] serverSide(dataSource)では行グルーピング(rowGroup)は未対応です。rowGroup 指定を無視して通常表示します。\n' +
          '[SpreadsheetGrid] Row grouping (rowGroup) is not supported with serverSide (dataSource). rowGroup is ignored and rows are shown ungrouped.',
      );
    }
  }, [isServerSide, groupColumns.length]);

  // 追加(label-row ②): 行グルーピングとラベル行の併用は未対応(rowGroup 有効時はラベル行を非表示)の開発時警告。
  useEffect(() => {
    if (process.env.NODE_ENV === 'production') {
      return;
    }
    if (rowGroupingActive && labelRowEnabled) {
      console.warn(
        '[SpreadsheetGrid] 行グルーピング(rowGroup)とラベル行(labelRow)は併用できません。rowGroup 有効中はラベル行を表示しません。\n' +
          '[SpreadsheetGrid] Row grouping (rowGroup) cannot be combined with label rows (labelRow). Label rows are hidden while rows are grouped.',
      );
    }
  }, [rowGroupingActive, labelRowEnabled]);

  // 変更(manual-mode): ラベル行の sortMode は「実際に並べ替えているか」で判定(手動ソート中は非ソート扱い)。
  const sortActive = !manualSorting && uiState.sort.length > 0;
  // 追加(manual-mode): 手動フィルターで rows が 0 件のとき、フィルターが載っていれば「一致する行がありません」
  //   を出す(絞り込みは外部で済んでいるため、rows.length === 0 だけでは区別できない)。
  // 修正(audit RD-8): serverSide もフィルター条件の有無で空状態の文言を分けます(rows は常に空のため、従来は
  //   フィルター結果が 0 件でも noRowsText だった)。
  const filterConditionsActive =
    globalFilterText.trim().length > 0 ||
    Object.keys(uiState.filters.columnFilters).length > 0;
  const manualFilterActive = manualFiltering && filterConditionsActive;
  // 追加(1.9.0 / ツリーデータ): 木の段の入力。絞り込みの条件の文字列は、行の並びと同じく遅れた値から作ります(全体フィルターの
  //   文字は useDeferredValue で遅れ、大きな表では時間分割で当たる。条件だけ先に変わると、前の並びの行が全部「当たった行」に
  //   なって木が一瞬全部開いていた)。時間分割で当てている途中は前の文字列のままです(rowPipeline の pending)。
  const treeFilterSignature = useMemo(
    () =>
      treeDataActive
        ? rowPipeline.resolveTreeFilterSignature({
            manualFiltering: manualFiltering || !filteringAvailable,
            globalText: globalFilterEnabled ? treeGlobalText : '',
            columnFilters: deferredColumnFilters,
            relativeDateKey,
            pending: globalFilterStatus === 'filtering',
            changedOnly: diffChangedOnly,
          })
        : null,
    [
      rowPipeline,
      treeDataActive,
      diffChangedOnly,
      manualFiltering,
      filteringAvailable,
      globalFilterEnabled,
      treeGlobalText,
      deferredColumnFilters,
      relativeDateKey,
      globalFilterStatus,
    ],
  );
  const treeInputs = useMemo(
    () =>
      treeDataActive && treeGetParentKey && treeColumnKey !== undefined
        ? {
            getParentKey: treeGetParentKey,
            column: treeColumnKey,
            defaultOpenDepth: treeDefaultOpenDepth,
            filterSignature: treeFilterSignature,
            sortColumns: filterSortColumns,
            treeOpen: uiState.treeOpen,
          }
        : null,
    [
      treeDataActive,
      treeGetParentKey,
      treeColumnKey,
      treeDefaultOpenDepth,
      treeFilterSignature,
      filterSortColumns,
      uiState.treeOpen,
    ],
  );
  const {
    groupTree,
    groupedDisplay,
    labelDisplay,
    tree: treeStage,
    rowModel: clientSideRowModel,
    removedViewIndexes,
  } = useMemo(
    () =>
      rowPipeline.resolveClientSideRowModel({
        rows,
        order,
        rowGroupingActive,
        labelLayout,
        labelSortMode,
        keepEmptySections: labelKeepEmptySections,
        sortActive,
        getLabel: labelGetLabel,
        groupColumns,
        aggColumns,
        collapsedGroupKeys: uiState.collapsedGroupKeys,
        rowKeyGetter: resolvedRowKeyGetter,
        sort: uiState.sort,
        manualSorting,
        // 追加(1.9.0 / ツリーデータ)
        tree: treeInputs,
        // 追加(1.13.0 / 差分の表示): showRemoved で削除の行を差し込みます。
        diff: diffStageInputs,
      }),
    [
      rowPipeline,
      rows,
      order,
      rowGroupingActive,
      labelLayout,
      labelSortMode,
      labelKeepEmptySections,
      sortActive,
      labelGetLabel,
      groupColumns,
      aggColumns,
      uiState.collapsedGroupKeys,
      resolvedRowKeyGetter,
      uiState.sort,
      manualSorting,
      treeInputs,
      diffStageInputs,
    ],
  );
  // 追加(1.13.0 / 差分の表示): 行番号を飛ばすビューの行(ラベル行 = labelViewIndexes と同じ形。削除の行は行番号を取らない)。
  const numberSkipViewIndexes = labelDisplay?.labelViewIndexes ?? removedViewIndexes ?? undefined;
  // 追加(1.9.0 / ツリーデータ): 木の形の問題(親のキーが rows に無い行・循環・同じキーの行)を開発時に 1 回ずつ知らせます。
  const treeStructure = treeStage?.structure;
  useEffect(() => {
    if (process.env.NODE_ENV === 'production' || !treeStructure || treeDataParts === undefined) {
      return;
    }
    treeDataWarnedRef.current ??= new Set();
    for (const problem of treeDataParts.describeTreeStructureProblems(treeStructure)) {
      warnOncePerGrid(treeDataWarnedRef.current, problem.id, problem.message);
    }
  }, [treeStructure, treeDataParts]);

  // 変更(差し込み式 段階 5): グループ行の部品は機能セット(features.grouping)から(無い構成ではグループ行を作らない)。
  const GroupRow = features.grouping?.BodyGroupRow;
  // 追加(grouping ③): グループ開閉のトグルです(GridBodyLayer のシェブロン / グループ行
  //   ダブルクリックから呼ばれます)。dispatch は安定参照のため本ハンドラも恒久安定です。
  const handleGroupToggle = useCallback(
    (groupKey: string) => {
      dispatch(gridActions.toggleGroupCollapsed(groupKey));
    },
    [dispatch],
  );

  // 注記(DS-3-0): order を直接触る consumer は rowModel シーム(getRowCount / getRow / getSourceIndex /
  //   getRowKey / getGroupRow)越しに参照します。実装は engine/rowPipeline.ts。

  // ── serverSide query 配線(stage ②) ───────────────────
  // clientSide の UI 状態(sort / 列フィルター / グローバルフィルター)から ServerSideQuery を組み立て、
  //   安定 queryKey を導出します。clientSide(isServerSide=false)では空 query 固定です(フックは inert の
  //   ため値は無視されますが、debounce effect を不発にして無駄な再描画を避けます)。
  //   入力欄の value は従来どおり即時 uiState を参照するため、タイピングは即時反映されます。ここで作る
  //   live 値はそのまま渡さず、下で debounce してからフックへ供給します(サーバ送出の合体)。
  const liveServerSideQuery = useMemo(
    () =>
      rowPipeline.resolveServerSideQuery({
        isServerSide,
        globalFilterEnabled,
        globalText: globalFilterText,
        columnFilterEnabled,
        columnFilters,
        sortingEnabled,
        sort: uiState.sort,
        relativeDateKey,
      }),
    [
      rowPipeline,
      isServerSide,
      globalFilterEnabled,
      globalFilterText,
      columnFilterEnabled,
      columnFilters,
      sortingEnabled,
      uiState.sort,
      relativeDateKey,
    ],
  );

  // debounce 済みの query / queryKey です(これをフックへ渡します)。live が変化しても
  //   SERVER_SIDE_QUERY_DEBOUNCE_MS の静止後に一度だけ反映し、キーストロークごとのキャッシュ破棄+
  //   block 0 取り直しを抑止します。初期値は live の初回値で seed し、mount 時のフック queryKey と
  //   一致させて初回 debounce 後の余計な再設定を避けます。
  // 変更(本体分解 E-2): useState × 2 + setTimeout effect を controllers/debouncedValueStore(React 非依存)へ。
  const serverSideQueryStore = engine.serverSideQueryStore;
  useControllerLifecycle(serverSideQueryStore, {
    value: liveServerSideQuery,
    enabled: isServerSide,
  });
  const { query: serverSideQuery, queryKey: serverSideQueryKey } =
    useSyncExternalStore(
      serverSideQueryStore.subscribe,
      serverSideQueryStore.getSnapshot,
      serverSideQueryStore.getSnapshot,
    );

  // 追加(①-3): serverSide(SSRM)の RowModel を供給します。React Hooks 規則によりフックは
  //   無条件に呼びます。dataSource 不在(clientSide)では hook が inert(件数 0 / 取得 no-op)に
  //   なるよう実装済みのため、clientSide 経路は完全に不変です。
  // 変更(差し込み式 段階 5): 行モデルの controller の接続と内蔵エラーバー(「閉じる」状態込み)は機能セットの serverSide
  //   (features/serverSide)へ移しました(元の位置で呼ぶ)。無い構成では dataSource を外す(createSpreadsheetGrid)ので
  //   clientSide のままで、代役は件数 0 の行モデルを返します。
  const serverSide = features.serverSide.useServerSide<T>({
    dataSource,
    rowKeyGetter: resolvedRowKeyGetter,
    query: serverSideQuery,
    queryKey: serverSideQueryKey,
    refreshToken: serverSideRefreshToken,
    refetch: serverSideRefetch,
    onLoadError: onServerSideLoadError,
    onWriteError: onServerSideWriteError,
    // 追加(motion-7 / M-9): セル単位の保存状態(pending → ok | failed)を saveStatusController へ。
    onWriteStateChange: engine.saveStatus.handle,
  });
  // 可視レンジ通知に使う stable 参照(useCallback)だけを抜き出します。serverSide オブジェクト
  //   自体は毎 render 生成のため、effect 依存にはこの requestRange のみを使います。
  const requestServerSideRange = serverSide.requestRange;
  // 追加(1.5.0 / serverSideRefetch="keep"): 取り直しの間に前の行を見せているか。見せている間は編集の開始・貼り付け・削除・
  //   フィルハンドルを止めます(前の行の位置は新しい結果と合わない。行モデルも書かない)。表示(セルの読み取り専用の印 /
  //   aria-readonly / renderCell の readOnly)は変えません(取り直しの一瞬だけ見た目が変わらないように)。
  const refetchingRows = isServerSide && serverSide.refetching;
  // 変更(1.15.0): 読み込み中(loading)も止めます(差し替わる行へ書かないため。表示の読み取り専用の印は変えない)。
  const editLocked = readOnly || refetchingRows || loading;
  // 変更(1.15.0 の実アプリの点検 PG1-01 / PG2-02 / PG5-01): 確定の時点の編集可否(editController)には loading を入れません。
  //   読み込みが始まったときに開いていたエディタは、そのまま打って確定すると書きます(新しい編集の開始・貼り付け・Delete などは
  //   止める)。入れていたときは確定しても書かず、打った文字が知らせなく消えていました。
  const editCommitLocked = readOnly || refetchingRows;
  // 以降の全 consumer(rowModelRef / viewRowCount / keyboard / edit / clipboard / body /
  //   rowHeightStore)はこの rowModel シーム越しで透過に動きます。
  // 変更(label-row ②): serverSide では述語ラッパ(ラベル行の viewIndex で getRow を undefined に倒し
  //   getLabelRow が記述子を返す)を被せます。labelRow 未指定なら従来どおり素の rowModel です。
  const serverSideRowModel = serverSide.rowModel;
  const baseRowModel = useMemo(() => {
    if (!isServerSide) {
      return clientSideRowModel;
    }
    if (labelIsLabelRow && labelGetLabel && labelRowFeature) {
      return labelRowFeature.wrapRowModelWithLabelRows(serverSideRowModel, labelIsLabelRow, labelGetLabel);
    }
    return serverSideRowModel;
  }, [isServerSide, clientSideRowModel, serverSideRowModel, labelIsLabelRow, labelGetLabel, labelRowFeature]);
  // ── 追加(1.10.0): 入力行(newRow)──
  //   実体は engine.newRow(core engine/newRowController。機能 newRow が無ければ代役 = 入力行を足さない)。行モデルの最後に入力行を
  //   1 行足し(getRow は undefined = 件数・集計・コピー・検索・エクスポートに入らない)、下書きは store の view スライスに持ちます。
  //   clientSide + onRowsChange + createRow + rowKeyGetter で readOnly でないときだけ出し、行のグループ化(rowGroup)とは一緒に
  //   使えません(開発時に警告)。
  const newRowParts = features.newRow;
  const newRowGiven = newRow !== undefined && newRow !== false;
  const newRowHasRowGroup = groupedDisplay != null;
  const newRowActive =
    newRowGiven &&
    newRowParts !== undefined &&
    !isServerSide &&
    onRowsChange != null &&
    createRow !== undefined &&
    rowKeyGetter !== undefined &&
    !readOnly &&
    !newRowHasRowGroup;
  // ── 追加(1.15.0): ページ送り(pagination)と読み込み中(loading)──
  //   ページ送りの実体は engine.pagination(core engine/paginationController。機能 pagination が無ければ代役 = 区切らない)。
  //   区切る前の行モデル(baseRowModel)を今のページだけの行モデルに包み(番号はページの中の番号)、入力行はその後ろ = 最後のページ
  //   だけに重ねます。公開の行の番号(ハンドル・通知・renderCell の ctx・aria-rowindex・行番号)は rowModel.pageStart を足した通し番号です。
  const paginationParts = features.pagination;
  const paginationOptions = useMemo(
    () => (paginationParts ? paginationParts.resolvePaginationOptions(pagination) : null),
    [paginationParts, pagination],
  );
  // 行の高さが変わる表(autoHeight)では autoPageSize を使わず pageSize(開発時に 1 回警告)。
  const autoPageSizeWanted = paginationOptions?.autoPageSize === true;
  const autoPageSizeValue =
    autoPageSizeWanted && !autoHeight && paginationParts
      ? paginationParts.resolveAutoPageSize(viewportHeight - headerHeight, rowHeight)
      : null;
  const baseRowCount = baseRowModel.getRowCount();
  const pageWindow = useMemo(
    () =>
      engine.pagination.resolveWindow({
        active: paginationOptions !== null,
        options: paginationOptions,
        rowCount: baseRowCount,
        page: uiState.page,
        pageSize: uiState.pageSize,
        autoPageSize: autoPageSizeValue,
      }),
    [engine, paginationOptions, baseRowCount, uiState.page, uiState.pageSize, autoPageSizeValue],
  );
  const pageRowModel = useMemo(
    () => engine.pagination.wrapRowModel(baseRowModel, pageWindow),
    [engine, baseRowModel, pageWindow],
  );
  // 読み込み中: 行が無ければ骨組みの行(行モデルは空のまま、描く所だけ)、行があれば取り直しと同じ薄くする面と動く線。
  const loadingEmpty = loading && baseRowCount === 0;
  const loadingWithRows = loading && baseRowCount > 0;
  // 入力行は最後のページにだけ出します(ページの行の数には数えない)。読み込み中で行が無い間は出しません。
  const newRowShown =
    newRowActive && !loadingEmpty && (pageWindow === null || pageWindow.page === pageWindow.pageCount - 1);
  const rowModel = useMemo(
    () => engine.newRow.wrapRowModel(pageRowModel, newRowShown),
    [engine, pageRowModel, newRowShown],
  );
  // 区切る前の行モデル(検索・条件付き書式の min / max・列幅の自動調整・行選択のすべて選ぶ)。ページ送りが無ければ rowModel のまま。
  const fullRowModel = pageWindow === null ? rowModel : baseRowModel;
  // このページの先頭の行の通し番号(ページ送りが無ければ 0)。
  const pageStart = rowModel.pageStart ?? 0;

  // 追加(proposals ⑩): 行ホバーの optionally controlled 化です。pointer 由来の現在値は
  //   pointerHoveredRowRef を正本にして同値抑止し(pointerenter は同一行内のセル跨ぎでも来る)、
  //   変化時のみ内部 state(uncontrolled 表示用)の更新と onHoveredRowChange の通知を行います。
  //   setter は恒久安定([] deps)にします — 本 setter は handleCellPointerEnter(GridBodyRow の
  //   memo prop)の依存に入るため、利用側がインライン arrow の onHoveredRowChange を渡すと
  //   参照が毎レンダー変わって全行 memo が破れるためです。不安定値は useEffect で同期する
  //   latest-ref(RS-AS 方式)越しに読みます。
  // 変更(1.15.0 / ページ送り): ページの先頭の行の番号(pageStart)が要るので、行モデルを決めた後へ移しました。
  const isHoverControlled = hoveredRowIndexProp !== undefined;
  // 変更(本体分解 E-6a): ホバー行の正本(同値抑止)/ 内部 state 更新 / onHoveredRowChange 通知は
  //   engine/notifiers.ts の createHoverRowNotifier へ(旧 latest-ref 3 本 + 同期 effect を解消)。
  useControllerLifecycle(engine.hoverRowNotifier, {
    enableRowHover,
    isHoverControlled,
    onHoveredRowChange,
    setHoveredRowIndex,
    rowOffset: pageStart,
  });
  const applyHoveredRowChange = engine.hoverRowNotifier.applyHoveredRowChange;
  // 表示に使うホバー行です(controlled 優先 / enableRowHover: false は常に null)。
  const resolvedHoveredRowIndex = !enableRowHover
    ? null
    : hoveredRowIndexProp !== undefined
      ? // 追加(1.15.0 / ページ送り): hoveredRowIndex prop は通し番号。行はページの中の番号で比べます。
        hoveredRowIndexProp === null
        ? null
        : hoveredRowIndexProp - pageStart
      : hoveredRowIndex;

  // 入力行の描画設定(行番号の読み上げの名前と、列ごとの空の入力行の文字)。
  const newRowPlaceholderOption = typeof newRow === 'object' ? newRow.placeholder : undefined;
  const newRowFirstEditableKey = newRowActive
    ? orderedColumns[resolveFirstEditableColIndex(orderedColumns, readOnly)]?.key
    : undefined;
  const newRowLayer = useMemo(() => {
    if (!newRowActive || newRowParts === undefined) {
      return undefined;
    }
    // 入力行の文言は機能の既定(newRowFeature.localeText)が本体の既定に重ねてあります。
    const texts = localeTexts as FeatureLocaleText<NonNullable<typeof newRowParts.localeText>>;
    return {
      header: texts.newRowHeader,
      draftHeader: texts.newRowDraftHeader,
      placeholder: (column: GridColumn<T>) =>
        newRowParts.resolveNewRowPlaceholder(
          newRowPlaceholderOption,
          texts.newRowPlaceholder,
          column,
          newRowFirstEditableKey,
        ),
    };
  }, [newRowActive, newRowParts, localeTexts, newRowPlaceholderOption, newRowFirstEditableKey]);
  const newRowMissing = newRowGiven
    ? [
        onRowsChange == null ? 'onRowsChange' : null,
        createRow === undefined ? 'createRow' : null,
        rowKeyGetter === undefined ? 'rowKeyGetter' : null,
      ]
        .filter((name) => name !== null)
        .join(' / ')
    : '';
  const newRowWarnedRef = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (process.env.NODE_ENV === 'production' || !newRowGiven || newRowParts === undefined) {
      return;
    }
    newRowWarnedRef.current ??= new Set();
    if (isServerSide) {
      warnOncePerGrid(
        newRowWarnedRef.current,
        'newRowServerSide',
        '[SpreadsheetGrid] newRow は serverSide(dataSource)では使えません(入力行は出ません。行はサーバーに足してから取り直します)。\n' +
          '[SpreadsheetGrid] newRow does not work with serverSide (dataSource). No entry row is shown; add rows on the server and refetch.',
      );
    } else if (newRowHasRowGroup) {
      warnOncePerGrid(
        newRowWarnedRef.current,
        'newRowRowGroup',
        '[SpreadsheetGrid] newRow は行のグループ化(rowGroup)と一緒には使えません(入力行は出ません)。\n' +
          '[SpreadsheetGrid] newRow does not work together with row grouping (rowGroup). No entry row is shown.',
      );
    } else if (newRowMissing !== '') {
      warnOncePerGrid(
        newRowWarnedRef.current,
        'newRowMissing',
        `[SpreadsheetGrid] newRow には ${newRowMissing} が要ります(指定するまで入力行は出ません)。\n` +
          `[SpreadsheetGrid] newRow needs ${newRowMissing}. No entry row is shown until you set it.`,
      );
    }
  }, [newRowGiven, newRowParts, isServerSide, newRowHasRowGroup, newRowMissing]);

  // 追加(SSRM 書き戻し): 編集可否の合成です。serverSide で dataSource.updateRows が無い間は
  //   全セルを編集不可へ倒します(書き戻し先が無い編集セッションは commit 時に静かに破棄される
  //   だけのため、そもそも開かせない)。編集開始の全経路(dblclick / Enter / F2 / 印字キー /
  //   checkbox トグル / clear / paste)と cellState.readOnly(表示)がこの 1 箇所で揃います。
  // 変更(1.9.0 / ツリーデータ): 子を持つ行の集計のある列(aggFunc)のセルは読み取り専用です(集計を出すので、編集・貼り付け・
  //   フィル・Delete の対象外)。形の子の数(行のキーと親のキーが変わらなければ同じ配列)で決めます。
  const treeChildCount = treeStage?.structure.childCount;
  const treeHasAggColumns = aggColumns.length > 0;
  const canEditCell = useMemo(() => {
    if (isServerSide && !serverSide.canUpdateRows) {
      return () => false;
    }
    // 木の列は読み(段の inputs.column)、変わったら作り直すために依存に入れます。
    return treeChildCount !== undefined && treeHasAggColumns && treeColumnKey !== undefined
      ? rowPipeline.resolveTreeCanEditCell(canEditCellProp)
      : canEditCellProp;
  }, [isServerSide, serverSide.canUpdateRows, canEditCellProp, rowPipeline, treeChildCount, treeHasAggColumns, treeColumnKey]);

  // 追加(SSRM 書き戻し): serverSide のセル書き込み口です(dataSource.updateRows 指定時のみ定義)。
  //   定義時、各編集経路(エディタ commit / paste / clear / setValue / checkbox)は rows 再構築
  //   (onRowsChange)の代わりにここへ書きます(楽観更新・ロールバック・失敗通知はフック側)。
  //   undefined = clientSide または書き戻し不可で、各経路は従来どおりです。
  // 変更(1.15.0 / ページ送り): グリッドの中の書き込み(ページの中の番号)はページの先頭の行の番号を足して書きます
  //   (serverSide の行モデルは全部の行の番号)。命令的 API の setCellValues は全部の行の番号のまま(applyServerSideCellEditsAbsolute)。
  const applyServerSideCellEditsAbsolute =
    isServerSide && serverSide.canUpdateRows
      ? serverSide.applyCellEdits
      : undefined;
  const applyServerSideCellEdits = useMemo(
    () =>
      applyServerSideCellEditsAbsolute === undefined || pageStart === 0
        ? applyServerSideCellEditsAbsolute
        : (edits: Parameters<typeof applyServerSideCellEditsAbsolute>[0], onSettled?: (saved: boolean) => void) =>
            applyServerSideCellEditsAbsolute(
              edits.map((edit) => ({ ...edit, viewIndex: edit.viewIndex + pageStart })),
              onSettled,
            ),
    [applyServerSideCellEditsAbsolute, pageStart],
  );


  // ── body context menu(バッチ②) ──────────────────────
  // 追加(バッチ②): ボディ右クリックの委譲ハンドラです。ssg-shell 上の 1 ハンドラで対象セル/行を
  //   DOM(data-row-index / data-ssg-col-key)から逆引きし、getContextMenuItems の項目でメニューを
  //   開きます(memo 済みの行/セルへ props を足さない設計)。opt-in はこの prop の指定そのもので、
  //   未指定・項目空・SSRM 未ロード行ではブラウザ標準メニューへフォールスルーします(空パネルは出さない)。
  //   ヘッダーは [data-row-index] を持たないため必ず早期 return し、列メニューと自然排他になります。
  //   本ハンドラは常時再レンダーされる shell 上に置くため latest-ref 不要(参照安定は不問)です。
  // 追加(1.1.0 / 2026-11-09 実アプリの総点検 AP-33): キーボード(Shift+F10 / メニューキー)でアクティブセルの右クリックメニューを
  //   開きます。メニューはセルの左下に出し、先頭の項目へフォーカスを移します。項目が無い / 行が無い(SSRM の未ロード行など)ときは
  //   開かず false(ブラウザの既定のまま)。セルが描かれていない(画面の外)ときは表の左上に出します。
  // 追加(1.8.0 / 変更の追跡): 右クリックメニューの「変更を取り消す」の項目(params.revertItems)。効いていなければ undefined(空)。
  //   readOnly の間も空(ほかの書き換える項目と同じく、利用者が値を変えられない。別視点のレビュー CT-R5)。
  const buildRevertMenuItems = changeTrackingParts?.buildRevertMenuItems;
  const resolveRevertItems = useMemo(
    () =>
      changeTrackingActive && !readOnly && buildRevertMenuItems
        ? (target: GridContextMenuTarget<T>, isTargetSelected: boolean) =>
            buildRevertMenuItems<T>({
              target,
              isTargetSelected,
              selection: uiState.selection,
              // 追加(1.19.0 / 複数の範囲): 「選択範囲の変更を取り消す」はすべての範囲の和。
              extraSelections,
              rowModel,
              orderedColumns,
              getUnsavedCells: changeTracker.getUnsavedCells,
              trackedColumns: changeTracker.getTrackedColumns(),
              revert: changeTracker.revert,
              texts: localeTexts as Parameters<typeof buildRevertMenuItems>[0]['texts'],
              // 追加(1.16.0 の実アプリの点検 CS1-01): 縦の結合のセルは結合のすべての行を取り消す。
              getSpan: (row, col) => engine.cellSpan.current().getSpan(row, col),
            }) as GridContextMenuItem[]
        : undefined,
    [changeTrackingActive, readOnly, buildRevertMenuItems, uiState.selection, extraSelections, rowModel, orderedColumns, changeTracker, localeTexts, engine],
  );
  // 変更(1.18.0): enableContextMenu="standard" は getContextMenuItems が無くても開く(標準の項目)。
  const contextMenuEnabled =
    enableContextMenu === 'standard' || (enableContextMenu === true && getContextMenuItems !== undefined);
  const openContextMenuForCell = useCallback(
    (cell: CellCoord): boolean => {
      const root = gridRootRef.current;
      const column = orderedColumns[cell.col];
      if (!contextMenuEnabled || !root || !column) {
        return false;
      }
      // 修正(1.1.0 の見直し): 展開行のカードの中の入れ子のグリッドのセルは数えません。
      const cellEl = Array.from(
        root.querySelectorAll<HTMLElement>(`[data-row-index="${cell.row}"] [data-ssg-col-key]`),
      ).find((element) => element.dataset.ssgColKey === column.key && !isInsideDetailCardOf(root, element));
      const rect = (cellEl ?? root).getBoundingClientRect();
      const params = buildCellContextMenuParams<T>({
        cell,
        clientX: rect.left,
        clientY: cellEl ? rect.bottom : rect.top,
        rowModel,
        orderedColumns,
        selection: uiState.selection,
        activeCell: uiState.activeCell,
        // 追加(1.19.0 / 複数の範囲): 足した範囲(params.selectionRanges と、範囲の中か)。
        extraSelections,
        resolveRevertItems,
        resolveDefaultItems: standardContextMenu?.resolveDefaultItems,
      });
      if (!params) {
        return false;
      }
      // 変更(1.18.0): 標準の項目の名前は項目へ広げます(core logic/contextMenuItems)。
      const items = resolveContextMenuItemsToOpen<T>(params, {
        getContextMenuItems,
        standard: enableContextMenu === 'standard',
        expand: expandStandardMenuItem(params),
      });
      if (!items) {
        return false;
      }
      onContextMenuOpen?.(params);
      openContextMenu(params, items, { focus: 'firstItem' });
      return true;
    },
    [
      contextMenuEnabled,
      enableContextMenu,
      getContextMenuItems,
      onContextMenuOpen,
      buildCellContextMenuParams,
      rowModel,
      orderedColumns,
      uiState.selection,
      uiState.activeCell,
      extraSelections,
      openContextMenu,
      resolveRevertItems,
      standardContextMenu,
      expandStandardMenuItem,
      resolveContextMenuItemsToOpen,
    ],
  );

  // 追加(1.1.0 / AP-33 の見直し): キーの操作(keydown)から開くときの入口です。開こうとしたことを控え、開いたときは続けて来る
  //   キーボードの contextmenu(右ボタン以外)を 1 秒の間に 1 回だけ window の capture で止めます(Windows のメニューキーは keyup で
  //   contextmenu を送り、フォーカスはもう表の外の項目かパネルへ移っているため、シェルの onContextMenu には届かないことがある)。
  // 変更(1.1.0 の確かめ直し E): 次のキー操作かポインタの押し下げでも止めるのをやめます(keydown を止めたキーではブラウザが
  //   contextmenu を送らないことがあり、メニューを閉じてすぐ上部のバーの入力欄で Shift+F10 を押すと、そちらの標準のメニューが
  //   1 回止まっていた)。
  const openContextMenuFromKeyboard = useCallback(
    (cell: CellCoord): boolean => {
      const opened = openContextMenuForCell(cell);
      keyboardContextMenuRef.current = { at: performance.now(), opened };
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
    },
    [openContextMenuForCell],
  );

  const handleBodyContextMenu = useCallback(
    (event: ReactMouseEvent<HTMLDivElement>) => {
      // opt-in 判定: マスタースイッチ OFF(既定)/ getContextMenuItems 未指定なら何もしません
      //   (= ブラウザ標準メニュー)。両方そろって初めて独自メニューの検討に入ります。
      if (!contextMenuEnabled) {
        return;
      }
      // 追加(1.1.0 / AP-33): キーボードから来た contextmenu(フォーカスを持つシェルか入力受けが対象で、右ボタンではない。
      //   Chrome は button が -1)。直前にキーで開いたなら標準のメニューを止めるだけ、keydown を経ずに来た(OS がキーを
      //   contextmenu に変える)ならここで開きます。検索欄などシェルの中の入力欄では標準のメニューのまま。
      const target = event.target instanceof Element ? event.target : null;
      const fromShellFocus =
        target !== null && (target === event.currentTarget || target.hasAttribute(IME_INPUT_ATTRIBUTE));
      if (event.nativeEvent.button !== 2 && fromShellFocus) {
        const fromKeyboard = keyboardContextMenuRef.current;
        if (fromKeyboard && performance.now() - fromKeyboard.at < 1000) {
          if (fromKeyboard.opened) {
            event.preventDefault();
          }
          return;
        }
        if (uiState.activeCell && openContextMenuForCell(uiState.activeCell)) {
          event.preventDefault();
        }
        return;
      }
      // 対象(セル / 行番号)の解決は機能側(features/contextMenu)。開かない対象なら null(標準メニューへ)。
      const params = buildBodyContextMenuParams<T>({
        event,
        rowModel,
        orderedColumns,
        selection: uiState.selection,
        activeCell: uiState.activeCell,
        // 追加(1.19.0 / 複数の範囲): 足した範囲(params.selectionRanges と、範囲の中か)。
        extraSelections,
        resolveRevertItems,
        resolveDefaultItems: standardContextMenu?.resolveDefaultItems,
      });
      if (!params) {
        return;
      }

      // 変更(1.18.0): 標準の項目の名前は項目へ広げます。空(または未定義)なら標準メニューへフォールスルー(空パネルは出さない)。
      const items = resolveContextMenuItemsToOpen<T>(params, {
        getContextMenuItems,
        standard: enableContextMenu === 'standard',
        expand: expandStandardMenuItem(params),
      });
      if (!items) {
        return;
      }

      // ここで初めて標準メニューを抑止し、独自メニューを開きます。
      event.preventDefault();
      onContextMenuOpen?.(params);
      openContextMenu(params, items);
    },
    [
      contextMenuEnabled,
      enableContextMenu,
      getContextMenuItems,
      onContextMenuOpen,
      buildBodyContextMenuParams,
      rowModel,
      orderedColumns,
      uiState.selection,
      uiState.activeCell,
      extraSelections,
      openContextMenu,
      openContextMenuForCell,
      resolveRevertItems,
      standardContextMenu,
      expandStandardMenuItem,
      resolveContextMenuItemsToOpen,
    ],
  );

  // 追加(DS-4 ①-(2)): autosize 計測を「単一経路の時間分割(async)」で実行するランナーです。
  //   overlay は遅延表示で、重い時だけ Pending を出し、メインスレッドを塞ぎません
  //   (小規模は overlay 発火前に完了し、体感は従来の同期計測と同一です)。
  // ── 追加(合計行 3A): 合計行のセル値(フィルター後のデータ行 = order から集計。serverSide は values だけ)と、
  //   見出しを出す列。内容が同じなら参照不変(合計行の memo を壊さない)──
  const totalRowCells = useMemo(
    () =>
      totalRowEnabled
        ? engine.resolveTotalRowCells({
            rows,
            // 変更(1.9.0 / ツリーデータ): ツリーデータのときは当たった末端の行だけ(親の集計と二重に数えない)。
            order: isServerSide ? null : treeStage ? treeStage.visibility.matchedLeafOrder : order,
            columns: orderedColumns,
            values: totalRowValues,
          })
        : EMPTY_TOTAL_ROW_CELLS,
    [engine, totalRowEnabled, rows, isServerSide, order, treeStage, orderedColumns, totalRowValues],
  );
  const totalRowLabelColumnKey = useMemo(
    () => (totalRowFeature ? totalRowFeature.resolveTotalRowLabelColumnKey(orderedColumns, totalRowCells) : null),
    [totalRowFeature, orderedColumns, totalRowCells],
  );
  // 追加(見直し): 列幅の自動調整で合計行の表示(値と見出し / 見出しを出す列はその文言)も幅に収めます
  //   (本体の行だけで決めると合計が切れていた)。合計行が無ければ undefined(従来どおり)。
  const totalRowAutosizeTexts = useMemo(() => {
    if (!totalRowEnabled || !totalRowFeature) {
      return undefined;
    }
    const { formatTotalRowCellText, resolveTotalRowCaption } = totalRowFeature;
    const texts = new Map<string, AutosizeTotalRowText>();
    for (const column of orderedColumns) {
      const cell = totalRowCells.get(column.key);
      if (cell) {
        const text = formatTotalRowCellText(column, cell);
        texts.set(column.key, { text, caption: text !== '' ? resolveTotalRowCaption(cell.kind, localeTexts) : undefined });
      } else if (column.key === totalRowLabelColumnKey) {
        texts.set(column.key, { text: totalRowLabel });
      }
    }
    return texts;
  }, [totalRowEnabled, totalRowFeature, orderedColumns, totalRowCells, totalRowLabelColumnKey, totalRowLabel, localeTexts]);
  // 変更(差し込み式 段階 2): ランナーの接続は機能セットの hook(features/columnAutosize.ts)へ移し、この位置で
  //   呼びます(hook の順番は従来どおり)。無い構成では代役(列メニューの項目なし / autoSizeColumns は false 扱い)。
  // 追加(1.0.2 / 2026-11-09 実アプリの総点検 D-02): 列幅の自動調整で状態チップ(conditionalFormat.chips)のセルを
  //   チップの枠(余白とアイコン)ごと測るための中身です。セルの描画(renderCellContent)と同じ ctx でチップを決めます
  //   (選択などの状態は false)。条件付き書式の機能が無い構成では渡しません(チップを出さないので文字だけを測る)。
  // 追加(1.1.0 / 固定行): 列幅の自動調整で測る固定行(上 + 下)。
  const pinnedAutosizeRows = useMemo(
    () => (pinnedTop || pinnedBottom ? [...(pinnedTop ?? []), ...(pinnedBottom ?? [])] : undefined),
    [pinnedTop, pinnedBottom],
  );
  const autosizeChipFeature = features.conditionalFormat;
  const autosizeChipOf = useMemo<AutosizeChipOf<T> | undefined>(() => {
    if (!autosizeChipFeature) {
      return undefined;
    }
    return (row, column, viewIndex) => {
      const chips = column.conditionalFormat?.chips;
      if (!chips) {
        return null;
      }
      const colIndex = orderedColumns.findIndex((candidate) => candidate.key === column.key);
      const value = getCellValue(row, column);
      // 変更(1.1.0 / 固定行の見直し): 固定行は負の index(-1 - 上 + 下の通し番号)で来るので、本体の rowModel を引かず、
      //   描くときと同じ ctx(固定行の中の位置・行キー・pinned)を作ります(rowModel.getRowKey(-1) で rowKeyGetter が落ちていた)。
      if (viewIndex < 0) {
        const pinnedIndex = -1 - viewIndex;
        const pinned = pinnedIndex < pinnedTopCount ? 'top' : 'bottom';
        const index = pinned === 'top' ? pinnedIndex : pinnedIndex - pinnedTopCount;
        const spec = autosizeChipFeature.resolveChipSpec(chips, {
          row,
          rowIndex: index,
          sourceRowIndex: index,
          rowKey: resolvedRowKeyGetter(row, index),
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
      const spec = autosizeChipFeature.resolveChipSpec(chips, {
        row,
        rowIndex: viewIndex,
        // 変更(1.15.0 / ページ送り): 列幅の自動調整は全ページの行で測るので、区切る前の行モデル(番号は通し番号)。
        sourceRowIndex: fullRowModel.getSourceIndex(viewIndex) ?? viewIndex,
        rowKey: fullRowModel.getRowKey(viewIndex) ?? viewIndex,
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
  }, [autosizeChipFeature, fullRowModel, orderedColumns, pinnedTopCount, resolvedRowKeyGetter]);
  // 追加(1.9.0 / ツリーデータ): 木の列は字下げと開閉の印の幅も足します(見えている行の一番深い字下げ)。
  const treeDisplay = treeStage?.display;
  const autosizeCellLeadingWidth = useMemo(
    () => rowPipeline.resolveTreeAutosizeLeadingWidth(treeStage, treeColumnKey),
    [rowPipeline, treeStage, treeColumnKey],
  );
  // 子を持つ行の集計のセルは、自分の値ではなく集計の文字で測ります(合計が切れないように)。
  const autosizeAggregateTextOf = useMemo(
    () => rowPipeline.resolveTreeAutosizeAggregateText(treeStage, localeTexts),
    [rowPipeline, treeStage, localeTexts],
  );
  const columnAutosize = features.columnAutosize.useColumnAutosize<T>({
    // 変更(1.15.0 / ページ送り): 全ページの行で測ります(ページを替えても列の幅が変わらないように)。
    rowModel: fullRowModel,
    gridRootRef,
    columnWidths: effectiveColumnWidths,
    dispatch,
    totalRowTexts: totalRowAutosizeTexts,
    chipOf: autosizeChipOf,
    // 追加(1.1.0 / 固定行): 固定行の値も測ります(本体の行の後)。
    pinnedRows: pinnedAutosizeRows,
    cellLeadingWidth: autosizeCellLeadingWidth,
    aggregateTextOf: autosizeAggregateTextOf,
  });
  const { isAutosizing, runAutosize } = columnAutosize;

  // ── autoSize on data(データ投入時の列幅自動フィット)────────────
  // 変更(本体分解 E-6c): 宣言的トリガー(autoSizeColumns × rows 変化)は controllers/columnAutosizeRunner の
  //   createAutoSizeOnDataTrigger へ(passive = 旧 effect と同じくコミット後・パイプライン再計算済みで計測)。
  useControllerLifecycle(
    engine.autoSizeOnData,
    {
      mode: autoSizeColumns,
      isServerSide,
      rows,
      visibleColumns,
      runAutosize,
      // 追加(1.0.1 / AP-22): display: none の中では測らずに待ち、描かれたら測る。
      gridRootRef,
    },
    'passive',
  );

  // 追加(DS-3-6): ビュー行数の単一ソースを seam(getRowCount)経由へ移します。
  //   値は order.length(= 旧 filteredRows.length)で常に等価。プリミティブ number のため
  //   deps では値比較され、no-op dispatch(order 不変)では同値となり、これを依存に持つ
  //   memo/callback の参照を維持します(11-A 系の参照安定方針に整合)。rowModel を直接 deps に
  //   入れる方式と違い、resolvedRowKeyGetter 変化(order/rows 不変)では再評価されません
  //   (行数は order.length のみに依存するため)。DS-3-1 keyboard / DS-3-3 clipboard と同型です。
  const viewRowCount = rowModel.getRowCount();
  // 追加(1.19.0 / 複数の範囲): 範囲を足した表のセル・行番号・列見出しの印の引き方(すべての範囲の和。範囲が 1 つなら null =
  //   上の 1 つの範囲のまま)。帯ごとに同じ配列を返すので、描いた行は印が変わった行だけ描き直します。
  const selectionLookup = useMemo(
    () =>
      multiRangeActive && multiRangeParts !== undefined && uiState.extraSelections !== undefined
        ? multiRangeParts.createSelectionRangesLookup(
            uiState.selection === null ? uiState.extraSelections : [...uiState.extraSelections, uiState.selection],
            viewRowCount,
            orderedColumns.length,
          )
        : null,
    [multiRangeActive, multiRangeParts, uiState.extraSelections, uiState.selection, viewRowCount, orderedColumns.length],
  );
  // 追加(1.15.0 / ページ送り): 読み上げの行の数(aria-rowcount と本体より下の行の aria-rowindex)。行の aria-rowindex は通し番号なので、
  //   ページ送りのときは全ページの行(入力行を含む)で数えます。
  const ariaBodyRowCount =
    pageWindow === null ? viewRowCount : pageWindow.rowCount + (newRowActive && !loadingEmpty ? 1 : 0);

  // 追加(監査 B-05 補足): 表示行数が減った(rows 差し替え / フィルター / グループ折りたたみ等)とき、
  //   はみ出した activeCell / selection を範囲内へ詰めます(getActiveCell / getSelection が存在しない
  //   行番号を返さないように)。はみ出しが無ければ reducer が同一参照を返し、通知も起きません。
  // 変更(1.0.2 / 2026-11-09 実アプリの総点検 C-02): 列が減ったとき(columns の差し替え / 列を隠す)も同じく詰めます(下部バーに
  //   無い列の番地や範囲が出て、getActiveCell / getSelection が存在しない列を返していた)。
  const viewColCount = orderedColumns.length;
  useEffect(() => {
    dispatch(gridActions.clampSelectionToRowCount(viewRowCount, viewColCount));
  }, [viewRowCount, viewColCount, dispatch]);

  // 追加(1.13.0 のレビュー DB-2): 差分の表示で、アクティブセルの行が削除の行になったら(アクティブセルの行を消した・削除の行を
  //   見せ始めた)、すぐ下(無ければ上)のデータの行へ移します(描く前に移す)。
  useIsomorphicLayoutEffect(() => {
    if (removedViewIndexes === null) {
      return;
    }
    const activeCell = gridStore.getState().activeCell;
    const row = activeCell === null ? null : resolveRowOffRemovedRow(rowModel, activeCell.row);
    if (row !== null) {
      dispatch(gridActions.followActiveRow(row, viewRowCount));
    }
  }, [removedViewIndexes, rowModel, viewRowCount, dispatch, gridStore]);

  // 追加(grouping ④): leaf 行数(グループ行を除くデータ行数)です。行選択の件数・bar summary の
  //   「Rows: X / Y」はこちらを使います(viewRowCount はグループ行込みの表示行数で、仮想化・
  //   ヒットテスト・キーボード境界はそちらが正)。グルーピング無効時は常に同値です。
  // 変更(label-row ②): ラベル行有効時もデータ行数(order.length)です(serverSide のラベル行はサーバー総数に
  //   含まれるため viewRowCount のまま)。
  // 変更(1.9.0 / ツリーデータ): ツリーデータのときは当たった行の数(閉じた中の行も、当たった行の下の行も数え、当たった行までの
  //   親は数えない)。
  // 変更(1.10.0 / 入力行): 入力行は数えません(データの行の数)。
  const leafRowCount = treeStage
    ? treeStage.visibility.matchedCount
    : groupedDisplay || labelDisplay || removedViewIndexes
      ? order.length
      : // 変更(1.15.0 / ページ送り): 区切る前の行の数(入力行は数えない)。
        baseRowCount;

  // 追加(scrollHint minRows): データ量ゲートの適用です。表示行数(viewRowCount)が minRows 未満の
  //   間は scrollHint 全体を待機(null 扱い)にし、ネイティブスクロールバー表示のまま保ちます。
  //   バブルの「行 N / 総行数」やルーラーと同じ行数(グループ行込み・SSRM はサーバー総数)で
  //   判定します。既定 minRows=0 では常に resolvedScrollHint と同値(従来挙動)。
  const activeScrollHint =
    resolvedScrollHint !== null && viewRowCount >= resolvedScrollHint.minRows
      ? resolvedScrollHint
      : null;

  // 派生ビュー: order[i] が「ビュー位置 i の元 rows index(= source index)」です。
  // 変更(DS-3-7): eager な filteredRows 配列 materialize を撤去し、遅延キャッシュ factory に
  //   置き換えます。唯一残る consumer は公開 slotContext.filteredRows(外部スロット契約)のみで、
  //   内部の bar summary は viewRowCount(件数)へ移行済み(DS-3-7)。よって全行配列は外部スロットが
  //   実際に読んだ時だけ materialize すれば足ります(pay-per-use)。
  //   - getFilteredRows は [order, rows] で memo 化され、初回呼び出し時に Array.from を 1 度だけ
  //     実行してキャッシュ。同一世代では参照も安定(従来 eager memo の identity 契約を維持)。
  //   - no-op dispatch(order/rows 不変)では factory 参照が不変 → slotContext memo も安定。
  //   公開型 SpreadsheetGridSlotContext.filteredRows: T[] は不変(getter は透過、consumer 不可視)。
  // 撤去済み(DS-3-0): filteredRowKeys は唯一の consumer だった GridBodyLayer を
  //   rowModel.getRowKey へ移行したため撤去しました(行キーは seam が供給)。
  // 撤去済み(DS-3-3): filteredRowSourceIndexes は最後の source-index consumer だった
  //   clipboard を rowModel.getSourceIndex へ移行したため撤去しました
  //   (edit=DS-3-2 / renderCellContent.setValue=DS-3-2b は移行済み)。source-index 解決は
  //   全て seam の getSourceIndex(i)(= order[i])経由になりました。
  // 変更(1.9.0 の点検 案 A): ツリーデータのときは当たった行(当たった行の下の行を含み、見せる親は入れない。バーの件数と同じ)。
  const filteredRowsOrder = treeStage ? treeStage.visibility.matchedOrder : order;
  const getFilteredRows = useMemo(() => {
    let cache: T[] | null = null;
    return () => (cache ??= Array.from(filteredRowsOrder, (sourceIndex) => rows[sourceIndex]));
  }, [filteredRowsOrder, rows]);

  // ── column measurements ───────────────────────────────
  // 変更(B3): columnVirtualizer の再計測トリガーも flex 解決済み幅で作ります(flex 変化 = viewport
  //   リサイズ等で列幅が変わったとき、仮想化の再計測を確実に発火させるため)。
  const columnMeasurements = useMemo(
    () => buildColumnMeasurements(visibleColumns, effectiveColumnWidths),
    [visibleColumns, effectiveColumnWidths],
  );

  // 注記(10-E): columnMeasurements は columnVirtualizer の再計測トリガーとしてのみ使います。
  //             水平座標の実計算は paneLayout（ペインローカル座標）側へ移行しました。

  // ── 縦スクロール計測(scroll-space 仮想化の駆動) ───────────
  // 変更(scroll-space 仮想化): 縦の行窓出しを @tanstack/react-virtual から、uniform 行高
  //   専用の手書きジオメトリ(logic/verticalGeometry)へ移行しました。
  // 変更理由: 1M 行で innerRowStyle.height = headerHeight + viewRowCount*rowHeight が
  //   ブラウザの要素高さ上限(Chrome ≈ 33.5M px)を超え、scrollHeight がクランプされて
  //   末尾行が到達不能になる機能ブロッカーがありました。物理 DOM 高さを上限内へ圧縮し
  //   (pixel scaling)、物理 scrollTop ↔ 論理オフセットを線形写像します。行高が一様なので
  //   窓出しは純粋な算術に潰れ、実測/二分探索は不要です(横の columnVirtualizer は可変幅で
  //   本当に効くため据え置き)。圧縮不要な行数(論理高さ <= MAX_BODY_PX)では scaleFactor=1 と
  //   なり、行の配置・各種写像は現状と数値的に一致します。
  //   旧 rowVirtualizer はスクロールごとの再レンダー駆動も担っていたため、その役割を
  //   下記の scroll/resize リスナーへ移管します(発火頻度は同等)。

  // 変更(本体分解 E-6b): 初期計測 / scroll リスナー / ResizeObserver / onScroll の rAF 間引き通知は
  //   controllers/scrollSyncController.ts へ(旧 latest-ref 3 本 + effect 2 個を解消)。命令的 API 由来の
  //   スクロール判定(markApiScroll)もコントローラが持ちます。
  const scrollSync = engine.scrollSync;
  useControllerLifecycle(scrollSync, {
    scrollContainerRef,
    setViewState: gridStore.setViewState,
    onScroll,
    // 追加(合計行 3A): viewportHeight は合計行に隠れる分を除いた高さ(無効時 0 = 従来どおり)。
    footerHeight,
  });

  // 変更(10-C): 列の仮想化は「中央ペインの列エントリ」に対して行います。
  // 変更理由: 固定列は中央スクロール対象外。中央ペインの水平スクロール範囲＝
  //           center.totalWidth に合わせ、virtual item の index は
  //           centerEntries 上の index になります。
  //           固定列なしのときは centerEntries が visibleColumns と同順・同座標のため、
  //           従来の列仮想化と完全に一致します。
  const centerEntries = paneLayout.center.entries;

  const columnVirtualizer = useVirtualizerCore({
    horizontal: true,
    count: centerEntries.length,
    getScrollElement: () => scrollContainerRef.current,
    estimateSize: (index) =>
      centerEntries[index]?.paneLocalSize ??
      centerEntries[index]?.column.width ??
      120,
    // 変更(A-2): 横方向も同様に overscan を 4 → 8 に増やし、useFlushSync は false に戻します。
    //   （縦スクロールが主訴ですが、挙動を縦横で揃えておきます。横スクロールが速い場合も
    //     端の列が一瞬抜けるのを overscan で吸収します。）
    overscan: 8,
    useFlushSync: false,
    // 変更(10-G): 中央ペインは左固定ペインぶん右にずれて始まるため、その先頭オフセットを
    //             scrollMargin で補正します（左固定なし時は 0 で従来と一致）。
    scrollMargin: leftPaneTotalWidth,
  });

  const virtualColumns = columnVirtualizer.getVirtualItems();

  // ── auto-height / 縦ジオメトリ ───────────
  // 変更(本体分解 E-3): auto-height の gate / 行高ストア / 行メトリクス / 展開行の帯 / 縦ジオメトリの派生値計算は
  //   engine/verticalLayout.ts(React 非依存)へ、測定フロー(DOM 実測 + ResizeObserver + アンカー補正)は
  //   controllers/autoHeightMeasurer.ts へ移設しました。測定側の version(prefix 更新)/ nonce(内容変化)を
  //   購読し、再計算 / 再測定のトリガーにします。実測キャッシュ(rowKey 単位)も測定側が持ちます。
  // 変更(差し込み式 段階 4): 機能セットに autoHeight が無ければエンジンの代役(測らない)と、auto-height が常に無効の
  //   縦レイアウト。その構成では autoHeight が false で渡ってくる(createSpreadsheetGrid)。
  const autoHeightMeasurer = engine.autoHeightMeasurer;
  const { version: autoHeightVersion, nonce: autoHeightMeasureNonce } =
    useSyncExternalStore(
      autoHeightMeasurer.subscribe,
      autoHeightMeasurer.getSnapshot,
      autoHeightMeasurer.getSnapshot,
    );
  // 未測定行の推定高さ。未指定時は rowHeight。
  const estimateRowHeightValue = estimateRowHeight ?? rowHeight;
  const detailHeightValue = detailRow?.height ?? DEFAULT_DETAIL_ROW_HEIGHT;
  const detailIsExpandable = detailRow?.isExpandable;
  const { resolveVerticalLayout } = engine;
  // 追加(1.15.0 / 読み込み中): 行が無い間は骨組みの行を描きます(縦の配置と本体の層だけに、未ロードの行だけの行モデルを渡す)。
  //   ページ送りのときのラベル行の高さは今のページの中の番号で。
  const loadingPlaceholderCount = loadingEmpty
    ? resolveLoadingPlaceholderRows(viewportHeight - headerHeight, rowHeight)
    : 0;
  const loadingPlaceholderModel = useMemo(
    () => (loadingPlaceholderCount > 0 ? createLoadingPlaceholderRowModel<T>(loadingPlaceholderCount) : null),
    [loadingPlaceholderCount],
  );
  const layoutRowModel = loadingPlaceholderModel ?? rowModel;
  const layoutRowCount = loadingPlaceholderModel ? loadingPlaceholderCount : viewRowCount;
  const pageLabelDisplay = useMemo(
    () => (labelDisplay && pageWindow ? sliceLabelDisplayForPage(labelDisplay, pageWindow) : labelDisplay),
    [labelDisplay, pageWindow],
  );
  const {
    hasAutoHeightColumn,
    autoHeightActive,
    rowHeightStore,
    baseRowMetrics,
    detailExtras,
    detailActive,
    rowMetrics,
    virtualRows,
    virtualRowIndexes,
    detailEntries,
    windowFirstRow,
    windowLastRow,
    physicalBodyHeight,
    bodyLayerTransform,
    bodyLayerTranslateY,
    verticalScaleFactor,
    overlayBaseOffset,
  } = useMemo(
    () =>
      resolveVerticalLayout({
        isServerSide,
        autoHeight,
        visibleColumns,
        viewRowCount: layoutRowCount,
        estimateRowHeight: estimateRowHeightValue,
        rowHeight,
        headerHeight,
        viewportHeight,
        scrollTop,
        rowModel: layoutRowModel,
        measuredHeights: autoHeightMeasurer.measuredHeights,
        autoHeightVersion,
        detailRowEnabled,
        expandedDetailRowKeys: uiState.expandedDetailRowKeys,
        detailHeight: detailHeightValue,
        detailIsExpandable,
        detailIndexCacheRef: detailIndexCacheHolder,
        labelDisplay: pageLabelDisplay,
        labelRowHeight: labelRowHeightOption,
        maxBodyPx,
      }),
    [
      resolveVerticalLayout,
      isServerSide,
      autoHeight,
      visibleColumns,
      layoutRowCount,
      estimateRowHeightValue,
      rowHeight,
      headerHeight,
      viewportHeight,
      scrollTop,
      layoutRowModel,
      autoHeightMeasurer,
      autoHeightVersion,
      detailRowEnabled,
      uiState.expandedDetailRowKeys,
      detailHeightValue,
      detailIsExpandable,
      detailIndexCacheHolder,
      pageLabelDisplay,
      labelRowHeightOption,
      maxBodyPx,
    ],
  );

  // 追加(1.0.1 / 2026-11-09 実アプリの総点検 AP-26): 行だけで論理全高の上限(MAX_BODY_PX。Firefox は view の maxBodyPx)を
  //   超える表(約 50 万行〜。Firefox は約 22 万行〜)では
  //   展開行を描けないので、トグル(▸)を出さず、Enter / Space でも開閉しません(ctx.detail.expandable も false)。
  //   これまではトグルが出たままで、押すと ▾ になるだけでカードは出なかった。絞り込んで行が減れば出ます。
  const effectiveMaxBodyPx = maxBodyPx ?? MAX_BODY_PX;
  const detailDrawable = baseRowMetrics.totalBodyHeight <= effectiveMaxBodyPx;

  // ── セルの結合(1.16.0 / cellSpan) ─────────────────────
  // 追加(1.16.0): 結合の表(core engine/cellSpanController。機能 cellSpan が無ければ代役 = 何もしない表)。serverSide・読み込み中の
  //   骨組み・行を引いている間は結ばない(行のドラッグは始める前に結合を外して描き直す)。描いた表はエンジンの reducer の包み
  //   (選択を広げる・アクティブセルを左上へ)・キー・書き込みが読む。
  const [rowDragging, setRowDragging] = useState(false);
  const cellSpanParts = features.cellSpan;
  const cellSpanBaseIndex = useMemo(
    () =>
      engine.cellSpan.resolve({
        enabled: cellSpanParts !== undefined && !isServerSide && !loadingEmpty,
        rowModel,
        columns: orderedColumns,
        detailOpenRows: detailActive ? detailExtras : null,
        treeColumnKey: treeStage ? treeColumnKey : undefined,
      }),
    [engine, cellSpanParts, isServerSide, loadingEmpty, rowModel, orderedColumns, detailActive, detailExtras, treeStage, treeColumnKey],
  );
  const cellSpanIndex = rowDragging ? INERT_CELL_SPAN_INDEX : cellSpanBaseIndex;
  // 変更(1.16.0 の実アプリの点検 CS6-01): 表が替わったらアクティブセルと選択を寄せ直す(dispatch)。
  useControllerLifecycle(engine.cellSpan, { index: cellSpanIndex, dispatch });
  // 追加(1.19.0 / 複数の範囲): 足した範囲の見張り(core engine/multiRangeSelection。行の差し替えで範囲の端の行のキーが変わった・
  //   列の並びや隠し方が変わった・prop を外したら、足した範囲を外す。機能が無ければ代役 = 何もしない)。
  const orderedColumnKeyList = useMemo(() => orderedColumns.map((column) => column.key), [orderedColumns]);
  useControllerLifecycle(engine.multiRange, {
    enabled: multiRangeActive,
    extraSelections: uiState.extraSelections,
    rowModel,
    columnKeys: orderedColumnKeyList,
    getUiState: gridStore.getState,
    dispatch,
  });
  // 行のドラッグの間は結合を外します(始めるときは同期で描き直す = コントローラが行の位置を控える前に)。
  const handleRowDraggingChange = useCallback(
    (dragging: boolean) => {
      if (dragging) {
        flushSync(() => setRowDragging(true));
      } else {
        setRowDragging(false);
      }
    },
    [],
  );

  // 追加(motion-3 / M-4・M-5): 行の並び替えアニメの実効値。auto-height(行高の実測で transform が動く)と serverSide
  //   (ブロック到着で行が差し替わる)では自動 OFF。root 修飾子(ssg-root--animate-rows)で行要素の transform に
  //   transition を付けます(styles.css。スクロール中は scrollSyncController の修飾子で抑止)。
  // 変更(1.16.0): 結合のある表でも OFF(並び替えで結合が描き直される)。
  const animateRowsActive =
    animateRows && resolvedMotion === 'on' && !autoHeightActive && !isServerSide && !cellSpanBaseIndex.active;
  // 追加(motion-2 / M-8、motion-3): スケルトン行が実行へ差し替わった行(SSRM)と、スクロール以外で現れた行(animateRows)
  //   へ一過性の enter クラスを直付けします(セルが上から順にフェードイン)。両方 OFF なら observer 自体を付けません。
  useControllerLifecycle(engine.rowEnter, {
    scrollContainerRef,
    skeletonEnter: isServerSide && resolvedMotion === 'on',
    mountEnter: animateRowsActive,
  });
  // 追加(motion-6 / M-2): rows の参照が変わったとき、値が変わった描画中のセルへフラッシュ(+ 数値トゥイーン)を直付け
  //   します(highlightChanges。clientSide 専用。DOM は React が更新済みなので、レイアウト effect のこの時点で旧値へ
  //   戻してから補間する)。
  useControllerLifecycle(engine.changeHighlight, {
    enabled: highlightChanges && !isServerSide && resolvedMotion === 'on',
    rows,
    rowKeyGetter: resolvedRowKeyGetter,
    columns: visibleColumns,
    scrollContainerRef,
  });
  // 追加(motion-7 / M-9): SSRM 書き戻しのセル単位の保存状態(data-ssg-save + インジケーター + 失敗チップ)。
  useControllerLifecycle(engine.saveStatus, {
    scrollContainerRef,
    shellRef: gridRootRef,
    enabled: showSaveStatus && isServerSide,
    failedText: localeTexts.saveFailedCell,
  });
  // gate 外フォールバック時の開発時警告(例外は投げず uniform にフォールバック)。
  // 変更(①-3): serverSide では行数に関わらず未対応の旨を警告します(行数上限とは別理由のため
  //   メッセージを分けます)。
  // 変更(1.0.2 / 2026-11-09 実アプリの総点検 G-14): 下の展開行の警告と合わせて、グリッド 1 つにつき種類ごとに 1 回だけ
  //   出します。これまでは絞り込みで行数がしきい値をまたぐたび(上限を超えたままの行数の変化でも)出ていました。
  const devWarnedRef = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (process.env.NODE_ENV === 'production' || !autoHeight || !hasAutoHeightColumn) {
      return;
    }
    devWarnedRef.current ??= new Set();
    if (isServerSide) {
      warnOncePerGrid(
        devWarnedRef.current,
        'autoHeightServerSide',
        '[SpreadsheetGrid] serverSide(dataSource)では auto-height は未対応です(未ロード行の高さが不明なため)。uniform 行高にフォールバックします。\n' +
          '[SpreadsheetGrid] auto-height is not supported with serverSide (dataSource) because rows that are not loaded have no height. Falling back to a uniform row height.',
      );
      return;
    }
    if (viewRowCount > AUTO_HEIGHT_MAX_ROWS) {
      warnOncePerGrid(
        devWarnedRef.current,
        'autoHeightMaxRows',
        `[SpreadsheetGrid] auto-height は ${AUTO_HEIGHT_MAX_ROWS} 行までです(現在 ${viewRowCount} 行)。uniform 行高にフォールバックします。\n` +
          `[SpreadsheetGrid] auto-height supports up to ${AUTO_HEIGHT_MAX_ROWS} rows (currently ${viewRowCount}). Falling back to a uniform row height.`,
      );
    }
  }, [autoHeight, hasAutoHeightColumn, viewRowCount, isServerSide]);
  // 追加(1.15.0 / ページ送り): autoPageSize は行の高さが変わる表では使えない(pageSize で区切る)。
  useEffect(() => {
    if (process.env.NODE_ENV === 'production' || !autoPageSizeWanted || !autoHeight) {
      return;
    }
    devWarnedRef.current ??= new Set();
    warnOncePerGrid(
      devWarnedRef.current,
      'autoPageSizeAutoHeight',
      '[SpreadsheetGrid] pagination の autoPageSize は autoHeight(行の高さが変わる表)では使えません。pageSize で区切ります。\n' +
        '[SpreadsheetGrid] pagination.autoPageSize does not work with autoHeight (rows of varying height). The grid uses pageSize instead.',
    );
  }, [autoPageSizeWanted, autoHeight]);
  // gate 外フォールバックの開発時警告(auto-height と同方針。例外は投げない)。
  useEffect(() => {
    if (process.env.NODE_ENV === 'production' || !detailRowEnabled) {
      return;
    }
    if (detailExtras.length > 0 && !detailActive) {
      devWarnedRef.current ??= new Set();
      warnOncePerGrid(
        devWarnedRef.current,
        'detailMaxBody',
        `[SpreadsheetGrid] 展開行は論理全高(行高合計 + 帯高)が ${effectiveMaxBodyPx}px 以内のときだけ描画します(行数上限超過)。展開状態は保持されますが帯は描かれません。\n` +
          `[SpreadsheetGrid] Detail rows are drawn only while the total height (rows + details) is at most ${effectiveMaxBodyPx}px (too many rows). The expanded state is kept, but the details are not drawn.`,
      );
    }
  }, [detailRowEnabled, detailExtras, detailActive, effectiveMaxBodyPx]);
  // 追加(detail ③): カードの描画(consumer の render へ DetailRowRenderContext を渡す)と、
  //   カードの sticky 左オフセット / 幅(ビューポートの中央可視幅。列合計がそれより狭ければ列合計)。
  const detailRender = detailRow?.render;
  const renderDetailCard = useCallback(
    (entry: GridDetailLayerEntry) => {
      if (!detailRender) {
        return null;
      }
      const rowIndex = entry.virtualRow.index;
      const row = rowModel.getRow(rowIndex) as T | undefined;
      if (row === undefined) {
        return null;
      }
      const ctx: DetailRowRenderContext<T> = {
        row,
        rowKey: entry.rowKey,
        // 変更(1.15.0 / ページ送り): 通し番号。
        rowIndex: rowIndex + (rowModel.pageStart ?? 0),
        sourceRowIndex: rowModel.getSourceIndex(rowIndex) ?? rowIndex,
        collapse: () => detailRows.setExpandedAt(entry.rowKey, rowIndex, false),
      };
      return detailRender(ctx);
    },
    [detailRender, rowModel, detailRows],
  );
  const detailCardStickyLeft = leftPaneTotalWidth + centerLeadingWidth;
  const detailCardWidth = Math.max(
    Math.min(
      viewportWidth - detailCardStickyLeft - rightPaneTotalWidth,
      paneLayout.center.totalWidth,
    ),
    0,
  );
  // 追加(label-row ②): ラベル行の中身の描画(labelRow.render に LabelRowRenderContext を渡す。未指定は
  //   getLabel の文字列を既定スタイルで)と、ペインごとの描画設定(中央ペインだけ中身を描く)。
  //   sticky 左オフセット / 幅は展開行カードと同じ値です。
  const renderLabelRowContent = useCallback(
    (descriptor: GridLabelRow<T>, rowIndex: number, rowKey: GridRowKey): ReactNode => {
      if (labelRender) {
        return labelRender({
          row: descriptor.row,
          rowKey,
          // 変更(1.15.0 / ページ送り): 通し番号(rowIndex はページの中の番号)。
          rowIndex: rowIndex + pageStart,
          sourceRowIndex: descriptor.sourceIndex,
          label: descriptor.label,
          sectionRowCount: descriptor.sectionRowCount,
        });
      }
      return (
        <span className="ssg-label-row-content--default ssg-label-row-default">
          <span className="ssg-label-row-text">{descriptor.label}</span>
        </span>
      );
    },
    [labelRender, pageStart],
  );
  const resolveLabelRowSlot = useCallback(
    (descriptor: GridLabelRow<T>): GridSlotProps | undefined =>
      typeof labelRowClassName === 'function' ? labelRowClassName(descriptor.row) : labelRowClassName,
    [labelRowClassName],
  );
  const labelRowLayerCenter = useMemo<GridBodyLabelRowLayer<T> | undefined>(
    () =>
      labelRowEnabled && labelRowFeature
        ? {
            Row: labelRowFeature.BodyLabelRow,
            renderContent: renderLabelRowContent,
            contentStickyLeft: detailCardStickyLeft,
            contentWidth: detailCardWidth,
            resolveRowSlot: resolveLabelRowSlot,
          }
        : undefined,
    [labelRowEnabled, labelRowFeature, renderLabelRowContent, detailCardStickyLeft, detailCardWidth, resolveLabelRowSlot],
  );
  const labelRowLayerBand = useMemo<GridBodyLabelRowLayer<T> | undefined>(
    () =>
      labelRowEnabled && labelRowFeature
        ? {
            Row: labelRowFeature.BodyLabelRow,
            renderContent: null,
            contentStickyLeft: 0,
            contentWidth: 0,
            resolveRowSlot: resolveLabelRowSlot,
          }
        : undefined,
    [labelRowEnabled, labelRowFeature, resolveLabelRowSlot],
  );
  // 追加(label-row ③.5): 縦スクロール固定(labelRow.sticky)。scrollTop(論理)から「現在セクションのラベル行 /
  //   押し上げ量」を純ロジックで求め、各ペインの固定レイヤーへ渡します。clientSide(labelDisplay あり)のみ。
  // 変更(1.15.0 / ページ送り): ラベル行は今のページの中の番号で決め、ページがラベル行で始まらないときは前のページから続く区切りの
  //   名前を出します(スクロールが先頭のときは出さない。labelViewIndex は負 = ページの中の番号)。
  const carriedStickyLabel = useMemo(() => {
    if (!labelSticky || !labelDisplay || !pageWindow || !labelRowFeature) {
      return null;
    }
    const index = resolveCarriedLabelIndex(labelDisplay.labelViewIndexes, pageWindow);
    const descriptor = index >= 0 ? baseRowModel.getLabelRow?.(index) : undefined;
    if (!descriptor) {
      return null;
    }
    const height =
      typeof labelRowHeightOption === 'function'
        ? labelRowHeightOption(descriptor.row)
        : (labelRowHeightOption ?? rowHeight);
    return {
      viewIndex: index - pageWindow.firstRow,
      height,
      descriptor,
      rowKey: baseRowModel.getRowKey(index) ?? index,
    };
  }, [labelSticky, labelDisplay, pageWindow, labelRowFeature, baseRowModel, labelRowHeightOption, rowHeight]);
  const stickyLabelIndexes = pageLabelDisplay?.labelViewIndexes;
  const hasStickyLabels = (stickyLabelIndexes !== undefined && stickyLabelIndexes.length > 0) || carriedStickyLabel !== null;
  const stickyLabelEntry = useMemo<GridStickyLabelEntry<T> | null>(() => {
    if (!labelSticky || !stickyLabelIndexes || !hasStickyLabels || !labelRowFeature) {
      return null;
    }
    const resolution = resolvePagedStickyLabel(
      labelRowFeature.resolveStickyLabel,
      stickyLabelIndexes,
      carriedStickyLabel,
      rowMetrics,
      physicalToLogicalScrollTop(scrollTop, verticalScaleFactor),
    );
    if (!resolution) {
      return null;
    }
    const carried = carriedStickyLabel !== null && resolution.labelViewIndex === carriedStickyLabel.viewIndex;
    const descriptor = carried ? carriedStickyLabel.descriptor : rowModel.getLabelRow?.(resolution.labelViewIndex);
    if (!descriptor) {
      return null;
    }
    return {
      labelRow: descriptor,
      rowIndex: resolution.labelViewIndex,
      rowKey: carried
        ? carriedStickyLabel.rowKey
        : (rowModel.getRowKey(resolution.labelViewIndex) ?? resolution.labelViewIndex),
      height: resolution.height,
      pushOffset: resolution.pushOffset,
    };
  }, [
    labelSticky,
    stickyLabelIndexes,
    hasStickyLabels,
    carriedStickyLabel,
    labelRowFeature,
    rowMetrics,
    scrollTop,
    verticalScaleFactor,
    rowModel,
  ]);
  // 追加(段階 2 の確かめ直し N4-1): 縦スクロール固定の帯がヘッダーの直下で行を隠す高さ。アクティブセルの追従と
  //   scrollToRow / scrollToCell が、上へ見せる行を帯の裏に置いていた(Ctrl+Home で最初の行がすべて隠れる)ため。
  const stickyTopInset = useMemo<StickyTopInset | undefined>(() => {
    if (!labelSticky || !stickyLabelIndexes || !hasStickyLabels || !labelRowFeature) {
      return undefined;
    }
    const resolveAt = (top: number) =>
      resolvePagedStickyLabel(labelRowFeature.resolveStickyLabel, stickyLabelIndexes, carriedStickyLabel, rowMetrics, top);
    return {
      visibleAt: (logicalScrollTop) => {
        const resolution = resolveAt(logicalScrollTop);
        return resolution ? Math.max(resolution.height - resolution.pushOffset, 0) : 0;
      },
      // 上端が rowTop の行を可視域の先頭に置いたときの帯(その行が属するセクションのラベル。行がラベル行なら無し)。
      coveringRowAt: (rowTop) => resolveAt(rowTop)?.height ?? 0,
    };
  }, [labelSticky, stickyLabelIndexes, hasStickyLabels, carriedStickyLabel, labelRowFeature, rowMetrics]);
  // 追加(label-row ④): 命令的 API(exportCsv / getExportData)へ渡すラベル行のエクスポート設定です。
  //   変更(差し込み式 段階 5): ラベル行の機能が無い構成ではラベル行をデータ行として扱うので渡しません(全部入りでは
  //   labelRowEnabled は「labelRow の 2 つの関数がある」と同じ)。
  const labelRowExport = useMemo(
    () =>
      labelRowEnabled
        ? { isLabelRow: labelIsLabelRow, getLabel: labelGetLabel, exportText: labelExportText }
        : undefined,
    [labelRowEnabled, labelIsLabelRow, labelGetLabel, labelExportText],
  );
  const stickyLabelSlot = useMemo(
    () => resolveSlotProps<CSSProperties>(stickyLabelEntry ? resolveLabelRowSlot(stickyLabelEntry.labelRow) : undefined),
    [stickyLabelEntry, resolveLabelRowSlot],
  );
  // 追加(1.16.0 / セルの結合): 縦の結合の中身を留める上の位置(列見出し + 上の固定行 + 留めたラベル行の見えている高さ)。
  //   変更(別視点のレビュー): 縮めた表(行の高さの合計が上限を超える)は wrapper の translateY ぶん引きます(sticky は transform の
  //   前の位置で留まるため)。
  const spanStickyTop =
    headerHeight +
    (stickyLabelEntry ? Math.max(0, stickyLabelEntry.height - stickyLabelEntry.pushOffset) : 0) -
    bodyLayerTranslateY;
  // 追加(stage ②): serverSide で query(debounced queryKey)が変わったら先頭へスクロールを戻します。
  //   フィルター/ソートで結果セットが総入れ替えされるため、同一 index に別行が来る違和感を避けます。
  //   mount 時は scrollTop が既に 0 のため無害です。clientSide では queryKey が安定空のため不発です。
  // 変更(1.0.2 / 2026-11-09 実アプリの総点検の確かめ直し RV-D3): 前に見た queryKey と比べ、本当に変わったときだけ
  //   戻します。<Activity>(Next.js の画面遷移)で隠して見せると effect が付け直されるので、query が同じでも
  //   先頭へ戻り、`onScroll` に `top: 0` が `'user'` で届いていました(下の展開行を閉じる effect も同じ)。
  const lastServerSideQueryKeyRef = useRef<string | null>(null);
  const lastDetailQueryKeyRef = useRef<string | null>(null);
  useEffect(() => {
    if (!isServerSide) {
      lastServerSideQueryKeyRef.current = null;
      return;
    }
    const previousKey = lastServerSideQueryKeyRef.current;
    lastServerSideQueryKeyRef.current = serverSideQueryKey;
    if (previousKey === serverSideQueryKey) {
      return;
    }
    const el = scrollContainerRef.current;
    if (el) {
      el.scrollTop = 0;
    }
    // 物理 scrollTop の即時 0 化に React state も追従させます(scroll イベント待ちの 1 フレーム遅延回避)。
    setScrollTop(0);
  }, [isServerSide, serverSideQueryKey, setScrollTop]);
  // 追加(detail ④): serverSide で query が変わったら展開行を全て閉じます。
  //   結果セットが総入れ替えされるうえ、serverSide では rowKey の全行走査ができず(未ロード行)、
  //   古い view index のまま別行の下に帯が残る恐れがあるためです。空→空は reducer が no-op に
  //   するので mount 時や clientSide(queryKey 安定空)では何も起きません。
  useEffect(() => {
    if (!isServerSide || !detailRowEnabled) {
      lastDetailQueryKeyRef.current = null;
      return;
    }
    const previousKey = lastDetailQueryKeyRef.current;
    lastDetailQueryKeyRef.current = serverSideQueryKey;
    if (previousKey === serverSideQueryKey) {
      return;
    }
    detailIndexCacheHolder.reset();
    dispatch(gridActions.setExpandedDetailRowKeys(new Set<GridRowKey>()));
  }, [isServerSide, detailRowEnabled, serverSideQueryKey, dispatch, detailIndexCacheHolder]);

  // 追加(①-3 / stage ②): serverSide のとき、描画窓(overscan 込み)の可視レンジを hook へ通知します。
  //   requestRange は即時 touchBlocks + debounce fetch。空窓(末尾 < 先頭)では何もしません。
  //   clientSide では isServerSide=false で早期 return(requestRange 自体も inert で no-op)。
  //   [start, end) の end は排他のため windowLastRow + 1 を渡します。
  //   依存に serverSideQueryKey を含めます: query 変化でフックがキャッシュ破棄した直後、窓 index が
  //   不変でも(画面最上部で件数も不変など)再要求を発火させ、未ロード固着を防ぐためです。
  useEffect(() => {
    if (!isServerSide) {
      return;
    }
    if (windowLastRow < windowFirstRow) {
      return;
    }
    // 変更(1.15.0 / ページ送り): 窓はページの中の番号なので、ページの先頭の行を足して通し番号のブロックを頼みます。
    requestServerSideRange(windowFirstRow + pageStart, windowLastRow + 1 + pageStart);
  }, [
    isServerSide,
    windowFirstRow,
    windowLastRow,
    pageStart,
    requestServerSideRange,
    serverSideQueryKey,
  ]);

  // 変更(本体分解 E-3): auto-height の測定フローは controllers/autoHeightMeasurer へ。update はレイアウト effect
  //   (コミット後・ペイント前)で呼ばれ、旧 effect と同じ deps 組が変わったときだけ実測します。
  useControllerLifecycle(autoHeightMeasurer, {
    scrollContainerRef,
    autoHeightActive,
    // 追加(段階 2 DU-32): 測った高さの下限(基準の行の高さ。セルの器は中身の高さなので、1 行でもこれより低くしない)。
    minRowHeight: rowHeight,
    rowHeightStore,
    rowMetrics,
    rowModel,
    virtualRows,
    viewportHeight,
    version: autoHeightVersion,
    nonce: autoHeightMeasureNonce,
  });

  // 追加(10-C): 各ペインで実際に描画する列エントリ群です。
  //             中央ペインは仮想化済みの部分集合、固定ペインは全エントリを描画します。
  const centerRenderEntries = useMemo<PaneColumnEntry<T>[]>(
    () =>
      virtualColumns
        .map((item) => centerEntries[item.index])
        .filter((entry): entry is PaneColumnEntry<T> => Boolean(entry)),
    [virtualColumns, centerEntries],
  );

  const leftRenderEntries = paneLayout.left.entries;
  const rightRenderEntries = paneLayout.right.entries;

  // 追加(1.16.0 / セルの結合): 行ごとの結合の描き方(機能の部品。中身が同じ行は同じ答え = 行の memo を壊さない)。
  const [cellSpanLayoutResolver] = useState(() => cellSpanParts?.createCellSpanLayoutResolver<T>());
  const cellSpanLayout = useMemo(
    () =>
      cellSpanLayoutResolver && cellSpanIndex.active
        ? cellSpanLayoutResolver({
            index: cellSpanIndex,
            windowFirstRow,
            windowLastRow,
            rowMetrics,
            paneLayout,
            centerRenderEntries,
          })
        : undefined,
    [cellSpanLayoutResolver, cellSpanIndex, windowFirstRow, windowLastRow, rowMetrics, paneLayout, centerRenderEntries],
  );

  // 追加(audit V-05): アクティブセルの DOM id と、シェルの aria-activedescendant。フォーカスはシェル(またはエディタ /
  //   入力受け)に置いたままなので、支援技術へはアクティブセルを aria-activedescendant で伝えます。参照先が描画されて
  //   いないとき(縦横の仮想化で外れた / グループ行・ラベル行・未ロード行)は付けません(存在しない id を指さない)。
  const gridDomId = useId();
  const activeCellDomId = `${gridDomId}-active-cell`;
  // 追加(見直し): 編集中のエディタの DOM id(編集中のセルが aria-owns で子に持つ)。
  const cellEditorDomId = `${gridDomId}-cell-editor`;
  const activeCellForAria = uiState.activeCell;
  // 変更(Solid 版 段階 0-3): 判断は core logic/cellPlacement の isActiveCellRendered(Solid 版と共用)。
  const activeDescendantId = useMemo(
    () =>
      isActiveCellRendered(activeCellForAria, virtualRowIndexes, rowModel, [
        leftRenderEntries,
        centerRenderEntries,
        rightRenderEntries,
      ]) ||
      // 追加(1.16.0): 窓より上の結合の左上・横の窓の外の結合の左の列も描いている。
      (activeCellForAria !== null && cellSpanLayout?.drawsCell(activeCellForAria) === true)
        ? activeCellDomId
        : undefined,
    [
      activeCellForAria,
      virtualRowIndexes,
      rowModel,
      leftRenderEntries,
      centerRenderEntries,
      rightRenderEntries,
      activeCellDomId,
      cellSpanLayout,
    ],
  );

  // ── active cell placement（10-D: ペイン別座標系） ──────
  // 追加(10-D): active cell が属するペインと、そのペインローカル矩形を求めます。
  //             col は logicalIndex（orderedColumns 空間）として扱い、
  //             computeSinglePaneColumnExtent で所属ペイン + ローカル extent を取得します。
  //             left は leadingWidth 非含有のローカル列座標で、描画側で leadingWidth を加算します。
  // 変更(1.0 前の最終チェック FC-10): 位置の解決を関数にして、アクティブセルと編集中のセルの両方に使います。
  // 変更(Solid 版 段階 0-3): 位置の解決は core logic/cellPlacement の resolveCellPlacement(Solid 版と共用)。
  // 変更(1.16.0 / セルの結合): 結合のセルは結合の全体(縦は描画窓の中)を囲みます。
  const activeCellPlacement = useMemo(() => {
    const placement = resolveCellPlacement(uiState.activeCell, viewRowCount, paneLayout, rowMetrics);
    const span =
      placement && cellSpanParts && cellSpanIndex.active
        ? cellSpanParts.resolveCellSpanPlacement(cellSpanIndex, uiState.activeCell, paneLayout, rowMetrics, windowFirstRow, windowLastRow)
        : null;
    return placement && span
      ? { pane: placement.pane, rect: { left: span.left, top: span.top, width: span.width, height: span.height } }
      : placement;
  }, [uiState.activeCell, viewRowCount, paneLayout, rowMetrics, cellSpanParts, cellSpanIndex, windowFirstRow, windowLastRow]);
  // 追加(1.16.0 の別視点のレビュー): アクティブセルが縦に結合したセルか(見えている所にかかっていればスクロールしない)。
  const activeCellSpanned = useMemo(() => {
    const cell = uiState.activeCell;
    if (!cell || !cellSpanIndex.active) {
      return undefined;
    }
    const span = cellSpanIndex.getSpan(cell.row, cell.col);
    return span !== null && span.bottom > span.top;
  }, [uiState.activeCell, cellSpanIndex]);
  // 追加(FC-10): 編集中のセルの位置です。エディタはアクティブセルではなく編集中のセルに重ねます(blur で閉じない custom
  //   エディタで編集中に別のセルを押した / 編集中に selectCell を呼んだとき、エディタだけが押したセルへ動き、中身と書き込み先は
  //   元のセルのままだった)。
  // 変更(1.16.0 / セルの結合): 結合のセルのエディタは結合の幅で、縦の結合は編集を始めたときに見えていた一番上の行に 1 行ぶん
  //   (複数行の text エディタは結合の高さ)。見えていた一番上の行は編集を始めたときに決めます(スクロールで動かさない)。
  const editingSpanRow = useMemo(() => {
    const cell = uiState.editingCell;
    const span = cell && cellSpanIndex.active ? cellSpanIndex.getSpan(cell.row, cell.col) : null;
    if (!span || span.top === span.bottom) {
      return null;
    }
    const visibleTop = physicalToLogicalScrollTop(gridStore.getViewState().scrollTop, verticalScaleFactor);
    let row = Math.max(span.top, Math.min(span.bottom, rowMetrics.rowAtContentY(visibleTop)));
    if (row < span.bottom && rowMetrics.rowTop(row) < visibleTop) {
      row += 1;
    }
    return row;
  }, [uiState.editingCell, cellSpanIndex, gridStore, verticalScaleFactor, rowMetrics]);
  const editingCellPlacement = useMemo(() => {
    const cell = uiState.editingCell;
    const placement = resolveCellPlacement(cell, viewRowCount, paneLayout, rowMetrics);
    const span =
      placement && cell && cellSpanParts && cellSpanIndex.active
        ? cellSpanParts.resolveCellSpanPlacement(cellSpanIndex, cell, paneLayout, rowMetrics, windowFirstRow, windowLastRow)
        : null;
    if (!placement || !cell || !span) {
      return placement;
    }
    const column = orderedColumns[cell.col];
    const editor = column ? resolveColumnEditor(column, rowModel.getRow(cell.row)) : undefined;
    if (editingSpanRow === null || (editor?.type === 'text' && editor.multiline === true)) {
      return { pane: placement.pane, rect: { left: span.left, top: span.top, width: span.width, height: span.height } };
    }
    return {
      pane: placement.pane,
      rect: {
        left: span.left,
        top: rowMetrics.rowTop(editingSpanRow),
        width: span.width,
        height: rowMetrics.cellHeight(editingSpanRow),
      },
    };
  }, [
    uiState.editingCell,
    viewRowCount,
    paneLayout,
    rowMetrics,
    cellSpanParts,
    cellSpanIndex,
    windowFirstRow,
    windowLastRow,
    orderedColumns,
    rowModel,
    editingSpanRow,
  ]);


  // 追加(10-D): 指定ペインに active cell があればそのローカル矩形を、無ければ null を返します。
  const activeCellRectForPane = useCallback(
    (pane: ColumnPane): ActiveCellOverlayRect | null => placementRectInPane(activeCellPlacement, pane),
    [activeCellPlacement],
  );

  // 追加(10-D): editor は editingCell があるときだけ出します。
  // 変更(FC-10): 位置は active cell ではなく編集中のセル(editingCellPlacement)です。
  const editorRectForPane = useCallback(
    (pane: ColumnPane): ActiveCellOverlayRect | null => placementRectInPane(editingCellPlacement, pane),
    [editingCellPlacement],
  );

  // ── viewport sync ────────────────────────────────────
  // 変更(10-G): スクロールのマスターを中央ペインから「共有スクロールコンテナ」へ移行しました。
  //   - totalScrollWidth: コンテンツ全幅（左固定 + 中央 + 右固定）
  //   - leftPaneWidth / rightPaneWidth: sticky 固定ペインに隠れない領域へ active cell を収めるため
  //   - centerLeadingWidth: 中央ペインの先頭幅（左固定なし=rowHeaderWidth / 左固定あり=0）
  // 追加(TH-DK-2): theme prop を実効テーマへ解決します('auto' は prefers-color-scheme 追従)。
  //   ダーク時は root と全ポータル root へ .ssg-theme-dark を付与し、ダークプリセット
  //   (styles.css のトークン一括上書き)を効かせます。ゴースト / ツールチップは各自が
  //   DOM(root への closest / scrollContainer の祖先)から解決するため props 伝播は不要です。
  // 変更(段階 2 DU-13): theme="class" は修飾子 ssg-theme-class(ダークかどうかは CSS が祖先の .dark / data-theme で決める)。
  const themeClassName = useResolvedGridTheme(theme);
  // ポータル root へまとめて付ける修飾子(テーマ + モーション)。各ポータルの prop 名は従来どおり
  //   themeClassName ですが、中身は「root と同じ修飾子クラス群」です。
  const portalClassName = cx(themeClassName, motionClassName) || undefined;

  // 追加(slot-props): classNames / detailRow.className を解決済みスロットへ変換します(署名 memo で
  //   参照安定。利用側がレンダー毎に新しいオブジェクトを渡しても memo 済み子の props は揺れません)。
  const slots = useResolvedGridSlots(classNames);
  const detailCardSlot = useResolvedGridSlot(detailRow?.className);
  // 追加(合計行 3A): totalRow.className(classNames.totalRow に加えて付与)。
  const totalRowSlot = useResolvedGridSlot(totalRowOptions?.className);
  // 追加(合計行 3A): 合計行に入ったら行ホバーを外します(列ヘッダーに入ったときと同じ。直前にいた行を
  //   強調したままにしない)。applyHoveredRowChange は恒久安定なので合計行の memo を崩しません。
  const handleTotalRowPointerEnter = useCallback(() => applyHoveredRowChange(null), [applyHoveredRowChange]);

  // 追加(TT-1): カスタムツールチップの表示制御です(body 直下シングルトン + window 委譲。
  //   複数グリッド同居時はフック内の refCount で共有されます)。
  useGridTooltip(slots.tooltip, gridRootRef);
  // 追加(1.0.1 / 2026-11-09 実アプリの総点検 AP-35): キーボード / タップでアクティブセルになったセルが検査 NG なら、メッセージの
  //   ツールチップをすぐ出します(これまではマウスのホバーでしか出なかった)。編集中は出しません。
  const tooltipActiveRow = uiState.activeCell?.row;
  const tooltipActiveCol = uiState.activeCell?.col;
  const tooltipEditing = uiState.editingCell !== null;
  useEffect(() => {
    if (tooltipActiveRow === undefined || tooltipActiveCol === undefined || tooltipEditing) {
      hideActiveCellTooltip(gridRootRef.current);
      return undefined;
    }
    return scheduleActiveCellTooltip(activeCellDomId, gridRootRef.current);
  }, [tooltipActiveRow, tooltipActiveCol, tooltipEditing, activeCellDomId]);

  const cancelActiveCellFollow = useGridViewportSync({
    scrollRef: scrollContainerRef,
    // 追加(1.0.1 / 2026-11-09 実アプリの総点検 AP-24): 縮めたスクロールで行の数が変わったときに見ている行を保つ(物理の
    //   位置を直したら view スライスへ書き、onScroll の source は 'api')。
    onScrollTopAnchored: (scrollTop) => {
      scrollSync.markApiScroll();
      gridStore.setViewState({ scrollTop });
    },
    columnVirtualizer,
    columnMeasurements,
    totalScrollWidth,
    // 変更(scroll-space 仮想化): content-shrink clamp は物理高さ基準にします。
    physicalBodyHeight,
    headerHeight,
    leftPaneWidth: leftPaneTotalWidth,
    rightPaneWidth: rightPaneTotalWidth,
    centerLeadingWidth,
    // 変更(1.0 前の最終チェック FC-01): 固定ペイン(左 / 右)の active cell も矩形を渡し、縦だけ追従させます(従来は中央ペイン
    //   だけで、固定列で ↓ / Enter と動くと画面の外へ出たまま打ち込めた)。横は中央ペインのときだけ合わせます。
    activeCellRect: activeCellPlacement?.rect ?? null,
    // 追加(1.2.0 / B-04): 並びの変化に付いていって動いたアクティブセルへはスクロールしない。
    isRowFollowMove: engine.activeRowFollow.isFollowMove,
    activeCellPinned: activeCellPlacement !== null && activeCellPlacement.pane !== 'center',
    // 追加(1.16.0 の別視点のレビュー): 縦に結合したセルは、見えている所にかかっていれば縦に動かさない。
    activeCellSpanned: activeCellSpanned,
    // 追加(scroll-jump 対策): 可視化スクロールを「座標が変わったとき」に限定するための座標です
    //   (フィルター確定等のレイアウト再計算による rect 参照変化だけでは発火させない)。
    activeCell: uiState.activeCell,
    // 追加(scroll-space 仮想化): active cell 自動スクロールの論理↔物理換算に使います。
    verticalScaleFactor,
    // 追加(合計行 3A): スクロール可能な高さに足し、行を見せるときは合計行の裏に隠さない。
    footerHeight,
    // 追加(段階 2 の確かめ直し N4-1): 上へ動いたアクティブセルをラベル行の固定の帯の裏に隠さない。
    stickyTopInset,
  });

  // 注記(10-G): 旧実装にあった「中央ペインの scrollTop を transform で固定ペインへ同期する
  //             useEffect」と「固定ペイン上の wheel を中央ペインへ転送する useEffect」は、
  //             縦横スクロールの 1 本化により不要になったため削除しました。
  //             固定列は position: sticky で横方向だけ留まり、縦は共有スクロールで一緒に動きます。

  // ── 行選択(チェックボックス選択)─────────────────────────
  //   controlled の記述子を解決します(rowSelection 優先、無ければ selectedRowKeys の糖衣)。
  const controlledRowSelectionModel = useMemo<RowSelectionModel | undefined>(
    () => {
      if (rowSelectionProp !== undefined) {
        return rowSelectionProp;
      }
      if (selectedRowKeysProp !== undefined) {
        return { type: 'include', rowKeys: selectedRowKeysProp };
      }
      return undefined;
    },
    [rowSelectionProp, selectedRowKeysProp],
  );

  // enableSelectAllRows の既定解決(未指定なら enableRowSelection && multiple)。
  const enableSelectAllRows =
    enableSelectAllRowsProp ??
    (enableRowSelection && rowSelectionMode === 'multiple');

  // 現在の行選択状態(reducer が単一の作業状態。controlled では下の effect で prop を反映)。
  const rowSelectionState = uiState.rowSelection;
  // ヘッダ全選択チェックの 3 状態(none/some/all)。件数は O(1) で求まります。
  // 変更(grouping ④): 総数は leafRowCount(グループ行を除くデータ行数)です。
  // 追加(1.0.1 / 実アプリの総点検 AP-03): clientSide のフィルターで隠れている行があるときは、見出しのチェックボックスは
  //   見えている行だけを選ぶ / 外し(rowSelectionCommands)、3 状態も見えている行だけで数えます。
  // 変更(1.9.0 の点検 案 A): ツリーデータで絞り込んでいるときは、当たった行の下の行も含めた当たった行(見せる親は入れない)。
  const treeVisibility = treeStage?.visibility;
  const filteredDataRows = useMemo(
    () =>
      isServerSide
        ? null
        : treeVisibility
          ? treeVisibility.filtering && treeVisibility.matchedCount < rows.length
            ? { rows, order: treeVisibility.matchedOrder, rowKeyGetter: resolvedRowKeyGetter }
            : null
          : order.length < baseOrder.length
            ? { rows, order, rowKeyGetter: resolvedRowKeyGetter }
            : null,
    [isServerSide, treeVisibility, order, baseOrder.length, rows, resolvedRowKeyGetter],
  );
  // 変更(1.0.1 のレビュー RA-7): 選択・行・並びが同じ間は数え直さない(インラインの rowKeyGetter で描くたびに全件を数えていた)。
  const [countSelectedRowsInOrder] = useState(createSelectedRowsInOrderCounter);
  const selectAllRowsState = useMemo(
    () =>
      filteredDataRows && enableRowSelection
        ? resolveSelectAllState(
            countSelectedRowsInOrder(
              rowSelectionState,
              filteredDataRows.rows,
              filteredDataRows.order,
              filteredDataRows.rowKeyGetter,
            ),
            filteredDataRows.order.length,
          )
        : getSelectAllState(rowSelectionState, leafRowCount),
    [filteredDataRows, enableRowSelection, rowSelectionState, leafRowCount, countSelectedRowsInOrder],
  );

  // 変更(本体分解 E-4c): 選択コミット / ガター選択 / ドラッグ範囲 / 全選択トグル / controlled 同期は
  //   engine/rowSelectionCommands.ts(React 非依存)へ移設しました(旧 latest-ref 4 本 + アンカー ref を解消)。
  const rowSelectionCommands = engine.rowSelectionCommands;
  useControllerLifecycle(
    rowSelectionCommands,
    {
      // 変更(1.15.0 / ページ送り): 区切る前の行モデルと、ページの先頭の行の通し番号(Shift の範囲はページをまたげる)。
      rowModel: fullRowModel,
      rowOffset: pageStart,
      rowSelectionState,
      rowSelectionMode,
      onRowSelectionChange,
      controlledRowSelectionModel,
      leafRowCount,
      filteredDataRows,
      // 追加(1.3.0 / S4-09): 選んだ行が rows から消えたら選択から外す(clientSide)。
      sourceRows: isServerSide ? undefined : { rows, rowKeyGetter: resolvedRowKeyGetter },
      dispatch,
    },
  );
  const { handleGutterRowSelect, handleGutterRowSelectDrag, handleToggleSelectAllRows } =
    rowSelectionCommands;

  // ── セル操作の通知(G-1)─────────────────────────────
  // 追加(G-1): onCellClick / onCellDoubleClick は engine/notifiers.ts の createCellEventNotifier が担います
  //   (イベント時点の最新 args を読むため既定のレイアウト effect で接続)。セルの click ハンドラは恒久安定で、
  //   行 memo を破りません。onActiveCellChange は createActiveCellNotifier(passive = 既存の外部通知と同じ)。
  useControllerLifecycle(engine.cellEventNotifier, {
    rowModel,
    orderedColumns,
    onCellClick,
    onCellDoubleClick,
  });
  const handleCellClick = engine.cellEventNotifier.handleCellClick;
  // 追加(1.2.0 / 2026-11-09 実アプリの総点検 B-04): activeCellFollows: 'row' のとき、並びが変わったらアクティブセルを行の新しい位置へ
  //   動かします(core controllers/activeRowFollowController。レイアウト effect = 描く前に動く)。serverSide は対象外。
  //   変更(1.13.0 の実アプリでの点検 RD3-02 / RD4-08 / RD5-06): 差分の表示の changedOnly では、既定を 'row' にします(baseline の
  //   値へ打ち直して Enter すると、その行が外れて次の変更の行を 1 つ飛ばしていた)。
  const activeRowFollowEnabled = (activeCellFollows ?? (diffChangedOnly ? 'row' : 'position')) === 'row' && !isServerSide;
  useControllerLifecycle(engine.activeRowFollow, {
    enabled: activeRowFollowEnabled,
    activeCell: uiState.activeCell,
    selection: uiState.selection,
    rowModel,
    // 変更(1.2.0 の見直し QG-4): セル / 行の選択のドラッグだけ(列幅のドラッグ中などは付いていく)。
    dragging: uiState.dragState?.type === 'selection' && uiState.dragState.selectionKind !== 'col',
    editing: uiState.editingCell !== null,
    dispatch,
  });
  useControllerLifecycle(
    engine.activeCellNotifier,
    {
      activeCell: uiState.activeCell,
      editingCell: uiState.editingCell,
      rowModel,
      orderedColumns,
      onActiveCellChange,
      followsRow: activeRowFollowEnabled,
      isRowFollowPending: engine.activeRowFollow.isFollowPending,
    },
    'passive',
  );

  // ── pointer interactions ──────────────────────────────
  // 追加(touch): セルダブルクリック処理の latest-ref(定義は下方。useEffect で同期)。
  // 変更(G-1): ダブルクリック元の DOM 標準 MouseEvent も受けます(onCellDoubleClick の params.event)。
  const cellDoubleClickRef = useRef<(cell: CellCoord, event: MouseEvent) => void>(() => {});
  // 追加(1.4.1 / 2026-11-09 実アプリの総点検 AP-11): 編集のコントローラはここで作ります(押したときに開いたままの custom エディタの
  //   編集を終える endEditLeftOpen をポインタのコントローラへ渡すため。最新の状態は下の useGridEditController が渡す)。
  const [editController] = useState(() => createEditController<T>());

  const {
    // 追加(フィルハンドル 1A): ヒットテスト(フィルハンドルのドラッグ)。
    getCellCoordFromClientPoint,
    updateSelectionFromPointer,
    handleCellPointerDown,
    // 追加(touch): タッチ由来の native dblclick を無視するラッパ(参照恒久安定)。
    handleCellDoubleClick: handleCellDoubleClickGuarded,
    handleCellPointerEnter,
    handleNativeDragStart,
    handleRowHeaderPointerDown,
    handleRowHeaderPointerEnter,
    handleColumnHeaderPointerDown,
    handleColumnHeaderPointerEnter,
    handleColumnGroupHeaderPointerDown,
  } = useGridPointerInteractions({
    gridRootRef,
    bodyScrollRef,
    // 追加(touch): セルのダブルクリック処理(handleCellDoubleClickWithController)は本フックより
    //   後ろで定義されるため、useEffect 同期の latest-ref(RS-AS 方式)で渡します。
    onCellDoubleClickRef: cellDoubleClickRef,
    // 追加(1.4.1 / AP-11): 押してフォーカスをルートへ移した後、開いたままの custom エディタの編集を終える。
    endEditLeftOpen: editController.endEditLeftOpen,
    // 追加(1.19.0 / 複数の範囲): Ctrl / ⌘ で範囲を足す(範囲を足せる表だけ)。
    addsSelectionRange: multiRangeActive ? multiRangeParts?.classifyRangeClick : undefined,
    // 追加(10-G): 自動スクロールは共有スクロールコンテナを動かします。
    scrollContainerRef,
    // 追加(10-E): 固定ペインの ref を渡し、clientX のペイン判定に使います。
    leftPaneScrollRef,
    rightPaneScrollRef,
    pointerClientRef,
    autoScrollFrameRef,
    uiState,
    // 追加(Solid 版 段階 0-1): イベントの時点の状態は store から読みます(controllers/liveUiState)。
    getUiState: gridStore.getState,
    dispatch,
    enableRangeSelection,
    // 追加(MS-2): ヘッダー Shift+click ソート(発火口 a)用です。
    //             enableSorting=false 時はガード、orderedColumns で colIndex→key 解決。
    enableSorting: sortingEnabled,
    orderedColumns,
    // 追加(段階 2 の確かめ直し S-N3): アクティブセルが無いときに行番号 / 列見出しを押したときのアクティブセルの列 / 行。
    resolveFirstDataCell: () => resolveFirstDataCell(rowModel, visibleColumns),
    filteredRowsLength: viewRowCount,
    visibleColumnsLength: visibleColumns.length,
    // 変更(10-E): グローバル columnMeasurements / rowHeaderWidth から
    //             ペイン別 geometry + 各ペインの leadingWidth へ切り替えます。
    paneLayout,
    leftLeadingWidth,
    centerLeadingWidth,
    rightLeadingWidth,
    headerHeight,
    // 追加(合計行 3A): 端の自動スクロールの下の帯 / ヒットテストを合計行の上端までにします(無効時 0)。
    footerHeight,
    stickyTopHeight,
    // 変更(auto-height シーム): ヒットテストの行解決は rowMetrics 経由(uniform で従来式と一致)。
    rowMetrics,
    // 追加(scroll-space 仮想化): ヒットテスト clientY→row の物理→論理換算に使います。
    verticalScaleFactor,
    // 追加(UI hover): 行/列ヘッダーホバーの設定 setter と有効化フラグ(行=既定 true / 列=既定 true)。
    // 変更(proposals ⑩): 行の setter は optionally controlled の applyHoveredRowChange(恒久安定)。
    setHoveredRowIndex: applyHoveredRowChange,
    setHoveredColumnIndex,
    enableRowHover,
    enableColumnHeaderHover,
    // 追加(motion-5 / M-6): クロスヘアでは本体セルのホバーで列もホバー列にします。
    enableColumnHover: hoverHighlight === 'cross',
    // 追加(行選択): ガター行選択の有効化とコールバックです。
    enableRowSelection,
    onGutterRowSelect: handleGutterRowSelect,
    onGutterRowSelectDrag: handleGutterRowSelectDrag,
  });

  // ── undo/redo 復元先セルのスクロール追従 ───────────────
  // 追加(undo/redo scroll): undo/redo の復元先アクティブセルを可視化するスクロールです。
  //   スクロール計算の実体(scrollToCellInternal)は imperative handle 部(下方)で定義されるため、
  //   useEffect で同期する latest-ref(RS-AS 方式)越しに rAF tick から読みます。復元の dispatch /
  //   onRowsChange と同一イベント内ではレイアウト(rowMetrics / ペイン幅)が復元後の値へ確定して
  //   いないため、rAF で 1 フレーム遅らせてから align 'auto'(最小スクロール・可視中は no-op)で
  //   可視化します。
  //   既存の activeCell 可視化 effect(useGridViewportSync)との関係: あちらは activeCell 座標の
  //   「変化」にしか反応しない(scroll-jump 対策で座標不変時はスキップ)ため、(a) 復元前後で
  //   activeCell が同一のままスクロール位置だけ遠くにあるケース(編集 → スクロール → Ctrl+Z の
  //   典型動線)、(b) 固定列セル(rect=null)の縦追従、をカバーしません。本追従はその補完で、
  //   既に可視の場合は 'auto' 計算が no-op になるため二重スクロールの実害はありません。
  // 変更(本体分解 E-5): 命令的 API の実体(engine/gridApi)はここで生成し、接続(update)は全 args が揃う下流で
  //   行います。scrollToCellInternal は参照安定で、呼び出し時点の最新 args を読みます(旧 latest-ref 同期 effect は不要)。
  const gridApi = engine.gridApi;
  const scrollRestoredCellIntoView = useCallback(
    (activeCell: CellCoord | null) => {
      if (!activeCell) {
        return;
      }
      requestAnimationFrame(() => {
        gridApi.scrollToCellInternal(activeCell.row, activeCell.col, 'auto');
      });
    },
    [gridApi],
  );

  // ── undo/redo(編集履歴)───────────────────────────────
  // 追加(undo/redo): grid 起点の全データ変更(セル編集 commit / ペースト / renderCell の setValue)を
  //   handleRowsChange(生 onRowsChange のラッパ)へ集約し、変更前 rows の参照スナップショットを
  //   履歴に積みます。以降の各 controller へは onRowsChange の代わりに handleRowsChange を配ります
  //   (onRowsChange 未指定時は undefined のままで、各所の `if (!onRowsChange)` ガード挙動は不変)。
  //   serverSide は rows 配列を持たず undo の適用先がないため無効です。
  // 変更(1.15.0 のレビュー): 読み込み中(loading)も止めます(差し替わる行へ戻さない。積んだ履歴は消さない)。
  const undoRedoEnabled = enableUndoRedo && !readOnly && !loading && !isServerSide;
  // 追加(1.9.0 の点検 T1-03 / T4-01): 元に戻した後のアクティブセルと選択を行のキーで今の並びへ付け替えるための位置の引き方
  //   (ツリーデータで閉じた親の中の行はその親)。
  // 変更(1.15.0 / ページ送り): ページ送りのときは区切る前の行モデルで引き、ほかのページの行ならそのページへ替えます。
  const historyRowLocator = useMemo(() => {
    const locator = createHistoryRowLocator(fullRowModel, treeStage);
    return pageWindow === null ? locator : pageHistoryRowLocator(locator, pageStart, engine.pagination.reveal);
  }, [fullRowModel, treeStage, pageWindow, pageStart, engine]);
  const {
    handleRowsChange,
    // 追加(フィルハンドル 1A): 埋めたあとの選び直し(履歴を積まない差し替え)。
    amendRowsChange,
    // 追加(1.1.0 / AP-14): 命令的 API の applyRows(関数の形 / undoable: false = 履歴を消さず積みもしない)。
    applyRows: applyRowsWithHistory,
    undo: undoRows,
    redo: redoRows,
    canUndo: canUndoRows,
    canRedo: canRedoRows,
    clearHistory: clearUndoHistory,
  } = useGridHistoryController({
    rows,
    // 追加(undo/redo 復元): 履歴エントリへ同梱する現在の UI 状態です。undo/redo 時に
    //   「その編集をしていた場所」へ選択とアクティブセルを戻します。
    selection: uiState.selection,
    activeCell: uiState.activeCell,
    // 追加(1.19.0 / 複数の範囲): 足した範囲も履歴に入れて戻します。
    extraSelections: uiState.extraSelections,
    onRowsChange,
    dispatch,
    enabled: undoRedoEnabled,
    limit: undoHistoryLimit,
    onUndoRedoStateChange,
    // 追加(undo/redo scroll): 復元後に復元先アクティブセルを可視化します。
    onAfterRestore: scrollRestoredCellIntoView,
    // 追加(1.1.0 / AP-14): 外からの更新を挟んだ元に戻すで行を対応づけるキー。未指定は位置(行の数が変わったら取り直さない)
    //   ので、既定の index の getter ではなく利用側の prop をそのまま渡します。
    rowKeyGetter,
    // 追加(1.8.0): グリッドの変更を変更の追跡へ(効いていなければ渡さない)。
    onGridRowsChange: changeTrackingActive ? changeTracker.noteGridRowsChange : undefined,
    rowLocator: historyRowLocator,
    // 追加(1.9.0 の点検 T6-02): 元に戻したアクティブセルは行のキーで付け替えるので、並びに付いていく仕組みに教える。
    noteFollowMove: engine.activeRowFollow.noteFollowMove,
    // 追加(1.10.0 の別視点のレビュー RA-6): 元に戻す / やり直すの前に入力行の下書きを行にする。
    beforeRestore: newRowActive ? engine.newRow.commitDraft : undefined,
  });
  // 追加(1.16.0 / セルの結合): グリッドの書き込み(編集の確定・チェックボックス・貼り付け・切り取り・Delete・置換・Excel のキー・
  //   renderCell の setValue)の後の行に結合の決まりを当てます(縦の結合の左上を書いたら結合のすべての行へ・隠れたセルへの値は
  //   捨てる)。onRowsChange は 1 回なので元に戻すも 1 回。フィルハンドル・元に戻す・applyRows・setCellValues はそのまま。
  //   変更(1.16.0 の別視点のレビュー H2): 結合のほかの行へ写すのは、その行のセルが編集できて検査で拒まれないときだけ。
  const spanRowsChange = useMemo(
    () =>
      handleRowsChange && cellSpanBaseIndex.active
        ? (next: T[]) => {
            const reconciled = engine.cellSpan.reconcileWrites(rows, next, { readOnly, canEditCell, validationTexts: localeTexts });
            // 変更(1.16.0 の実アプリの点検 CS6-01): 結合の決まりで何も変わらなかった書き込みは知らせない(元に戻すも積まない)。
            if (reconciled !== rows) {
              handleRowsChange(reconciled);
            }
          }
        : handleRowsChange,
    [handleRowsChange, cellSpanBaseIndex.active, engine, rows, readOnly, canEditCell, localeTexts],
  );
  // 追加(1.10.0): 入力行の接続(下書きを行にする時 = アクティブセルが入力行から出た・フォーカスがグリッドの外へ出た)。
  //   行にするのは履歴の包み(handleRowsChange)なので、元に戻す 1 回で消えます。
  useControllerLifecycle(engine.newRow, {
    active: newRowActive,
    rows,
    createRow,
    rowKeyGetter,
    handleRowsChange,
    getUiState: gridStore.getState,
    dispatch,
    getViewState: gridStore.getViewState,
    setViewState: gridStore.setViewState,
    gridRootRef,
    scrollContainerRef,
  });
  // 追加(1.15.0 / ページ送り): ページ送りの接続(描いた後に、寄せたページを store へ書き戻す・利用側が替えたページの先頭へ
  //   スクロールを戻す・先頭の行がずれたらアクティブセルを同じ行へ・入力行で行にしてページを超えたら次のページへ)。onPageChange は
  //   外部通知なので passive の effect(前に知らせたページと同じなら呼ばない)。
  useControllerLifecycle(engine.pagination, {
    window: pageWindow,
    options: paginationOptions,
    dispatch,
    getUiState: gridStore.getState,
    scrollContainerRef,
    markApiScroll: scrollSync.markApiScroll,
    onPageChange,
    hasNewRow: newRowActive && !loadingEmpty,
  });
  useEffect(() => {
    engine.pagination.notify();
  });
  // 追加(1.10.0 の実アプリの点検 E2-03 / E3-06): 下書きの変化を newRow.onDraftChange へ(外部通知なので描いた後。前に知らせた
  //   下書きと同じなら呼ばない = 毎回の描画で呼んでも 1 回)。
  const onNewRowDraftChange = typeof newRow === 'object' ? newRow.onDraftChange : undefined;
  useEffect(() => {
    engine.newRow.notifyDraft(onNewRowDraftChange);
  });
  // 追加(1.8.0): 変更の追跡の接続。控えを描いた rows に合わせるのはレイアウト effect(件数のバーを描く前にそろえる)、利用側への
  //   通知(onChangesChange)は passive の effect(外部通知の決まり)。
  useControllerLifecycle(changeTracker, {
    enabled: changeTrackingActive,
    rows,
    columns,
    rowKeyGetter,
    applyRows: applyRowsWithHistory,
    trackRows: trackRowChanges,
    // 追加(1.13.0 / 差分の表示): baseline と比べる(機能 diffView の突き合わせのランナー)。
    baseline: diffActive ? diffBaseline : undefined,
    createRowDiffer: diffViewParts?.createRowDiffer<T>,
  });
  useEffect(() => {
    changeTracker.notifyChanges(onChangesChange);
  });
  // 変更(1.10.0): 行の追加と削除を追っているときは addedCount / removedCount も入れます(追っていなければ 1.9 と同じ形)。
  const unsavedChanges = useMemo(
    () =>
      !changeTrackingActive
        ? null
        : trackRowChanges
          ? {
              rowCount: changeSnapshot.rowCount,
              cellCount: changeSnapshot.cellCount,
              addedCount: changeSnapshot.addedCount,
              removedCount: changeSnapshot.removedCount,
            }
          : { rowCount: changeSnapshot.rowCount, cellCount: changeSnapshot.cellCount },
    [
      changeTrackingActive,
      trackRowChanges,
      changeSnapshot.rowCount,
      changeSnapshot.cellCount,
      changeSnapshot.addedCount,
      changeSnapshot.removedCount,
    ],
  );
  // 本体の行の印(未保存のセルの三角・行番号の点・説明)。効いていなければ undefined(描かない)。
  const describeUnsaved = changeTrackingParts?.describeUnsavedCell;
  type ChangeTrackingTexts = Parameters<NonNullable<typeof describeUnsaved>>[3];
  // 説明の文字を作る関数は文言が変わったときだけ作り直します(行の memo を控えの変化ごとに外さないため)。
  // 変更(1.13.0 / 差分の表示): baseline と比べているときは「変更(前: …)」(差分の言い方)。
  const describeDiff = diffActive ? diffViewParts?.describeDiffCell : undefined;
  type DiffViewTexts = Parameters<NonNullable<typeof describeDiff>>[3];
  const describeUnsavedCell = useCallback(
    (column: GridColumn<T>, row: T, savedValue: unknown) =>
      describeDiff
        ? describeDiff(column, row, savedValue, localeTexts as DiffViewTexts)
        : describeUnsaved
          ? describeUnsaved(column, row, savedValue, localeTexts as ChangeTrackingTexts)
          : '',
    [describeDiff, describeUnsaved, localeTexts],
  );
  // 追加(1.13.0 / showOriginal): 変更のセルに並べる前の値の文字。
  const formatOriginal = diffShowOriginal ? diffViewParts?.formatDiffOriginalText : undefined;
  const describeOriginalValue = useMemo(
    () =>
      formatOriginal
        ? (column: GridColumn<T>, row: T, savedValue: unknown) =>
            formatOriginal(column, row, savedValue, localeTexts as DiffViewTexts)
        : undefined,
    [formatOriginal, localeTexts],
  );
  // 追加(1.13.0 の実アプリでの点検 RD4-02): ▲ ▼(goToNextChange / goToPrevChange)で回った先を読み上げの文字にします(下の
  //   aria-live。フォーカスは ▲ ▼ に残り、削除の行にはアクティブセルを置かないので、着いた所が伝わらなかった)。
  const describeChangeNav = diffActive ? diffViewParts?.describeChangeNavTarget : undefined;
  const announceDiffChangeNav = diffViewParts?.nextChangeNavAnnouncement;
  const announceChangeNav = useCallback(
    (target: ChangeTarget, position: number, total: number) => {
      if (!describeChangeNav || !announceDiffChangeNav) {
        return;
      }
      const text = describeChangeNav(
        target,
        position,
        total,
        rowModel,
        orderedColumns,
        (rowKey, columnKey) => changeTracker.getUnsavedCells(rowKey)?.get(columnKey),
        localeTexts as DiffViewTexts,
      );
      gridStore.setViewState({
        changeNavAnnouncement: announceDiffChangeNav(gridStore.getViewState().changeNavAnnouncement, text),
      });
    },
    [describeChangeNav, announceDiffChangeNav, rowModel, orderedColumns, changeTracker, localeTexts, gridStore],
  );
  // 追加(1.9.0 の実アプリの点検 T1-04 / T3-05。案 A「閉じた親の行番号に点」): ツリーデータの閉じた親で、中に未保存の行が
  //   あるもの(控えか開閉が変わったときだけ求め直す)。
  const treeOpenState = uiState.treeOpen;
  const closedTreeUnsaved = useMemo(
    () =>
      changeTrackingActive && treeStage && (changeSnapshot.rowCount > 0 || changeSnapshot.addedCount > 0)
        ? rowPipeline.getClosedTreeAncestorKeys(treeOpenState, changeTracker.getUnsavedRowKeys())
        : null,
    [changeTrackingActive, treeStage, changeSnapshot, rowPipeline, treeOpenState, changeTracker],
  );
  const unsavedMarks = useMemo(
    () =>
      changeTrackingActive && describeUnsaved
        ? {
            // changeSnapshot.version が変わると作り直す = 行が控えを読み直す(行へ渡すのは行の控えだけ)。
            version: changeSnapshot.version,
            getUnsavedCells: changeTracker.getUnsavedCells,
            trackedColumns: changeTracker.getTrackedColumns(),
            describeCell: describeUnsavedCell,
            rowDescription: diffActive ? (localeTexts as DiffViewTexts).diffChangedRow : (localeTexts as ChangeTrackingTexts).unsavedRow,
            closedTreeUnsaved,
            closedTreeDescription: (localeTexts as ChangeTrackingTexts).unsavedInClosedTreeRow,
            // 追加(1.10.0): グリッドで足した行(行を追っているときだけ)。
            isAddedRow: trackRowChanges ? changeTracker.isAddedRow : undefined,
            addedRowDescription: diffActive
              ? (localeTexts as DiffViewTexts).diffAddedRow
              : (localeTexts as ChangeTrackingTexts).unsavedAddedRow,
            // 追加(1.13.0 / showOriginal): 変更のセルの前の値。
            describeOriginal: describeOriginalValue,
          }
        : undefined,
    [
      diffActive,
      describeOriginalValue,
      changeTrackingActive,
      trackRowChanges,
      describeUnsaved,
      describeUnsavedCell,
      changeSnapshot.version,
      changeTracker,
      localeTexts,
      closedTreeUnsaved,
    ],
  );

  // ── セルの操作(編集の開始 / チェックボックス / 削除 / 全選択)──────────
  // 変更(Solid 版 段階 0-2): 判断と書き込みは core engine/cellCommands(React 非依存。Solid 版と共用)へ移しました。
  //   ここでは参照の安定したインスタンスを作るだけで、最新の状態は編集のコントローラの後の useControllerLifecycle で渡します
  //   (startEditWithValue を受けるため)。呼ばれるのはイベント / 命令的 API の時点なので、レイアウト effect の update で足ります。
  const [cellCommands] = useState(createCellCommands<T>);
  const {
    clearSelectedCells,
    selectEntireGrid,
    toggleCheckbox: toggleCheckboxCell,
    tryStartEdit: tryStartEditCell,
  } = cellCommands;

  // ── clipboard ─────────────────────────────────────────
  // 追加(1.0 前の最終チェック FC-21): コピー範囲(動く点線)のビュー形状の列は、列キーの並びで比べます(列の参照で比べると、
  //   columns をレンダーごとに作り直す利用側では親の再レンダーだけで点線が消えていた)。
  const orderedColumnKeys = useMemo(() => orderedColumns.map((column) => column.key).join('\u0000'), [orderedColumns]);
  // 追加(1.10.0 / Excel のキー): キーごとに効くか(core logic/excelShortcuts)。切り取りは本体、ほかの 6 つは機能 excelShortcuts
  //   (無ければ効かない。開発時に警告)。
  const resolvedExcelShortcuts = useMemo(() => resolveExcelShortcuts(excelShortcuts), [excelShortcuts]);
  const excelShortcutCommandsEnabled =
    features.excelShortcuts !== undefined && usesExcelShortcutCommands(resolvedExcelShortcuts);
  const fillSelectionEnabled = features.excelShortcuts !== undefined && resolvedExcelShortcuts.fillSelection;
  const { isWholeGridSelected, handleCopy, handleCut, handlePaste, pasteText: pasteClipboardText } =
    useGridClipboardController({
      rows,
      // 変更(DS-3-3): filteredRows / filteredRowSourceIndexes 配列 → rowModel シームを渡します
      //   (clipboard consumer 移行)。copy=getRow(i) / paste source 解決=getSourceIndex(i) /
      //   範囲判定=getRowCount() を controller 内で使い分けます。rowModel は DS-3-0 構築済み memo を再利用。
      rowModel,
      // 追加(audit L-01): 列あふれ貼り付けの onColumnsChange は consumer の columns(論理順・非表示列込み)
      //   に overflow 列を足して返すため、props の columns も渡します。
      columns,
      // 変更(10-E): copy/paste/TSV は視覚順（論理 index 空間）で扱うため orderedColumns を渡します。
      //             selection の col は論理 index なので、indexing も orderedColumns に揃える必要があります。
      visibleColumns: orderedColumns,
      uiState,
      // 追加(Solid 版 段階 0-1): イベントの時点の状態は store から読みます(controllers/liveUiState)。
      getUiState: gridStore.getState,
      readOnly: editLocked,
      canEditCell,
      // 追加(audit RD-4): 貼り付けで末尾へ追加した行の rowKey(canEditCell の context)用。
      rowKeyGetter: resolvedRowKeyGetter,
      // 追加(motion-4 / M-3): コピー成功時にコピー元の選択とビュー形状を控えます(動く点線の描画元。
      //   ビュー形状が変わったら描画側が参照比較で無視するため、解除の effect は不要)。
      //   変更(1.10.0 / Excel のキー): 切り取りのときは元のセルの控え(cut)も入れます。
      onCopied: (selection, cut, ranges) =>
        gridStore.setViewState({
          copiedRange: {
            selection,
            // 追加(1.19.0 / 複数の範囲): つないでコピーしたすべての範囲(点線を範囲ごとに描く)。
            ...(ranges === undefined ? {} : { ranges }),
            view: {
              sort: uiState.sort,
              filters: uiState.filters,
              collapsedGroupKeys: uiState.collapsedGroupKeys,
              viewRowCount,
              columns: orderedColumnKeys,
              pageStart: pageWindow?.firstRow ?? 0,
            },
            ...(cut === undefined ? {} : { cut }),
          },
        }),
      // 追加(1.10.0 / Excel のキー): 切り取りが生きているか(点線を描く条件と同じ = 今の見え方のまま)。
      getLiveCopiedRange: () => {
        const copied = gridStore.getViewState().copiedRange;
        const live = gridStore.getState();
        return copied !== null &&
          isCopiedRangeCurrent(copied, {
            sort: live.sort,
            filters: live.filters,
            collapsedGroupKeys: live.collapsedGroupKeys,
            viewRowCount,
            columns: orderedColumnKeys,
            pageStart: pageWindow?.firstRow ?? 0,
          })
          ? copied
          : null;
      },
      onCutPasted: () => gridStore.setViewState({ copiedRange: null }),
      createRow,
      createOverflowColumn,
      // 追加(1.1.0 / AP-09): 貼り付けで書かなかったセルの通知と、そのメッセージの文言。
      onPasteSkipped,
      localeTexts,
      // 追加(1.2.0 / A-08): 1 セルのコピーで選んだ範囲を埋めるか(既定 true)。
      pasteFillsSelection,
      // 追加(1.12.0 / copyHeaders・書式つきコピー): 見出しの行・列のグループの段・text/html の表(機能 richCopy)・色を読む要素・
      //   カラースケールの min / max(条件付き書式の機能があるときだけ。エンジンの memo なので描いた時と同じ値)。
      copyHeaders,
      columnGroupTree,
      richCopy: copyFormat === 'rich' ? features.richCopy : undefined,
      getCopyColorHost: () => gridRootRef.current,
      getConditionalFormatStats: features.conditionalFormat
        ? () => engine.resolveConditionalFormatStats(fullRowModel, orderedColumns)
        : undefined,
      // 変更(undo/redo): paste の変更前 rows を履歴へ積むため、生の onRowsChange ではなく
      //   history controller のラッパを渡します(未指定時は undefined 素通しで挙動不変)。
      onRowsChange: spanRowsChange,
      onColumnsChange,
      // 追加(1.16.0 / セルの結合): 書式つきのコピーの rowspan / colspan。
      cellSpans: engine.cellSpan,
      // 追加(1.19.0 / 複数の範囲): 範囲のつなぎ方・すべての範囲への貼り付け(範囲を足せる表だけ)と、できないときの案内。
      multiRange: multiRangeActive ? multiRangeParts : undefined,
      onMultiRangeUnavailable: multiRangeParts
        ? (kind) =>
            multiRangeParts.showMultiRangeUnavailableNotice({
              root: gridRootRef.current,
              kind,
              activeCell: gridStore.getState().activeCell,
              rowModel,
              columns: orderedColumns,
              texts: localeTexts as FeatureLocaleText<typeof DEFAULT_MULTI_RANGE_SELECTION_LOCALE_TEXT>,
            })
        : undefined,
      // 追加(SSRM 書き戻し): serverSide の paste 書き込み口です(updateRows 指定時のみ定義)。
      applyServerSideCellEdits,
      // 追加(proposals ⑪): コピー(TSV)の出力対象行フィルタです。
      isRowExportable,
      dispatch,
    });

  // ── fill handle(フィルハンドル 1A) ─────────────────────
  // 追加(フィルハンドル 1A): 選択範囲(無ければアクティブセル)の右下の四角を引いて、連続データ / セルのコピーで
  //   埋めます。書き込みは貼り付けと同じ規則(編集可否 / reject / ラベル行・グループ行を飛ばす)で、clientSide は
  //   履歴付きの handleRowsChange、serverSide は書き戻し口(updateRows)へ流します。readOnly・書き込み先なしでは休眠。
  // 変更(差し込み式 段階 2): 中身は機能セットの hook(features/fillHandle.tsx)へ移し、この位置で呼びます(hook の
  //   順番は従来どおり)。機能セットに無ければ代役(何も描かない)が受け、prop は何もしません(開発時に警告)。
  const fill = features.fillHandle.useFillHandle<T>({
    fillHandle,
    readOnly: editLocked,
    isServerSide,
    rows,
    rowModel,
    orderedColumns,
    uiState,
    serverSideQueryKey,
    serverSideRefreshToken,
    canEditCell,
    dispatch,
    getCellCoordFromClientPoint,
    scrollContainerRef,
    gridRootRef,
    footerHeight,
    stickyTopHeight,
    handleRowsChange,
    amendRowsChange,
    applyServerSideCellEdits,
    viewRowCount,
    paneLayout,
    rowMetrics,
    windowFirstRow,
    windowLastRow,
    detailActive,
    detailExtras,
    viewportHeight,
    scrollTop,
    verticalScaleFactor,
    headerHeight,
    overlayBaseOffset,
    portalClassName,
  });

  // ── keyboard ──────────────────────────────────────────
  // ── 追加(F-3): 条件付き書式の列ごとの min / max(ビュー行から集計。内容が同じなら参照不変 = 行 memo を壊さない)──
  // 変更(差し込み式 段階 2): 機能セットに条件付き書式が無ければエンジンの代役が常に空を返します。
  const conditionalFormatFeature = features.conditionalFormat;
  // 変更(1.15.0 / ページ送り): min / max は全ページの行で(ページを替えてもデータバーの長さと色が変わらないように)。
  const conditionalFormatStats = useMemo(
    () => engine.resolveConditionalFormatStats(fullRowModel, orderedColumns),
    [engine, fullRowModel, orderedColumns],
  );
  const totalRowExport = useMemo(
    () => (totalRowEnabled ? { cells: totalRowCells, label: totalRowLabel } : undefined),
    [totalRowEnabled, totalRowCells, totalRowLabel],
  );
  // 追加(1.1.0 / 固定行): エクスポートの includePinnedRows で出す固定行(上 / 下)。
  const pinnedRowsExport = useMemo(
    () =>
      pinnedTop || pinnedBottom
        ? { top: pinnedTop ?? [], bottom: pinnedBottom ?? [], bottomAfterTotal: pinnedBelowTotal }
        : undefined,
    [pinnedTop, pinnedBottom, pinnedBelowTotal],
  );
  // ── 追加(F-2): セル内検索 ──
  //   実体は engine.find(controllers/findController。走査は時間分割)。React はスナップショットを購読し、既定セルの
  //   描画でヒットを <mark> にし、右上の検索バー(GridFindBar)を出します。Ctrl/Cmd+F は keyboardController 経由。
  // 変更(差し込み式 段階 2): 機能セットに find が無ければ prop は何もせず(開発時に警告)、engine.find は何もしない
  //   代役(常に閉じたまま)です。Ctrl/Cmd+F も横取りしません(ブラウザの検索に任せる)。
  const findEnabled = find !== false && find !== undefined && features.find !== undefined;
  const findOptions = typeof find === 'object' ? find : null;
  const findShortcut = findEnabled && (findOptions?.shortcut ?? true);
  const findCaseSensitive = findOptions?.caseSensitive ?? false;
  const FindBar = features.find?.FindBar;
  const splitTextByFindRanges = features.find?.splitTextByFindRanges;
  const findSnapshot = useSyncExternalStore(engine.find.subscribe, engine.find.getSnapshot, engine.find.getSnapshot);
  const findIndex = findSnapshot.index;
  const findCurrentIndex = findSnapshot.currentIndex;
  // 追加(1.12.0 / 検索と置換): find={{ replace: true }} の置換の段(engine.findReplace。機能 findReplace)。clientSide で
  //   書き込み先(onRowsChange)があり、読み取り専用でないときだけ出します(serverSide は開発時に警告して検索だけ)。
  const findReplaceParts = features.findReplace;
  const findReplaceWanted = findEnabled && findOptions?.replace === true && findReplaceParts !== undefined;
  const findReplaceEnabled = findReplaceWanted && !isServerSide && !editLocked && handleRowsChange !== undefined;
  const findReplaceSnapshot = useSyncExternalStore(
    engine.findReplace.subscribe,
    engine.findReplace.getSnapshot,
    engine.findReplace.getSnapshot,
  );
  const openFindFromShortcut = useCallback(() => {
    // 置換が使える表は閉じていた検索バーを置換の段を閉じた形で開きます(開いていればそのまま)。
    if (findReplaceEnabled) {
      engine.findReplace.open(false);
      return;
    }
    engine.find.open();
  }, [engine, findReplaceEnabled]);
  const openFindReplaceFromShortcut = useCallback(() => {
    engine.findReplace.open(true);
  }, [engine]);
  // 追加(1.9.0 / ツリーデータ): 閉じた中の行も探します(全部開いた行モデル。開閉では作り直さない)。印は表のビューの行へ写し
  //   (閉じた中の行は -1 = 描かない)、移るときは親を開いてそのセルを選びます(gridApi.revealCell。開いたら次の描画で)。
  const findTreeAllOpenDisplay = treeStage ? rowPipeline.getTreeAllOpenDisplay() : null;
  const findTreeRowModel = treeStage ? rowPipeline.getTreeAllOpenRowModel() : null;
  // 変更(1.15.0 / ページ送り): 全ページを探します(当たりの行は通し番号。ほかのページの当たりへはハンドルの selectCell がページを
  //   替えて移る)。
  const findSearchRowModel = findTreeRowModel ?? fullRowModel;
  const findToViewRow = useMemo(
    () =>
      treeDisplay && findTreeAllOpenDisplay
        ? (rowIndex: number) => treeDisplay.viewIndexOf[findTreeAllOpenDisplay.order[rowIndex] ?? -1] ?? -1
        : undefined,
    [treeDisplay, findTreeAllOpenDisplay],
  );
  // 追加(1.16.0 / セルの結合): 検索で結合に隠れたセルを数えない判定(結合の表 = ページの行の数・展開行の開閉・列が変われば作り直す)。
  const findDetailKeys = detailActive ? uiState.expandedDetailRowKeys : null;
  const findPageSize = pageWindow?.pageSize ?? null;
  const findIsHiddenCell = useMemo(
    () =>
      cellSpanBaseIndex.active
        ? (rowIndex: number, colIndex: number) =>
            engine.cellSpan.resolveFull(findSearchRowModel, findPageSize, findDetailKeys).isCovered(rowIndex, colIndex)
        : undefined,
    [cellSpanBaseIndex, engine, findSearchRowModel, findPageSize, findDetailKeys],
  );
  useControllerLifecycle(engine.find, {
    enabled: findEnabled,
    rowModel: findSearchRowModel,
    columns: orderedColumns,
    caseSensitive: findCaseSensitive,
    // 追加(1.0.2 / レビュー QB-1): 条件付き書式の機能が無ければチップもデータバーも描かれないので、値の文字を探す。
    conditionalFormat: features.conditionalFormat !== undefined,
    toViewRow: findToViewRow,
    // 追加(1.11.0 / 複数選択): 複数選択のセルの文字の区切り(チップの印と同じ位置)。
    multiSelectSeparator: localeTexts.multiSelectSeparator,
    // 追加(1.12.0 / 検索と置換): 「選んだ範囲だけ」の範囲(件数・印・↑↓ も範囲の中だけ)。
    scope: findReplaceSnapshot.scope,
    // 追加(1.16.0 / セルの結合): 結合に隠れたセルは数えない(結合は 1 つのセルとして 1 回。ページ送りではページごとに結ぶ)。
    //   変更(1.16.0 の別視点のレビュー): 結合の表が変わったら(ページの行の数・展開行の開閉・列)探し直す(関数を memo で控える)。
    isHiddenCell: findIsHiddenCell,
    // カレントのヒットへ: クリック相当の単一選択 + 可視化スクロール(命令的 API と同じ経路)。
    // 変更(1.9.0 の点検 T3-02 / T6-09): 打っている途中の移動('query')で開いた親は、次の文字の移動で閉じ直す。
    onNavigate: (rowIndex: number, colIndex: number, cause: FindNavigateCause) => {
      if (findTreeRowModel) {
        const rowKey = findTreeRowModel.getRowKey(rowIndex);
        if (rowKey !== undefined) {
          gridApi.revealCell(rowKey, colIndex, cause === 'query');
        }
        return;
      }
      gridApi.handle.selectCell(rowIndex, colIndex, { scrollIntoView: true });
    },
    onChange: onFindChange,
  });
  const closeFindAndRefocus = useCallback(() => {
    engine.find.close();
    gridRootRef.current?.focus({ preventScroll: true });
  }, [engine]);
  useControllerLifecycle(engine.findReplace, {
    enabled: findReplaceEnabled,
    find: engine.find,
    rows,
    rowModel: findSearchRowModel,
    columns: orderedColumns,
    caseSensitive: findCaseSensitive,
    conditionalFormat: features.conditionalFormat !== undefined,
    multiSelectSeparator: localeTexts.multiSelectSeparator,
    validationTexts: localeTexts,
    toViewRow: findToViewRow,
    // 追加(1.16.0 の実アプリの点検 CS1-05): すべて置換は結合を 1 つと数える(検索と同じ)。
    isHiddenCell: findIsHiddenCell,
    readOnly: editLocked,
    canEditCell,
    // 履歴付きの onRowsChange(元に戻すが 1 回・変更の追跡の印も付く)。
    commitRows: (nextRows: T[]) => spanRowsChange?.(nextRows),
    // 変更(1.15.0 / ページ送り): 選んだ範囲は通し番号で(探す行モデルが全ページのため)。
    getSelection: () =>
      pageStart === 0
        ? gridStore.getState().selection
        : shiftSelectionRows({ activeCell: null, selection: gridStore.getState().selection }, pageStart).selection,
    // 追加(1.19.0 / 複数の範囲): すべての範囲(通し番号)。範囲を足せない表では渡さない(今までどおり 1 つの範囲)。
    getSelectionRanges: multiRangeActive
      ? () =>
          getSelectionRanges(gridStore.getState()).map((range) =>
            pageStart === 0 ? range : (shiftSelectionRows({ activeCell: null, selection: range }, pageStart).selection ?? range),
          )
      : undefined,
    viewRowCount: fullRowModel.getRowCount(),
    viewSignature: [uiState.sort, uiState.filters, uiState.collapsedGroupKeys, orderedColumnKeys],
  });
  const findReplaceWarnedRef = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (process.env.NODE_ENV === 'production' || !findReplaceWanted || !isServerSide) {
      return;
    }
    findReplaceWarnedRef.current ??= new Set();
    warnOncePerGrid(
      findReplaceWarnedRef.current,
      'findReplaceServerSide',
      '[SpreadsheetGrid] find の replace は serverSide(dataSource)では使えません(検索だけを出します)。\n' +
        '[SpreadsheetGrid] find.replace does not work with serverSide (dataSource). Only find is shown.',
    );
  }, [findReplaceWanted, isServerSide]);
  // 「選んだ範囲だけ」の範囲(表のビューの行 × 列)。置換の段を開いているときだけ描きます。
  const findScope = findSnapshot.open ? findReplaceSnapshot.scope : null;

  // 変更(Solid 版 段階 1-3): 展開トグル列のセルでの Enter / Space の開閉(dogfood DU-04。読み込み済みで開閉できる行だけ)と、
  //   展開行のカードと Tab の順(段階 2 C-N2。最終列の Tab はその行のカードが開いていればカードの最初の要素へ、カードの最後の
  //   要素の Tab は表の外へ、Shift+Tab は逆順)は core controllers/detailRowController。カードが 1 枚も描かれていなければ
  //   従来どおり既定の動きです。
  const hasDetailCards = detailRowEnabled && detailEntries.length > 0;
  useControllerLifecycle(detailRows, {
    rowModel,
    orderedColumns,
    hasCards: hasDetailCards,
    drawable: detailDrawable,
    isExpandable: detailIsExpandable,
    detailIndexCache: detailIndexCacheHolder,
    getUiState: gridStore.getState,
    dispatch,
    scrollContainerRef,
    gridRootRef,
    tableExitRef,
    scrollCellIntoView: scrollRestoredCellIntoView,
  });
  const handleDetailCardKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLDivElement>, viewRowIndex: number) =>
      detailRows.handleCardKeyDown(event.nativeEvent, event.currentTarget, viewRowIndex),
    [detailRows],
  );
  const handleTableExitFocus = useCallback(
    (event: FocusEvent<HTMLSpanElement>) => detailRows.handleTableExitFocus(event.relatedTarget),
    [detailRows],
  );

  // 追加(dogfood DF-08): スクロールする要素そのものにフォーカスが来たら(余白やスクロールバーのクリックなど)、シェルへ移します。
  const handleScrollContainerFocus = useCallback(
    (event: FocusEvent<HTMLDivElement>) => {
      if (event.target === event.currentTarget) {
        gridRootRef.current?.focus({ preventScroll: true });
        // 追加(1.4.1 / AP-11 のレビュー): 表の余白を押したときも、開いたままの custom エディタの編集を終えます。
        editController.endEditLeftOpen();
      }
    },
    [editController],
  );

  // 追加(dogfood DU-01): PageUp / PageDown の移動先です(見えている本体の高さ 1 画面ぶん先の行。展開行の帯 / auto-height の
  //   行の高さも行メトリクスで数える)。
  const resolvePageRow = useCallback(
    (fromRow: number, direction: 1 | -1): number => {
      const pageHeight = Math.max(viewportHeight - headerHeight, rowHeight);
      // 変更(1.0.2 / 2026-11-09 実アプリの総点検 L-18): 上へも下へと同じ行数だけ動かす(core resolvePageTargetRow)。
      return resolvePageTargetRow(rowMetrics, fromRow, direction, pageHeight);
    },
    [rowMetrics, viewportHeight, headerHeight, rowHeight],
  );

  // 追加(別視点のレビュー): Alt+↓ でアクティブセルの列の列メニューを開きます(列の見出しのセルの下に出す)。見出しが描かれて
  //   いない(横の仮想化で外れた)列や、⋮ の無い列(自動グループ列などの合成列)では開かず、↓ のままにします。
  const openColumnMenuForCell = useCallback(
    (col: number): boolean => {
      const column = orderedColumns[col];
      const root = gridRootRef.current;
      if (!column || !root || isSyntheticColumnKey(column.key)) {
        return false;
      }
      const header = Array.from(root.querySelectorAll<HTMLElement>('.ssg-header-cell[data-ssg-col-key]')).find(
        (cell) => cell.dataset.ssgColKey === column.key,
      );
      if (!header) {
        return false;
      }
      openColumnMenuFromKeyboard(column, header);
      return true;
    },
    [orderedColumns, gridRootRef, openColumnMenuFromKeyboard],
  );

  const { handleKeyDown } = useGridKeyboardInteractions({
    uiState,
    // 追加(1.3.0 / S12-05): 端の固定列へ移ったときに中央の横のスクロールを端へ戻す。
    scrollContainerRef,
    // 追加(Solid 版 段階 0-1): イベントの時点の状態は store から読みます(controllers/liveUiState)。
    getUiState: gridStore.getState,
    // 変更(DS-3-1): filteredRows 配列 → rowModel シームを渡します(keyboard consumer 移行)。
    rowModel,
    // 変更(10-E): キーボード移動/編集開始の col は論理 index 空間。
    //             clamp は同数なので不変、indexing 整合のため orderedColumns を渡します。
    visibleColumns: orderedColumns,
    readOnly: editLocked,
    canEditCell,
    setEditorInitialValue,
    dispatch,
    handleCopy,
    // 追加(1.10.0 / Excel のキー): Ctrl / ⌘ + X の切り取り(excelShortcuts で外したときは渡さない)と、ほかの 6 つ(機能)。
    handleCut: resolvedExcelShortcuts.cut ? handleCut : undefined,
    // 追加(1.10.0 / 入力行): 編集していない入力行の Escape は下書きを捨てる。
    onEscapeNewRow: newRowActive ? engine.newRow.discardAt : undefined,
    // 追加(1.13.0 の実アプリでの点検 RD3-05 / RD5-07): 削除の行に着いた後の ↑ ↓ はその行から。
    getChangeNavOrigin: diffActive
      ? () => resolveChangeNavOrigin(gridStore.getViewState(), gridStore.getState().activeCell, rowModel)
      : undefined,
    onTabPastNewRowDraft: newRowActive ? engine.newRow.commitFromLastColumn : undefined,
    onShortcutKeyDown: excelShortcutCommandsEnabled ? engine.excelShortcuts.handleKeyDown : undefined,
    // 追加(F-2): Ctrl/Cmd+F で検索バーを開く(find が有効で shortcut が true のときだけ横取り)。
    openFind: findShortcut ? openFindFromShortcut : undefined,
    // 追加(1.12.0 / 検索と置換): Ctrl+H で置換の段も開く(置換が使えて shortcut が true のときだけ横取り)。
    openFindReplace: findShortcut && findReplaceEnabled ? openFindReplaceFromShortcut : undefined,
    // 変更(Solid 版 段階 0-2): Enter / F2 の編集開始はダブルクリックと同じ core engine/cellCommands の tryStartEdit。
    handleCellDoubleClick: tryStartEditCell,
    isWholeGridSelected,
    selectEntireGrid,
    // 追加(undo/redo): Ctrl/Cmd+Z / Shift+Z / Y のショートカット配線です。無効条件は
    //   history controller 側で吸収します(無効時は no-op)。
    onUndo: undoRows,
    onRedo: redoRows,
    // 追加(clear): Delete / Backspace の選択セルクリア配線です。
    onClearSelection: clearSelectedCells,
    // 追加(clear opt-out): false で Delete / Backspace を素通しにします(既定 true)。
    enableClearOnDelete,
    // 追加(editor: checkbox): checkbox 列の Space 直接トグル配線です。
    onToggleCheckboxCell: toggleCheckboxCell,
    // 追加(grouping ④): グループ行の Enter / Space 開閉トグル配線です。
    onToggleGroup: handleGroupToggle,
    // 追加(dogfood DU-04): 展開トグル列のセルでの Enter / Space の開閉配線です。
    onToggleDetailRow: detailRowEnabled ? detailRows.toggleFromKeyboard : undefined,
    resolvePageRow,
    openColumnMenu: columnMenuEnabled ? openColumnMenuForCell : undefined,
    // 追加(1.1.0 / AP-33): Shift+F10 / メニューキーで右クリックメニュー。
    openContextMenu: contextMenuEnabled ? openContextMenuFromKeyboard : undefined,
    // 追加(1.18.0 / 画面で書けるメモ): Shift+F2 でアクティブセルのメモの画面(書ける表か、メモがあるセルだけ)。
    onOpenCellNote: cellNotesActive && cellNotesController !== null ? cellNotesController.open : undefined,
    // 追加(段階 2 C-N2): 最終列の Tab をその行の展開行のカードへ。
    onTabPastLastColumn: detailRows.handleTabPastLastColumn,
    // 追加(1.9.0 / ツリーデータ): 木の列のセルの Alt+Shift+↓ / ↑ で開く / 閉じる。
    onToggleTreeRow: treeStage ? gridApi.toggleTreeCell : undefined,
    // 追加(1.16.0 / セルの結合): 結合から出るとき(入ったセルの行 / 列から)。
    cellSpans: engine.cellSpan,
    // 追加(1.17.0 / 見出しのフィルター欄): 表の 1 行目の ↑ で、その列の欄へ(欄の無い列は今までどおり動かない)。
    onArrowUpFromFirstRow:
      headerFiltersActive && headerFilterController !== null
        ? (cell: CellCoord | null) => {
            // 行の無い表(null)は最後にいた欄へ(1.17.0 の実アプリの点検 HF1-02)。
            if (cell === null) {
              return headerFilterController.enterFromGrid(null);
            }
            const column = orderedColumns[cell.col];
            return column !== undefined && headerFilterController.enterFromGrid(column.key);
          }
        : undefined,
  });

  // 修正(段階 2 の見直し): セルや見出しの中の消費側の要素(renderCell のボタンなど)で Tab を押し、表の中にもう止まる要素が
  //   無いときは、既定動作の前にフォーカスを表の直後の目印へ移して表の外へ出します(何もしないと既定動作で目印に止まり、
  //   「前から来た」としてシェルへ戻すので、Tab で後ろへ戻ったように見えていた)。グリッドのキー操作(keyboardController)と
  //   エディタは Tab を自分で処理する(preventDefault)ので対象外、カードの中はカードの keydown が処理します。
  const handleRootKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLDivElement>) => {
      handleKeyDown(event);
      detailRows.handleRootKeyDownAfter(event.nativeEvent);
    },
    [handleKeyDown, detailRows],
  );

  // ── edit controller ───────────────────────────────────
  const { startEditWithValue, commitEdit, cancelEdit, registerDraftFlush } = useGridEditController({
    uiState,
    rows,
    // 変更(10-E): editingCell.col は論理 index 空間のため orderedColumns で indexing します。
    visibleColumns: orderedColumns,
    // 変更(DS-3-2): filteredRowSourceIndexes 配列 → rowModel シームを渡します(edit consumer 移行)。
    //   rowModel は DS-3-0 で構築済みの memo を再利用。source-index 解決は seam の getSourceIndex(i)
    //   に統一され、materialize 済み filteredRowSourceIndexes は DS-3-3(clipboard 移行)で撤去済みです。
    rowModel,
    setEditorInitialValue,
    // 変更(undo/redo): commit の変更前 rows を履歴へ積むため、生の onRowsChange ではなく
    //   history controller のラッパを渡します(未指定時は undefined 素通しで挙動不変)。
    onRowsChange: spanRowsChange,
    // 追加(SSRM 書き戻し): serverSide の commit 書き込み口です(updateRows 指定時のみ定義)。
    applyServerSideCellEdits,
    dispatch,
    gridRootRef,
    // 追加(1.16.0 / セルの結合): Enter / Tab の確定の後の移動は結合の外へ(入ったセルの行 / 列から)。
    cellSpans: engine.cellSpan,
    editorActionGuardRef,
    // 追加(監査 RD-6): 確定時の編集可否の再評価に使います。
    readOnly: editCommitLocked,
    startLocked: loading,
    canEditCell,
    localeTexts,
    // 追加(1.2.0 の確かめ直し K): 'row' では確定の後の移動の先を行キーで覚える。
    followsRow: activeRowFollowEnabled,
    // 追加(1.3.0 / RV5-3): 確定の後処理の時点で次の編集が始まっているか。
    getUiState: gridStore.getState,
    // 追加(1.3.0 / S7-03 / S8-04): 編集していた行が表から消えたとき、まだ rows にあるかを行キーで探す。
    rowKeyGetter: resolvedRowKeyGetter,
    // 追加(1.7.0 / 検索できる選択エディタ): select の fillRow が書く項目の列(reject の検査に使う。隠した列も含む全部の列)。
    columns,
  }, editController);
  // 追加(1.10.0 / Excel のキー): 切り取り以外の 6 つのキーのコマンド(core engine/excelShortcutCommands。機能 excelShortcuts)。
  useControllerLifecycle(engine.excelShortcuts, {
    rows,
    rowModel,
    orderedColumns,
    uiState,
    getUiState: gridStore.getState,
    readOnly: editLocked,
    canEditCell,
    handleRowsChange: spanRowsChange,
    applyServerSideCellEdits,
    dispatch,
    shortcuts: resolvedExcelShortcuts,
    localeTexts,
    commitEdit,
    endEdit: cancelEdit,
  });
  // 追加(Solid 版 段階 0-2): セルの操作のコマンド群(core engine/cellCommands)へ最新の状態を渡します。
  useControllerLifecycle(cellCommands, {
    rows,
    rowModel,
    orderedColumns,
    uiState,
    getUiState: gridStore.getState,
    readOnly: editLocked,
    canEditCell,
    handleRowsChange: spanRowsChange,
    applyServerSideCellEdits,
    startEditWithValue,
    dispatch,
  });

  // ── IME オンのままの直接入力(G-2)─────────────────────
  // 追加(G-2): imeDirectInput 有効時だけ、シェル末尾の透明な入力受け(input)へグリッドのフォーカスを置き、IME の変換を
  //   そこで始めます。変換が確定したら確定した文字列を初期値に通常の編集を開始します(startEditWithValue)。
  //   本体は controllers/imeInputController.ts(React 非依存。engine.imeInput)。無効時はコントローラが何もしません
  //   (入力受けも描画しない)。
  // 変更(差し込み式 段階 2): 機能セットに imeDirectInput が無ければ無効(engine.imeInput も代役。開発時に警告)。
  const imeFeature = features.imeDirectInput;
  const imeDirectInputEnabled = imeDirectInput && imeFeature !== undefined;
  useControllerLifecycle(engine.imeInput, {
    enabled: imeDirectInputEnabled,
    gridRootRef,
    editing: uiState.editingCell !== null,
    activeCell: uiState.activeCell,
    resolveCell: (cell: CellCoord) => {
      const column = orderedColumns[cell.col];
      return column ? { colKey: column.key, align: column.align } : null;
    },
    canStartEdit: (cell: CellCoord) =>
      imeFeature?.canStartImeEdit({ rowModel, columns: orderedColumns, readOnly: editLocked, canEditCell }, cell) === true,
    startEdit: startEditWithValue,
    // 追加(全角数値): number 列は確定した文字列を半角の数値表記へ直して編集を始めます(読めない変換は捨てる)。
    resolveEditText: (cell: CellCoord, text: string) =>
      imeFeature ? imeFeature.resolveImeEditText(orderedColumns, cell, text, rowModel) : text,
  });
  // 入力受けの ref コールバック(React Compiler の lint が ref に渡した値を ref 扱いするため、コントローラを直接渡さず
  //   ローカル関数で包みます)。
  const attachImeInput = useCallback(
    (element: HTMLInputElement | null) => engine.imeInput.attach(element),
    [engine],
  );

  // 追加(③): 編集中セルの列(編集 input の text-align=align を反映)。editingCell.col は orderedColumns 空間。
  const editingColumn = uiState.editingCell
    ? orderedColumns[uiState.editingCell.col]
    : undefined;
  // 追加(段階 2 の確かめ直し N3-2): 編集中のセルが上にそろえて描かれているか(GridBodyLayer の alignTop と同じ条件)。
  //   複数行のエディタの 1 行目をセルの文字にそろえるのに使います。
  const editorAlignTop =
    editingColumn !== undefined &&
    editingCellPlacement !== null &&
    autoHeightActive &&
    editingCellPlacement.rect.height > rowHeight &&
    (editingColumn.verticalAlign ?? verticalAlign ?? (editingColumn.autoHeight === true ? 'top' : 'center')) === 'top';
  // 追加(1.9.0 / ツリーデータ): 木の列のセルのエディタは字下げと開閉の印の右から(印を隠さない。セルの中身と同じ位置)。
  const editingTreeLevel =
    treeStage && uiState.editingCell && editingColumn !== undefined && editingColumn.key === treeColumnKey
      ? rowModel.getTreeRow?.(uiState.editingCell.row)?.level
      : undefined;
  // 変更(1.9.0 の点検 T1-05): 枠はセルの左の余白 + 字下げ + 印(18px)の右から。中の文字は余白なしで印の 2px 右から始まり、
  //   セルの文字と同じ位置です(枠をセルの左から字下げ + 20px にしていたので、子を持つ行の印の右半分を枠が隠していた)。
  const editorLeadingInset =
    editingTreeLevel !== undefined
      ? `calc(var(--ssg-cell-pad-x) + var(--ssg-tree-indent) * ${editingTreeLevel} + 18px)`
      : undefined;

  // 追加(editor: select): 編集中セルのセッション情報(行 / ビュー座標 / 生値)です。
  //   CellEditorLayer へ渡し、select の動的 options 解決・初期ハイライトに使います(編集中のみ非 null)。
  // 変更(1.10.0 / 入力行): 入力行は下書きの行(無ければ createRow で作った行)。sourceRowIndex は -1。
  const editingRow = uiState.editingCell
    ? peekEditRow(rowModel, uiState.editingCell.row)
    : undefined;
  const editingContext = uiState.editingCell && editingRow ? resolveCanEditCellContext(rowModel, uiState.editingCell.row) : null;
  // 追加(1.11.0 / 行ごとのエディタ): 編集しているセルのエディタ(editorForRow のある列はその行で決める)。
  const editingEditor = editingColumn ? resolveColumnEditor(editingColumn, editingRow) : undefined;
  const editorSession =
    uiState.editingCell && editingColumn && editingRow && editingContext
      ? {
          row: editingRow,
          // 変更(1.15.0 / ページ送り): custom エディタの ctx.rowIndex は通し番号。
          rowIndex: uiState.editingCell.row + pageStart,
          // 追加(context 拡張): custom エディタの CellEditorContext 用に source 行 index / rowKey
          //   も解決します(editingRow が非 undefined と確定済みのため in-bounds)。
          sourceRowIndex: editingContext.sourceRowIndex,
          rowKey: editingContext.rowKey,
          colIndex: uiState.editingCell.col,
          column: editingColumn,
          value: getCellValue(editingRow, editingColumn),
        }
      : null;

  // 追加(dogfood DU-02): 命令的 API の focus()。キー操作を受ける要素(シェル)へフォーカスを移します。
  const focusGridRoot = useCallback(() => {
    gridRootRef.current?.focus({ preventScroll: true });
  }, []);

  // ── 見出しのフィルター欄(1.17.0)──────────────────────────
  // 欄のある列(見えている順。合成列・filterType の無い列・headerFilter: false の列は欄を出さない)と、欄のコントローラの接続。
  //   欄は列フィルターの記述子を読み書きします('auto' の列はフィルター画面と同じ推定 = 最初に見出しを描いたときの行から)。
  const resolveFilterTypeForHeader = filterPopover.resolveColumnFilterType;
  const headerFilterColumns = useMemo(
    () =>
      headerFiltersActive && headerFiltersFeature !== undefined
        ? headerFiltersFeature.resolveHeaderFilterColumns(orderedColumns, headerFilters, resolveFilterTypeForHeader)
        : EMPTY_HEADER_FILTER_COLUMNS,
    [headerFiltersActive, headerFiltersFeature, orderedColumns, headerFilters, resolveFilterTypeForHeader],
  );
  const headerFilterFields = useMemo(
    () => new Map(headerFilterColumns.map((info) => [info.key, info] as const)),
    [headerFilterColumns],
  );
  // 欄の読み上げの名前(同じ名前の列はグループの道筋つき)。
  const headerFilterTitleOf = useCallback(
    (column: GridColumn<T>) => columnTitles?.get(column.key) ?? (column.title || column.key),
    [columnTitles],
  );
  useControllerLifecycle(headerFilterController ?? NOOP_HEADER_FILTER_CONTROLLER, {
    columns: headerFilterColumns,
    columnFilters: uiState.filters.columnFilters,
    texts: localeTexts,
    setColumnFilter: (columnKey: string, value: ColumnFilterValue) => dispatch(gridActions.setColumnFilter(columnKey, value)),
    clearColumnFilter: (columnKey: string) => dispatch(gridActions.clearColumnFilter(columnKey)),
    // 欄へ(中央の列が横の仮想化で描かれていなければ、見える所へ動かして描かれるのを待つ)。
    focusField: (columnKey: string, part?: HeaderFilterFieldPart) => {
      const colIndex = orderedColumns.findIndex((column) => column.key === columnKey);
      if (colIndex < 0) {
        return;
      }
      const left = gridApi.horizontalTargetFor(colIndex, 'auto');
      if (left !== null) {
        gridApi.applyScroll(null, left, 'auto');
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
      if (target.kind !== 'keep' && viewRowCount > 0) {
        const first = resolveFirstDataCell(rowModel, orderedColumns);
        const col =
          target.kind === 'column' ? orderedColumns.findIndex((column) => column.key === target.columnKey) : first.col;
        if (col >= 0) {
          dispatch(gridActions.startSelection({ row: first.row, col }));
          dispatch(gridActions.endSelection());
          gridApi.scrollToCellInternal(first.row, col, 'auto');
        }
      }
      releaseHeaderFilterCaret(gridRootRef.current);
      focusGridRoot();
    },
    openPopover: (columnKey: string) => {
      const column = orderedColumns.find((candidate) => candidate.key === columnKey);
      if (column) {
        openColumnFilterPopover(column);
      }
    },
    popoverColumnKey: openedFilterColumn?.key ?? null,
    closePopover: closeColumnFilterPopover,
  });
  // enableColumnFilter={false} の表で headerFilters を書いたら開発時に 1 回だけ知らせます(欄は出さない)。
  const headerFiltersGiven = headerFilters !== undefined && headerFilters !== false;
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' && headerFiltersGiven && !columnFilterEnabled) {
      headerFiltersFeature?.warnHeaderFiltersWithoutColumnFilter();
    }
  }, [headerFiltersFeature, headerFiltersGiven, columnFilterEnabled]);
  const handleCellDoubleClickWithController = useCallback(
    (cell: CellCoord, event: MouseEvent) => {
      // 追加(G-1): 既定の動作(編集開始)の前に onCellDoubleClick を呼びます(読み取り専用セルでも呼ぶため
      //   isCellEditable の判定より前)。params.preventDefault() されたら既定の動作を行いません。
      if (engine.cellEventNotifier.notifyCellDoubleClick(cell, event)) {
        return;
      }
      tryStartEditCell(cell);
    },
    [engine, tryStartEditCell],
  );
  // 追加(touch): pointer フック(タッチのダブルタップ / native dblclick ラッパ)から読む latest-ref を
  //   同期します(render 中の ref 代入を増やさないため useEffect 同期 = RS-AS 方式)。
  useEffect(() => {
    cellDoubleClickRef.current = handleCellDoubleClickWithController;
  }, [handleCellDoubleClickWithController]);

  // ── selection overlay placement（10-D: ペイン別座標系 / 可視帯クリップ） ─
  // 変更(10-D): 選択範囲を「論理列 index 範囲 + 行範囲」に正規化し、
  //             computePaneColumnExtents / computeFullWidthPaneExtents で
  //             各ペインのローカル水平 extent に分解します。
  //             これにより選択がペインをまたいでも、各ペイン内に正しくクリップされた
  //             矩形セグメントが描画されます（AG Grid と同様のペイン別レンダリング）。
  //             固定列なしのときは center のみに extent が出て従来と一致します。
  // 変更(可視帯クリップ): 横 extent(スクロール非依存)と縦帯(描画窓クリップでスクロール依存)を
  //             別の useMemo へ分離します。横 extent はスクロール経路から外し、縦帯だけ窓へ追従させます
  //             (RowMetrics=スクロール非依存 / verticalGeometry=スクロール依存 の軸分離に準拠)。
  //             旧実装は col / グリッド全選択を top:0 / height:totalBodyHeight の単一巨大 div で描き、
  //             1M 行で ≈38,000,000px に達してブラウザの要素高さ上限 / float32 域を超え一部しか
  //             描けませんでした(列全選択ハイライトの途中切れ)。選択の縦範囲を窓へクリップすることで、
  //             全選択タイプ(col / グリッド全選択 / 巨大 cell・row)が小さな帯になりペイント安全になります。
  //             窓は overscan を含み viewport より広いため、可視域に映るピクセルは旧巨大 div と同一で、
  //             no-op(scaleFactor=1)でも可視域等価です。

  // 横 extent + 生の選択行範囲(スクロール非依存)。
  // 変更(motion-4): 本体は logic/selectionOverlayGeometry の純関数へ(コピー範囲の点線と共用)。
  const selectionExtents = useMemo(
    () => resolveSelectionExtents(uiState.selection, paneLayout, viewRowCount),
    [uiState.selection, paneLayout, viewRowCount],
  );

  // 縦帯(スクロール依存): 選択行範囲を描画窓へクリップし、rowMetrics で top/height を求めます。
  //   窓と交差しない(画面外へ完全にスクロールアウトした)選択は null で描画しません。
  const selectionBand = useMemo(
    () => resolveSelectionBand(selectionExtents, windowFirstRow, windowLastRow, rowMetrics),
    [selectionExtents, rowMetrics, windowFirstRow, windowLastRow],
  );
  // 追加(detail ③): 展開行があるとき、選択の縦帯を detail 帯を避けた複数セグメントへ分割します。
  //   展開行なし(detailActive=false)では null で、従来の selectionBand 1 本のままです。
  const selectionBandSegments = useMemo(
    () =>
      resolveSelectionBandSegments(
        detailActive,
        selectionExtents,
        windowFirstRow,
        windowLastRow,
        rowMetrics,
        detailExtras,
      ),
    [detailActive, selectionExtents, rowMetrics, detailExtras, windowFirstRow, windowLastRow],
  );

  // 変更(差し込み式 段階 2): 点線 / クロスヘアの帯の描画部品は機能(features/motionExtras)から。無い構成では
  //   showCopyRange=false / hoverHighlight='row' として扱われ(createSpreadsheetGrid)、何も描きません。
  // 変更(1.10.0 の実アプリの点検 E2-05): 切り取り(Ctrl+X)の点線は motionExtras が無い構成・showCopyRange={false} でも描きます
  //   (切り取ったことが見えないまま、貼り付けで元が空になっていた)。コピーの点線は今までどおり showCopyRange と motionExtras。
  const CopyRangeOverlay = features.motionExtras?.CopyRangeOverlay ?? CutRangeOverlay;
  const ColumnHoverOverlay = features.motionExtras?.ColumnHoverOverlay;
  // 追加(motion-4 / M-3): コピー範囲(動く点線)。コピー時点のビュー形状(ソート / フィルター / グループ開閉 / 行数 / 列)
  //   と現在値を参照比較し、変わっていれば描画しません(= ソート等で範囲が崩れたら解除)。幾何はライブ選択と同じ計算。
  const copiedSelection =
    copiedRange &&
    (copiedRange.cut !== undefined || (showCopyRange && features.motionExtras !== undefined)) &&
    isCopiedRangeCurrent(copiedRange, {
      sort: uiState.sort,
      filters: uiState.filters,
      collapsedGroupKeys: uiState.collapsedGroupKeys,
      viewRowCount,
      columns: orderedColumnKeys,
      pageStart: pageWindow?.firstRow ?? 0,
    })
      ? copiedRange.selection
      : null;
  const copiedExtents = useMemo(
    () => resolveSelectionExtents(copiedSelection, paneLayout, viewRowCount),
    [copiedSelection, paneLayout, viewRowCount],
  );
  const copiedBand = useMemo(
    () => resolveSelectionBand(copiedExtents, windowFirstRow, windowLastRow, rowMetrics),
    [copiedExtents, rowMetrics, windowFirstRow, windowLastRow],
  );
  const copiedBandSegments = useMemo(
    () =>
      resolveSelectionBandSegments(
        detailActive,
        copiedExtents,
        windowFirstRow,
        windowLastRow,
        rowMetrics,
        detailExtras,
      ),
    [detailActive, copiedExtents, rowMetrics, detailExtras, windowFirstRow, windowLastRow],
  );
  // 追加(1.19.0 / 複数の範囲): 重ねの矩形を求める枠(足した範囲・つないだコピーの点線・検索の範囲が使う)。
  const overlayFrame = useMemo(
    () => ({ paneLayout, viewRowCount, windowFirstRow, windowLastRow, rowMetrics, detailActive, detailExtras }),
    [paneLayout, viewRowCount, windowFirstRow, windowLastRow, rowMetrics, detailActive, detailExtras],
  );
  // 追加(1.19.0 / 複数の範囲): 複数の範囲をつないでコピーしたときは、範囲ごとに点線を描きます。
  const copiedRanges = copiedSelection !== null ? copiedRange?.ranges : undefined;
  const copiedRangesRects = useMemo(
    () =>
      copiedRanges !== undefined && multiRangeParts !== undefined
        ? multiRangeParts.resolveSelectionsPaneRects(copiedRanges, overlayFrame)
        : null,
    [copiedRanges, multiRangeParts, overlayFrame],
  );
  // 変更(Solid 版 段階 0-3): ペインの矩形は core logic/cellPlacement(Solid 版と共用)。
  const copyRectsForPane = useCallback(
    (pane: ColumnPane): SelectionOverlayRect[] => {
      if (copiedRangesRects) {
        return copiedRangesRects[pane];
      }
      if (copiedBandSegments) {
        return resolvePaneSegmentRects(copiedExtents, copiedBandSegments, pane) ?? [];
      }
      const rect = resolvePaneBandRect(copiedExtents, copiedBand, pane);
      return rect ? [rect] : [];
    },
    [copiedExtents, copiedBand, copiedBandSegments, copiedRangesRects],
  );

  // 追加(1.12.0 / 検索と置換): 「選んだ範囲だけ」の範囲の色(選択の塗りと同じ座標系)。置換で範囲の行が絞り込みから外れると
  //   続かない行の集まりになるので、続いた行の塊ごとに塗ります。
  // 変更(1.19.0 / 複数の範囲): 範囲を足した表では範囲ごと(findScopeParts。範囲が 1 つならそれだけ)。
  const findScopeRects = useMemo(() => {
    if (findScope === null) {
      return null;
    }
    const rects: Record<ColumnPane, SelectionOverlayRect[]> = { left: [], center: [], right: [] };
    for (const part of findScopeParts(findScope)) {
      const partRects = resolveRowRunsPaneRects(
        shiftRowRunsToPage(findScopeRowRuns(part), pageStart, viewRowCount),
        part.startCol,
        part.endCol,
        overlayFrame,
      );
      rects.left.push(...partRects.left);
      rects.center.push(...partRects.center);
      rects.right.push(...partRects.right);
    }
    return rects;
  }, [findScope, pageStart, viewRowCount, overlayFrame]);
  const FindScopeOverlay = findReplaceParts?.FindScopeOverlay;
  const findScopeRectsForPane = (pane: ColumnPane): SelectionOverlayRect[] => findScopeRects?.[pane] ?? [];

  // 追加(1.13.0 / 範囲の飾り rangeDecorations): 行と列のキーの範囲の枠と名札(機能 rangeDecorations。選択の枠より下)。描くたびに
  //   作り直された配列でも中身が同じなら枠を求め直しません(normalize)。行やセルは描き直さず、この層だけが変わります。
  const rangeDecorationParts = features.rangeDecorations;
  const [rangeDecorationResolver] = useState(() => rangeDecorationParts?.createRangeDecorationResolver() ?? null);
  const normalizedRangeDecorations = rangeDecorationResolver
    ? rangeDecorationResolver.normalize(rangeDecorations)
    : EMPTY_RANGE_DECORATIONS;
  // 追加(1.13.0 の実アプリでの点検 RD1-01 / RD1-02): 見えている所の一番上の行(名札は見えている所の最初の枠に出す)。スクロールの
  //   たびに求めますが、枠は行が変わったときだけ求め直します。
  const rangeDecorationVisibleTop =
    rangeDecorationResolver && normalizedRangeDecorations.length > 0
      ? rangeDecorationResolver.resolveVisibleTop(rowMetrics, physicalToLogicalScrollTop(scrollTop, verticalScaleFactor))
      : null;
  const rangeDecorationVisibleFirstRow = rangeDecorationVisibleTop?.row;
  const rangeDecorationVisibleFirstRowTight = rangeDecorationVisibleTop?.tight;
  const rangeDecorationFrames = useMemo(
    () =>
      rangeDecorationResolver && normalizedRangeDecorations.length > 0
        ? rangeDecorationResolver.resolveFrames(normalizedRangeDecorations, {
            paneLayout,
            rowModel,
            windowFirstRow,
            windowLastRow,
            rowMetrics,
            detailActive,
            detailExtras,
            visibleFirstRow: rangeDecorationVisibleFirstRow,
            visibleFirstRowTight: rangeDecorationVisibleFirstRowTight,
          })
        : null,
    [
      rangeDecorationResolver,
      normalizedRangeDecorations,
      paneLayout,
      rowModel,
      windowFirstRow,
      windowLastRow,
      rowMetrics,
      detailActive,
      detailExtras,
      rangeDecorationVisibleFirstRow,
      rangeDecorationVisibleFirstRowTight,
    ],
  );
  const RangeDecorationFrames = rangeDecorationParts?.RangeDecorationFrames;
  // アクティブセルの読み上げの説明に足す名札(範囲の中のセルにいるとき)。
  const activeCellForDecorations = uiState.activeCell;
  const activeCellDecorationText = useMemo(() => {
    if (!rangeDecorationResolver || normalizedRangeDecorations.length === 0 || !activeCellForDecorations) {
      return undefined;
    }
    const { row, col } = activeCellForDecorations;
    const rowKey = rowModel.getRow(row) != null ? rowModel.getRowKey(row) : undefined;
    return rangeDecorationResolver.describeCell(normalizedRangeDecorations, rowKey, orderedColumns[col]?.key);
  }, [rangeDecorationResolver, normalizedRangeDecorations, activeCellForDecorations, rowModel, orderedColumns]);
  // 開発時: 飾りが多すぎる(1,000 を超える)ときに 1 回知らせます。
  const rangeDecorationsWarnedRef = useRef<Set<string> | null>(null);
  const hasRowKeyGetterForDecorations = rowKeyGetter !== undefined;
  const rangeDecorationCount = normalizedRangeDecorations.length;
  useEffect(() => {
    if (process.env.NODE_ENV === 'production' || !rangeDecorationResolver) {
      return;
    }
    if (rangeDecorationCount > rangeDecorationResolver.warnCount) {
      rangeDecorationsWarnedRef.current ??= new Set();
      warnOncePerGrid(
        rangeDecorationsWarnedRef.current,
        'rangeDecorationsCount',
        `[SpreadsheetGrid] rangeDecorations が ${rangeDecorationCount} 個あります(${rangeDecorationResolver.warnCount} 個を超えると描くのが遅くなります。範囲をまとめてください)。\n` +
          `[SpreadsheetGrid] rangeDecorations has ${rangeDecorationCount} entries (more than ${rangeDecorationResolver.warnCount} slows down drawing; merge the ranges).`,
      );
    }
    // 追加(1.13.0 のレビュー DA-6): rowKeyGetter が無い(rowKeys を行の位置と比べる。並べ替えると別の行に付く)。
    if (rangeDecorationCount > 0 && !hasRowKeyGetterForDecorations) {
      rangeDecorationsWarnedRef.current ??= new Set();
      warnOncePerGrid(
        rangeDecorationsWarnedRef.current,
        'rangeDecorationsRowKeyGetter',
        rangeDecorationResolver.withoutRowKeysWarning,
      );
    }
  }, [rangeDecorationResolver, rangeDecorationCount, hasRowKeyGetterForDecorations]);
  const rangeDecorationFramesForPane = (pane: ColumnPane) => rangeDecorationFrames?.[pane] ?? EMPTY_DECORATION_FRAMES;

  // 追加(10-D): 指定ペインの選択矩形（ペインローカル）を返します。該当列が無い / 窓外なら null です。
  // 追加(1.19.0 / 複数の範囲): 足した範囲(最後の範囲より前)の枠。細い枠と同じ塗り(重なった所は塗りが重なって濃くなる)。
  const extraSelectionRects = useMemo(
    () =>
      extraSelections !== undefined && multiRangeParts !== undefined
        ? multiRangeParts.resolveSelectionsPaneRects(extraSelections, overlayFrame)
        : null,
    [extraSelections, multiRangeParts, overlayFrame],
  );
  const selectionRectForPane = useCallback(
    (pane: ColumnPane): SelectionOverlayRect | null => resolvePaneBandRect(selectionExtents, selectionBand, pane),
    [selectionExtents, selectionBand],
  );
  // 追加(detail ③): 展開行あり時のペイン別選択矩形リスト(detail 帯を避けたセグメント群)。
  //   展開行なしでは null を返し、呼び出し側は従来の selectionRectForPane を使います。
  const selectionRectsForPane = useCallback(
    (pane: ColumnPane): SelectionOverlayRect[] | null =>
      resolvePaneSegmentRects(selectionExtents, selectionBandSegments, pane),
    [selectionBandSegments, selectionExtents],
  );

  // 追加(motion-5 / M-6): クロスヘアのポインタ列の帯(ペインローカル)。描画窓の縦範囲だけを覆います。
  const columnHoverRectForPane = useCallback(
    (pane: ColumnPane): SelectionOverlayRect | null =>
      hoverHighlight === 'cross'
        ? resolveColumnHoverRect(hoveredColumnIndex, pane, paneLayout, rowMetrics, windowFirstRow, windowLastRow)
        : null,
    [hoverHighlight, hoveredColumnIndex, paneLayout, rowMetrics, windowFirstRow, windowLastRow],
  );

  // ── corner header ─────────────────────────────────────
  const handleCornerHeaderPointerDown = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      event.preventDefault();
      if (event.button !== 0) {
        return;
      }
      if (viewRowCount === 0 || visibleColumns.length === 0) {
        return;
      }
      gridRootRef.current?.focus({ preventScroll: true }); // proposals ⑨(セル押下と同方針)
      // 追加(1.4.1 / AP-11 のレビュー): 開いたままの custom エディタの編集を終えます(セルを押したときと同じ)。
      editController.endEditLeftOpen();
      // 追加(行選択): 全選択チェック有効時はコーナーで行選択の全選択/解除をトグルします
      //   (従来のグリッド全体セル選択より優先)。
      if (enableSelectAllRows) {
        handleToggleSelectAllRows();
        return;
      }
      if (isWholeGridSelected) {
        dispatch(gridActions.clearSelection());
        dispatch(gridActions.activateCell(null));
        return;
      }
      selectEntireGrid();
    },
    [
      dispatch,
      viewRowCount,
      isWholeGridSelected,
      selectEntireGrid,
      visibleColumns.length,
      enableSelectAllRows,
      handleToggleSelectAllRows,
      editController,
    ],
  );

  // ── hover handlers（11-A2: 参照安定化） ────────────────
  // 追加(11-A2): JSX 内のインライン arrow だった hover 系ハンドラを useCallback へ
  //              引き上げます。
  // 変更理由: インライン arrow は毎レンダー新しい参照になります。とくに
  //           onRowHeaderPointerLeave は GridBodyRow(memo) の props のため、
  //           親が再レンダーするたびに全行の shallow 比較が不一致になり、
  //           A-1 / 11-A の memo 化を事実上無効化していました(全行 ×N 再レンダーの主因)。
  const handleRowHeaderPointerLeaveStable = useCallback(
    (rowIndex: number) => {
      applyHoveredRowChange((current) =>
        current === rowIndex ? null : current,
      );
    },
    [applyHoveredRowChange],
  );

  const handleColumnHeaderPointerLeaveStable = useCallback(
    (colIndex: number) => {
      setHoveredColumnIndex((current) =>
        current === colIndex ? null : current,
      );
    },
    [setHoveredColumnIndex],
  );

  const handleCornerPointerEnterStable = useCallback(() => {
    setIsCornerHovered(true);
  }, [setIsCornerHovered]);

  const handleCornerPointerLeaveStable = useCallback(() => {
    setIsCornerHovered(false);
  }, [setIsCornerHovered]);


  // ── column commands(本体分解 E-4a) ────────────────────
  // 変更(本体分解 E-4a): 列メニュー / 列チューザー / 並び替え管理 / フィルター管理(クリア系)/ 列リセットの
  //   コマンド群は engine/columnCommands.ts(React 非依存)へ移設しました。update(レイアウト effect)で最新の
  //   props / state を渡し、各コマンドは呼び出し時点の値を読みます。参照は恒久安定です。
  const columnCommands = engine.columnCommands;
  useControllerLifecycle(columnCommands, {
    columns,
    visibleColumns,
    orderedColumns,
    columnWidths: effectiveColumnWidths,
    onColumnsChange,
    dispatch,
    // 追加(1.3.0 / S12-01): 列を変えた後、アクティブセルを列のキーに付いていかせる(今のアクティブセルを読む)。
    getUiState: gridStore.getState,
    enableSorting,
    sort: uiState.sort,
    globalFilterText,
    closeColumnMenu,
    openToolPanel,
    openColumnFilterPopover,
    runAutosize: columnAutosize.available ? runAutosize : undefined,
    placeUnpinnedColumn,
  });
  const {
    handleColumnMenuPinnedChange,
    handleColumnMenuAutosizeColumn,
    handleColumnMenuAutosizeAllColumns,
    handleColumnMenuOpenChooser,
    handleColumnMenuOpenSortManager,
    handleColumnMenuOpenFilter,
    handleColumnMenuOpenFilterManager,
    handleColumnMenuResetColumns,
    handleColumnMenuSortChange,
    handleColumnMenuGroupBy,
    handleColumnMenuUngroup,
    handleFilterManagerClearFilter,
    handleFilterManagerClearAll,
    handleFilterManagerClearGlobal,
    handleColumnChooserToggleVisibility,
    handleColumnChooserToggleColumnsVisibility,
    handleColumnChooserShowAll,
    handleColumnChooserHideAll,
    handleColumnChooserReorder,
    handleColumnChooserReset,
    applyColumnOrderAndPin,
    handleSortManagerAddLevel,
    handleSortManagerChangeDirection,
    handleSortManagerChangeColumn,
    handleSortManagerRemoveLevel,
    handleSortManagerClearAll,
    handleSortManagerMove,
    handleColumnResizePointerDown,
    handleColumnGroupResizePointerDown,
  } = columnCommands;

  // ── 追加(1.18.0): 画面で書けるメモと右クリックの標準の項目の接続 ──
  //   メモ(機能 cellNotes): 表・開く口(Shift+F2 / 右クリック / ハンドルの openCellNote)・書く口(onCellNotesChange)。セルの番地は
  //   バーと同じ数え方(通し番号・ラベル行と合成列を数えない)。
  const getCellSpanAt = useCallback(
    (row: number, col: number) => engine.cellSpan.current().getSpan(row, col),
    [engine],
  );
  useControllerLifecycle(cellNotesController ?? NOOP_CONTROLLER, {
    active: cellNotesActive,
    notes: cellNotesProp,
    onCellNotesChange,
    rowModel,
    orderedColumns,
    gridRootRef,
    toSpanAnchor: (cell: CellCoord) => {
      const span = getCellSpanAt(cell.row, cell.col);
      return span === null || (span.top === cell.row && span.left === cell.col) ? cell : { row: span.top, col: span.left };
    },
    scrollToCell: (cell: CellCoord) => gridApi.scrollToCellInternal(cell.row, cell.col, 'auto'),
    describeCell: (cell: CellCoord) =>
      formatGridCellLabel(
        { row: cell.row + pageStart, col: cell.col },
        createDataColumnNamer(orderedColumns, {
          detail: localeTexts.detailColumnName,
          rowDrag: localeTexts.rowDragColumnName,
        }),
        createDataRowNumberer(numberSkipViewIndexes),
        localeTexts,
      ),
  });
  const noteEditor = cellNotesController?.editor;
  const noteEditorSnapshot = useSyncExternalStore(
    noteEditor?.subscribe ?? subscribeNothing,
    noteEditor?.getSnapshot ?? getClosedNoteEditorSnapshot,
    noteEditor?.getSnapshot ?? getClosedNoteEditorSnapshot,
  );
  // 右クリックの標準の項目(機能 standardContextMenu): 押したときの動きは今あるキーの処理(クリップボード・Delete・列メニューの
  //   並べ替え・列フィルター)と、行の挿入と削除(履歴の包み = 元に戻す 1 回)。
  const standardContextMenuParts = features.standardContextMenu;
  useControllerLifecycle(standardContextMenu ?? NOOP_CONTROLLER, {
    availability: standardContextMenuParts
      ? standardContextMenuParts.resolveStandardContextMenuAvailability({
          readOnly,
          isServerSide,
          canWriteCells: isServerSide ? dataSource?.updateRows !== undefined : hasOnRowsChange,
          hasRowsChange: hasOnRowsChange,
          hasCreateRow: createRow !== undefined,
          grouping: rowGroupingActive,
          treeData: treeDataActive,
          notes: cellNotesActive,
          columnFilter: columnFilterEnabled,
          sorting: enableSorting,
          changeTracking: changeTrackingActive,
        })
      : NO_STANDARD_MENU_AVAILABILITY,
    busy: loading || refetchingRows,
    texts: localeTexts as Parameters<StandardContextMenu<T>['update']>[0]['texts'],
    isMac: standardContextMenuParts?.isMacPlatform() ?? false,
    rowModel,
    orderedColumns,
    rows,
    createRow,
    onRowsChange: handleRowsChange,
    getRowKey: resolvedRowKeyGetter,
    revealAfterRowsChange: gridApi.revealAfterRowsChange,
    dispatch,
    getSpan: getCellSpanAt,
    copy: handleCopy,
    cut: handleCut,
    pasteText: pasteClipboardText,
    readClipboardText:
      typeof navigator !== 'undefined' && navigator.clipboard?.readText !== undefined
        ? () => navigator.clipboard.readText()
        : undefined,
    gridRootRef,
    clear: clearSelectedCells,
    isCellWritable: cellCommands.canWriteCell,
    getSort: () => gridStore.getState().sort,
    notes:
      cellNotesActive && cellNotesController !== null
        ? {
            resolveTarget: cellNotesController.resolveTarget,
            isWritable: cellNotesController.isWritable,
            open: cellNotesController.open,
            remove: cellNotesController.remove,
          }
        : undefined,
    // 列フィルターの無い列(filterType を書いていない)と custom の列では「この値で絞り込む」を押せない形に。
    resolveFilterType: (column: GridColumn<T>) => {
      if (column.filterType === undefined || column.filterType === 'custom') {
        return null;
      }
      const type = filterPopover.resolveColumnFilterType(column);
      return type === 'custom' ? null : type;
    },
    applyColumnFilter: (columnKey: string, descriptor: ColumnFilterValue) =>
      dispatch(gridActions.setColumnFilter(columnKey, descriptor)),
    sortColumn: handleColumnMenuSortChange,
    multiSelectSeparator: localeTexts.multiSelectSeparator,
    getOpenMenuParams: () => contextMenuParams,
    closeMenu: closeContextMenu,
  });

  // ── column chooser actions(13-B2-1) ──────────────────
  // 追加(13-B2-1): パネルへ渡す列一覧です。visibleColumns ではなく columns(全列)から
  //             作ります(非表示列も一覧して再表示できるようにするため)。
  //             title 未指定は key を表示名にします。
  // 変更(13-B3-1.5): 各列の所属ペイン(pinned 由来)を付与します。パネルは pane ごとに
  //             セクション化して表示するため、画面の列順(reorderColumnsByPane 後)と
  //             パネル順が一致します(固定列ありでの体感ズレ解消)。pane は visible とは
  //             無関係に pinned から決まるため、非表示列も正しいセクションへ入ります。
  const columnChooserItems = useMemo<ColumnChooserItem[]>(
    () =>
      columns.map((column) => ({
        key: column.key,
        // 修正(audit L-12): title が空文字なら key(ヘッダー表示等と同じ ||)。
        title: column.title || column.key,
        visible: column.visible !== false,
        pane: getColumnPane(column),
        // 追加(dogfood DF-22): グルーピング中のグループ元列は表示の切り替えができない印。
        grouped: rowGroupingActive && column.rowGroup === true ? true : undefined,
        // 追加(1.6.0 / 列見出しの多段化): 列のグループ(パネルはグループごとにまとめて出す)。
        groups: columnGroupTree?.pathByColumn.get(column.key)?.map((group) => ({ key: group.key, title: group.title || group.key })),
      })),
    [columns, rowGroupingActive, columnGroupTree],
  );

  // 追加(1.6.0 / 列見出しの多段化): 列のタブで引いた列も、列見出しのドラッグと同じく自分のグループの中だけ動きます。
  const clampColumnChooserDrop = useMemo(
    () =>
      columnGroupTree && columnGroupsFeature ? columnGroupsFeature.createColumnChooserDropClamp(columnGroupTree, columns) : undefined,
    [columnGroupTree, columnGroupsFeature, columns],
  );

  // 追加(MS-3-1): 並び替え管理パネルへ渡す「並び替え可能な列」一覧です。
  //             visibleColumns を母集合にします(見えている列だけを並び替え対象に出す＝
  //             挙動が驚かない)。title 未指定は key を表示名にします(chooser と同じ)。
  // 変更(detail ③): 展開行トグル列(合成列・値なし)は一覧から外します。
  // 変更(1.0 前の最終チェック FC-08): 合成列(自動グループ列を含む)は一覧から外し、グルーピング中は表示から外した
  //   グループ元列を足します(グループ元列のソートでグループごと並び替わる)。
  const sortManagerColumns = useMemo<SortManagementColumn[]>(
    () =>
      [...visibleColumns, ...(rowGroupingActive ? groupColumns : [])]
        .filter((column) => !isSyntheticColumnKey(column.key))
        .map((column) => ({
          key: column.key,
          title: columnTitles?.get(column.key) ?? (column.title || column.key),
        })),
    [visibleColumns, rowGroupingActive, groupColumns, columnTitles],
  );

  // ── filter management panel actions(FM-1) ────────────
  // 変更(差し込み式 段階 5): 適用中フィルターの一覧 / 「フィルターを追加」の候補列 / 対象列へのジャンプ(パネルの ✎ と
  //   フィルターチップバー)はフィルターの機能(features/filtering)へ移しました。無い構成では空で、パネルのフィルタータブも
  //   チップバーも出ません。
  const { filterManagerEntries, filterManagerAddableColumns, jumpToColumnFilter } =
    features.filtering.useFilterManagement<T>({
      columns,
      orderedColumns,
      visibleColumns,
      columnFilters,
      scrollContainerRef,
      gridRootRef,
      paneLayout,
      leftPaneTotalWidth,
      centerLeadingWidth,
      rightPaneTotalWidth,
      openColumnFilterPopover,
      groupColumns: activeGroupColumns,
      localeTexts,
      columnTitles,
    });

  // 追加(FM-3): 既定トップバーの Filters chip クリックでパネルをトグルします。
  //   chip 側は onPointerDown を stopPropagation して window の outside-close へ届かせない
  //   ため(DefaultGridTopBar 参照)、ここは click 時点の開閉状態で素直に分岐できます。
  // 変更(UP-1): トグル判定は「フィルタータブが表示中か」です(別タブ表示中のクリックは
  //   タブ切替として振る舞います = 閉じずにフィルタータブへ)。
  const handleFilterSummaryChipClick = useCallback(() => {
    if (activeToolPanelTab === 'filter') {
      closeToolPanel();
    } else {
      openToolPanel('filter');
    }
  }, [activeToolPanelTab, closeToolPanel, openToolPanel]);

  // 追加(13-B3-2): ヘッダー D&D 並べ替え controller(ドロップインジケータ ref + 安定ハンドラ)。
  //   enabled は controlled columns(onColumnsChange あり)のときだけ true。
  // 変更(差し込み式 段階 2): controller の接続と settle の effect は機能セットの hook(features/columnReorder.tsx)へ
  //   移し、この位置で呼びます(hook の順番は従来どおり)。機能セットに無ければ代役(grip も縦線も出さない)。
  // 追加(1.6.0 / 列見出しの多段化): 列のグループがあるときの、列を置ける所の決まり(core logic/columnGroups)。
  const columnGroupDragSupport = useMemo(
    () => (columnGroupsFeature && columnGroupTree ? { ...columnGroupsFeature, tree: columnGroupTree } : null),
    [columnGroupsFeature, columnGroupTree],
  );
  const columnReorder = features.columnReorder.useColumnReorder<T>({
    enabled: Boolean(onColumnsChange),
    columns,
    paneLayout,
    leftPaneScrollRef,
    rightPaneScrollRef,
    bodyScrollRef,
    scrollContainerRef,
    leftLeadingWidth,
    centerLeadingWidth,
    rightLeadingWidth,
    applyColumnOrderAndPin,
    ghostSlot: slots.dragGhost,
    // 追加(motion-9 / M-12): 'live' では同じペイン内で掴んだ列が追従し周りの列が退避する(motion='off' では ghost へ)。
    motion: resolvedMotion === 'off' ? 'ghost' : columnDragMotion,
    // 追加(1.6.0 / 列見出しの多段化): 列はグループの中でだけ動かし、グループの見出しの掴み手でグループごと動かす。
    columnGroups: columnGroupDragSupport,
  });

  // ── 追加(row-drag ③): 行ドラッグ並び替え ──────────────────
  // 行移動の共通 commit です(ドロップ確定 / 命令的 moveRow)。moveArrayItem が no-op(同一位置 /
  //   範囲外)なら onRowsChange も onRowMove も呼びません。履歴ラッパ(handleRowsChange)経由のため
  //   undo/redo 対象になります(controller は latest-ref 越しに読むため参照変化は無害)。
  //   変更(1.0.2 / RV-F3): 動かしたら true を返します(ドラッグで離したときにアクティブセルを決めるため)。
  const commitRowMove = useCallback(
    (fromIndex: number, toIndex: number): boolean => {
      if (!handleRowsChange) {
        return false;
      }
      const next = moveArrayItem(rows, fromIndex, toIndex);
      if (next === rows) {
        return false;
      }
      const movedRow = rows[fromIndex];
      const nextRows = next as T[];
      handleRowsChange(nextRows);
      onRowMove?.({
        rowKey: resolvedRowKeyGetter(movedRow, fromIndex),
        fromIndex,
        toIndex,
        rows: nextRows,
      });
      return true;
    },
    [rows, handleRowsChange, onRowMove, resolvedRowKeyGetter],
  );
  // 命令的 API moveRow(rowKey, toIndex) の実体です(apiStateRef 経由で最新参照を読みます)。
  const moveRowByKey = useCallback(
    (rowKey: GridRowKey, toIndex: number) => {
      if (isServerSide) {
        // 変更(英語対応): 開発時だけ警告します(本番の JS から文を除く)。
        if (process.env.NODE_ENV !== 'production') {
          console.warn(
            '[SpreadsheetGrid] moveRow() は clientSide(rows + onRowsChange)専用です。serverSide では無効です。\n' +
              '[SpreadsheetGrid] moveRow() works only with clientSide rows (rows + onRowsChange). It does nothing with serverSide.',
          );
        }
        return;
      }
      const fromIndex = rows.findIndex(
        (row, index) => resolvedRowKeyGetter(row, index) === rowKey,
      );
      if (fromIndex < 0) {
        return;
      }
      commitRowMove(fromIndex, toIndex);
    },
    [isServerSide, rows, resolvedRowKeyGetter, commitRowMove],
  );
  // 追加(アプリの再確認): ドラッグで離したときは、行のホバーを外します。ドラッグ中はポインタを掴んだハンドルが受けるので
  //   ホバーは掴んだ行の位置(view index)のまま残り、離した後はそこへ来た別の行に印が付いていました(次にポインタが
  //   別のセルへ入ると付き直す)。命令的 API の moveRow はポインタと関係ないので外しません。
  // 追加(1.0.2 / 2026-11-09 実アプリの総点検 RV-F3): 離した行(動かした先)をアクティブセルにします(列は今のアクティブセルの列、
  //   無いか合成列なら先頭のデータ列)。ハンドルを押すとフォーカスはグリッドへ移るのに、アクティブセルが無いままで、続けて
  //   ↓ を押すと表の先頭へ飛んでいた。
  //   変更(1.0.2 / レビュー QA-6): その列が横の見える範囲に無ければ、見えている先頭のデータ列にします(アクティブセルの列を横に
  //   スクロールして外した後に行を落とすと、横のスクロールがその列まで飛んでいた)。見えているデータ列が無ければその列のまま。
  //   変更(1.0.2 の確かめ直し): 丸ごと見えているデータ列が無い(見える幅が列 1 本より狭い)ときは、いちばん広く見えているデータ列に
  //   します(隠れた列のままで横のスクロールが飛んでいた。見せ直すずれは見えていない部分だけ)。
  //   変更(1.15.0 / ページ送り): ドラッグの index はページの中の番号なので、ページの先頭の行を足して rows の index にします
  //   (ページ送りでもドラッグはページの中だけ)。
  const commitRowMoveFromDrag = useCallback(
    (pageFromIndex: number, pageToIndex: number) => {
      const fromIndex = pageFromIndex + pageStart;
      const toIndex = pageToIndex + pageStart;
      const moved = commitRowMove(fromIndex, toIndex);
      applyHoveredRowChange(null);
      const isDataCol = (col: number) => {
        const column = orderedColumns[col];
        return column !== undefined && !isControlColumnKey(column.key);
      };
      // 列の見えている幅と、丸ごと見えているか(固定ペインの列はいつも見えている)。
      const resolveColVisibility = (col: number): { visible: number; whole: boolean } => {
        const single = computeSinglePaneColumnExtent(paneLayout, col);
        const scrollElement = scrollContainerRef.current;
        if (!single || single.pane !== 'center' || !scrollElement) {
          return single !== null ? { visible: single.extent.width, whole: true } : { visible: 0, whole: false };
        }
        const left = leftPaneTotalWidth + centerLeadingWidth + single.extent.start;
        const right = left + single.extent.width;
        const visibleLeft = scrollElement.scrollLeft + leftPaneTotalWidth;
        const visibleRight = scrollElement.scrollLeft + scrollElement.clientWidth - rightPaneTotalWidth;
        return {
          visible: Math.max(0, Math.min(right, visibleRight) - Math.max(left, visibleLeft)),
          whole: left >= visibleLeft && right <= visibleRight,
        };
      };
      const activeCol = gridStore.getState().activeCell?.col;
      let col = activeCol !== undefined && isDataCol(activeCol) ? activeCol : resolveFirstDataColIndex(orderedColumns);
      if (!resolveColVisibility(col).whole) {
        let widest = -1;
        let widestVisible = 0;
        let wholeCol = -1;
        for (let index = 0; index < orderedColumns.length && wholeCol < 0; index += 1) {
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
      gridApi.handle.selectCell(moved ? toIndex : fromIndex, col);
    },
    [
      pageStart,
      commitRowMove,
      applyHoveredRowChange,
      gridStore,
      orderedColumns,
      gridApi,
      paneLayout,
      scrollContainerRef,
      leftPaneTotalWidth,
      rightPaneTotalWidth,
      centerLeadingWidth,
    ],
  );
  // 変更(差し込み式 段階 2): ゴーストのラベル / controller の接続 / settle の layout effect と、ハンドル列のセル・
  //   ガイド線の描画は機能セットの hook(features/rowDrag.tsx)へ移し、この位置で呼びます(hook の順番は従来どおり)。
  //   機能セットに無い構成では enableRowDrag が false 扱い(createSpreadsheetGrid)で、ハンドル列もガイド線も出ません。
  const { renderHandleCell: renderRowDragHandleCell, renderDropIndicator: renderRowDropIndicator } =
    features.rowDrag.useRowDrag<T>({
      enabled: rowDragOperable,
      rowMetrics,
      headerHeight,
      footerHeight,
      stickyTopHeight,
      verticalScaleFactor,
      windowBaseOffsetPx: overlayBaseOffset,
      scrollContainerRef,
      bodyScrollRef,
      // 追加(1.0.1 / AP-15): ハンドルを押したらグリッドへフォーカスを移す。
      gridRootRef,
      // 追加(1.4.1 / AP-11 のレビュー): 移した後に、開いたままの custom エディタの編集を終える。
      endEditLeftOpen: editController.endEditLeftOpen,
      commitRowMove: commitRowMoveFromDrag,
      hasRowKeys: rowKeyGetter !== undefined,
      ghostSlot: slots.dragGhost,
      // 追加(motion-8 / M-11): 'live' では掴んだ行が追従し周りの行が退避する(motion='off' では ghost へフォールバック)。
      motion: resolvedMotion === 'off' ? 'ghost' : rowDragMotion,
      rowModel,
      visibleColumns,
      isRowDraggable,
      // 追加(1.2.0 / E-07): 落とせるかを決める関数(表示順が rows の順のときだけ動くので index は rows の index)。
      canDropRow,
      rows,
      resolveRowKey: resolvedRowKeyGetter,
      localeTexts,
      // 追加(1.13.0 のレビュー DB-1): 削除の行を出している間はハンドルの文言を変える。
      blockedByRemovedRows: rowDragBlockedByRemovedRows,
      rowOffset: pageStart,
      // 追加(1.16.0 / セルの結合): 引いている間は結合を外す(結合の列があるときだけ)。
      onDraggingChange: cellSpanBaseIndex.active || rowDragging ? handleRowDraggingChange : undefined,
    });

  // 追加(13-B3-2): reorder 可能(controlled columns)なときだけバッジを grip 化します。
  //   未指定時はバッジが通常表示になり、列範囲選択など既存挙動は完全に従来どおりです。
  const headerDragHandler = onColumnsChange
    ? columnReorder.onColumnDragHandlePointerDown
    : undefined;

  // 追加(13-B3-2): ドロップインジケータ(縦線)の共通 style です。display は controller が
  //   ref 経由で 'block'/'none' を切替え、left はペインローカル境界 x を px で設定します。
  //   zIndex は sticky ヘッダー(6/7)より前面。
  // 変更(13-B3-3): ホストが 2 種(中央=relative コンテナ / 左右=sticky wrapper)になったため、
  //   height を百分率から数値(headerHeight + physicalBodyHeight)へ確定させ、どちらのホストでも
  //   ヘッダー〜ボディを貫く縦線になるようにしました(空ペイン wrapper は alignSelf:stretch で
  //   同じ高さ。relative コンテナも同じ高さを明示しているため値は不変です)。
  // 変更(scroll-space 仮想化): scaling 起動時はコンテナ高さが物理ボディ高さに揃うため、
  //   インジケータも physicalBodyHeight 基準にします(縦線は transform 外＝動かしません)。
  // 変更(モノトーン): 色/幅/端ダイヤは CSS クラス .ssg-col-drop-indicator へ移行しました。
  //   ここでは動的値(height)と位置/表示制御(transform/zIndex/display)のみ持ちます。
  //   display/left は controller が ref 経由で imperative に切り替えます。
  const columnDropIndicatorStyle: CSSProperties = {
    position: 'absolute',
    top: 0,
    // 変更(合計行 3A): 合計行まで貫きます(無効時 0)。
    height: headerHeight + physicalBodyHeight + footerHeight,
    transform: 'translateX(-1px)',
    pointerEvents: 'none',
    zIndex: 8,
    display: 'none',
  };

  // ── filter popover actions ────────────────────────────
  // 変更(差し込み式 段階 5): 候補の収集(同期 / 時間分割 / getFilterOptions)・派生値・コマンド群と、ポップオーバーの描画は
  //   フィルターの機能(features/filtering)へ移しました(元の位置で呼ぶので hook の順番は従来どおり)。
  const renderedFilterPopover = features.filtering.useFilterPopoverContent<T>({
    filterPopover,
    views: filterPopoverViews,
    // 変更(dogfood DF-12): 候補はデータ行だけから集めます。
    rows: filterCandidateRows,
    columnFilters: uiState.filters.columnFilters,
    globalFilterText,
    getFilterOptions,
    isServerSide,
    dispatch,
    renderFilterDateInput,
    popoverSlot: slots.popover,
    portalClassName,
    localeTexts,
    columnTitles,
  });

  // 変更(UI CSS移行): getHeaderActionButtonStyle(インライン)を撤去しました。
  //   ヘッダーアイコンボタンのスタイルは styles.css(.ssg-icon-btn / --active / :hover)へ移行。

  // 追加(detail ③): renderCellContent の deps 用ローカル束縛(detailRow 未指定では初期 Set で安定)。
  const expandedDetailRowKeys = uiState.expandedDetailRowKeys;

  // ── cell content renderer ─────────────────────────────
  // 変更(11-A): isActive / isSelected / isEditing / readOnly の判定を GridBodyRow 側へ
  //             移し、ここでは算出済みの cellState を受け取るだけにします。
  // 変更理由: 旧実装は uiState に依存しており、選択ドラッグ・active cell 移動・編集開始の
  //           たびにこの useCallback の参照が変わり、props として受け取る GridBodyRow(memo)
  //           の比較が全行で不一致になっていました(=毎 pointermove で全行×3ペイン再構築)。
  //           依存を rows / rowModel / onRowsChange のみへ縮小したことで、
  //           uiState がどう変わっても本関数は同一参照を保ちます(rows 変更=編集 commit 時
  //           とフィルター/ソート変更時だけ参照が変わりますが、それらは行内容自体が変わる
  //           ため再レンダーが必要なケースです)。
  // 変更(DS-3-2b): filteredRowSourceIndexes 依存を rowModel へ置換しました。rowModel
  //   deps=[order, rows, keyGetter] のうち keyGetter は安定 prop のため、実質の再生成条件は
  //   旧版(deps=[order])と等価です(no-op dispatch では order 不変 → 参照安定=11-A 維持)。
  // 変更(1.9.0 / ツリーデータ): 木の行の情報(treeRow)を受けます(子を持つ行の集計のある列は集計を出す・renderCell の ctx.tree)。
  //   木の列の字下げと開閉の印は下の renderCellContent が前に置きます。
  const renderBaseCellContent = useCallback(
    (
      row: T,
      rowIndex: number,
      column: GridColumn<T>,
      colIndex: number,
      cellState: CellRenderState,
      treeRow: GridTreeRow | undefined,
    ) => {
      // 追加(1.9.0 / ツリーデータ): 子を持つ行の集計のある列(aggFunc)は、下にある末端の行の集計値です。
      const treeAggregates = treeRow?.aggregates;
      const isTreeAggregateCell =
        treeAggregates !== undefined && Object.prototype.hasOwnProperty.call(treeAggregates, column.key);
      const value = isTreeAggregateCell ? treeAggregates[column.key] : getCellValue(row, column);
      // 追加(1.15.0 / ページ送り): 利用側へ渡す行の番号・行番号・検索の当たりは通し番号(rowIndex はページの中の番号)。
      const publicRowIndex = rowIndex + (rowModel.pageStart ?? 0);

      // 追加(1.13.0 / 差分の表示): 削除の行の合成列(行ドラッグの掴み手・展開トグル)は空です(動かせない・開けない)。
      const isRemovedRow = rowModel.getRemovedRow?.(rowIndex) !== undefined;
      if ((column.key === ROW_DRAG_HANDLE_COLUMN_KEY || column.key === DETAIL_TOGGLE_COLUMN_KEY) && isRemovedRow) {
        return null;
      }
      // 追加(row-drag ③): 行ドラッグハンドル列(合成列)の本体です(変更(差し込み式 段階 2): 描画は features.rowDrag)。
      if (column.key === ROW_DRAG_HANDLE_COLUMN_KEY) {
        return renderRowDragHandleCell(row, rowIndex);
      }

      // 変更(1.13.0 のレビュー DB-4): 削除の行は renderCell を呼ばず、既定の中身(valueFormatter の文字)にします(セルの中の
      //   ボタンなどが、もう無い行に対して動いていた)。
      if (column.renderCell && !isRemovedRow) {
        // 追加(context 拡張): source 行 index / rowKey を公開します(view の rowIndex は
        //   ソート / フィルターで source と別空間のため。setValue の解決と同じ seam を使い、
        //   ここは描画対象=ロード済み行のため in-bounds で undefined は実際には発生しません)。
        // 変更(1.10.0 / 入力行): 入力行の下書きの行は sourceRowIndex が -1、rowKey はその行の rowKeyGetter の値。
        const { sourceRowIndex, rowKey } = resolveCanEditCellContext(rowModel, rowIndex);
        // 追加(detail ③): detailRow 指定時だけ ctx.detail(T2: 任意セルからのトグル口)を渡します。
        //   未指定ではキー自体を付けず、既存の renderCell 引数を不変に保ちます。
        const detail: CellDetailContext | undefined = detailRowEnabled
          ? {
              expanded: expandedDetailRowKeys.has(rowKey),
              // 変更(1.0.1 / AP-26): 行が多すぎて展開行を描けない間は false(トグルを出さない)。
              expandable: isDetailRowExpandable(detailDrawable, detailIsExpandable, row, rowKey, sourceRowIndex),
              toggle: () => detailRows.toggleAt(rowKey, rowIndex),
              setExpanded: (expanded) =>
                detailRows.setExpandedAt(rowKey, rowIndex, expanded),
            }
          : undefined;
        // 追加(1.3.0 / 要望): 展開トグル列(合成列)。読み上げの名前は「行 7 の詳細を開く」(行見出しと同じ番号)。
        if (column.key === DETAIL_TOGGLE_COLUMN_KEY) {
          const labelViewIndexes = numberSkipViewIndexes;
          return detail?.expandable ? (
            <DetailToggleButton
              detail={detail}
              rowNumber={labelViewIndexes ? resolveDataRowNumber(labelViewIndexes, publicRowIndex) : publicRowIndex + 1}
              onPress={editController.endEditLeftOpen}
            />
          ) : null;
        }
        // 追加(1.9.0 / ツリーデータ): 木の行の深さ・子の有無・開閉と、開閉の操作(onTreeRowOpenChange も呼ぶ)。
        const tree: CellTreeContext | undefined = treeRow
          ? {
              level: treeRow.level,
              hasChildren: treeRow.hasChildren,
              open: treeRow.open,
              aggregate: isTreeAggregateCell,
              setOpen: (open) => gridApi.handle.setTreeRowOpen(rowKey, open),
            }
          : undefined;
        return column.renderCell({
          row,
          rowIndex: publicRowIndex,
          sourceRowIndex,
          rowKey,
          colIndex,
          ...(detail ? { detail } : null),
          ...(tree ? { tree } : null),
          value,
          column,
          isActive: cellState.isActive,
          isSelected: cellState.isSelected,
          isEditing: cellState.isEditing,
          readOnly: cellState.readOnly,
          // 追加: 実編集は CellEditorLayer で行いますが、将来の API 互換のため setValue も残します。
          // 変更(undo/redo): 変更前 rows を履歴へ積むため handleRowsChange(ラッパ)経由にします。
          // 変更(Solid 版 段階 0-2): 書き込み(reject の列の NG を止める / serverSide は書き戻し / clientSide は履歴のラッパ)は
          //   core engine/cellCommands の writeCellValueTo(Solid 版と共用)。setValue は後で呼ばれることがあるので、行の index と
          //   同じ描いた時点の rows / rowModel / 書き込み口を渡します(今の並びと混ぜると別の行へ書く。別視点のレビュー)。
          setValue: (nextValue) =>
            writeCellValueTo({ rows, rowModel, handleRowsChange: spanRowsChange, applyServerSideCellEdits }, rowIndex, row, column, nextValue),
        });
      }
      // 追加(1.9.0 / ツリーデータ): 子を持つ行の集計のセル(行グルーピングのグループ行・合計行と同じ書式)。
      if (isTreeAggregateCell && treeDataParts) {
        return <treeDataParts.TreeAggregateValue column={column} value={value} />;
      }
      // 追加(editor: checkbox): checkbox 列の既定セルは組み込みのトグルセルを描画します
      //   (renderCell 指定時は上の分岐が優先)。書き込みは toggleCheckboxCell(履歴ラッパ経由)。
      // 変更(1.11.0 / 行ごとのエディタ): editorForRow のある列は、その行のエディタで決めます。
      const cellEditor = resolveColumnEditor(column, row);
      if (cellEditor?.type === 'checkbox') {
        return (
          <CheckboxCell
            slot={slots.checkbox}
            label={column.title || column.key}
            checked={isCheckboxChecked(value, cellEditor)}
            readOnly={cellState.readOnly}
            onToggle={() =>
              toggleCheckboxCell({ row: rowIndex, col: colIndex })
            }
          />
        );
      }
      // 変更(③): valueFormatter 指定時はその返り値を表示します(UI 表示のみ・生値は不変)。
      // 変更(1.11.0): 無いときの datetime は 'YYYY-MM-DD HH:mm'(core logic/cellText)。
      const multiSelectSeparator = localeTexts.multiSelectSeparator;
      const formattedText = formatCellText(column, value, row, multiSelectSeparator);
      // 追加(F-3): データバーの showValue: false は文字を出さない(帯は GridBodyRow が描く)。
      // 変更(差し込み式 段階 2): 機能セットに条件付き書式が無ければ指定を無視します(素の表示)。
      // 変更(1.13.0 のレビュー DB-4): 削除の行は条件付き書式を使いません(状態チップの関数を呼ばない。値の文字だけ)。
      const conditionalFormat = conditionalFormatFeature && !isRemovedRow ? column.conditionalFormat : undefined;
      if (conditionalFormat?.dataBar?.showValue === false) {
        return null;
      }
      // 追加(F-2): セル内検索のヒットを <mark> にします(既定セルだけ。カレントは --current)。
      const findRanges = findIndex.get(publicRowIndex)?.get(colIndex);
      // 変更(1.0.2 / G-16): チップの label にも同じ強調を付けるため、文字を受ける形にしました。
      // 変更(1.11.0 / 複数選択): 複数選択のチップの名前ごとの範囲でも付けるため、範囲も受ける形にしました。
      const highlightRanges = (text: string, ranges: typeof findRanges): ReactNode =>
        ranges && ranges.length > 0 && splitTextByFindRanges
          ? splitTextByFindRanges(text, ranges).map((segment, segmentIndex) =>
              segment.range ? (
                <mark
                  key={segmentIndex}
                  className={cx(
                    'ssg-find-mark',
                    segment.range.matchIndex === findCurrentIndex && 'ssg-find-mark--current',
                  )}
                >
                  {segment.text}
                </mark>
              ) : (
                segment.text
              ),
            )
          : text;
      const highlightFind = (text: string): ReactNode => highlightRanges(text, findRanges);
      // 追加(1.11.0 / 複数選択): 複数選択のセルは、選んだ値の名前のチップ(multiSelect の機能。valueFormatter の列は文字のまま)。
      const multiSelectParts = features.multiSelect;
      const chipLabels =
        multiSelectParts && column.valueFormatter === undefined
          ? multiSelectParts.resolveChipLabels(cellEditor, value, row)
          : undefined;
      if (multiSelectParts && chipLabels !== undefined) {
        const chipRanges =
          findRanges && findRanges.length > 0
            ? multiSelectParts.splitRangesByChips(chipLabels, multiSelectSeparator.length, findRanges)
            : undefined;
        return (
          <multiSelectParts.MultiSelectChips
            labels={chipLabels}
            separator={multiSelectSeparator}
            renderLabel={(label, index) => (chipRanges ? highlightRanges(label, chipRanges[index]) : label)}
          />
        );
      }
      const textContent = highlightFind(formattedText);
      // 追加(F-3): 状態チップ(値 → 色味 / 指定)。ラベル省略時は表示文字列(検索の強調つき)。
      if (conditionalFormatFeature && conditionalFormat?.chips) {
        const chip = conditionalFormatFeature.resolveChipSpec(conditionalFormat.chips, {
          row,
          rowIndex: publicRowIndex,
          ...resolveCanEditCellContext(rowModel, rowIndex),
          colIndex,
          value,
          column,
          isActive: cellState.isActive,
          isSelected: cellState.isSelected,
          isEditing: cellState.isEditing,
          readOnly: cellState.readOnly,
        });
        if (chip) {
          return (
            <conditionalFormatFeature.GridChip spec={chip}>
              {chip.label === undefined || chip.label === formattedText ? textContent : highlightFind(chip.label)}
            </conditionalFormatFeature.GridChip>
          );
        }
      }
      // 変更(1.0.2 / D-06): 左寄せのセルでも省略記号を付けるためのクラス(styles.css)。
      return <span className="ssg-cell-value">{textContent}</span>;
    },
    [
      rowModel,
      spanRowsChange,
      rows,
      findIndex,
      findCurrentIndex,
      splitTextByFindRanges,
      conditionalFormatFeature,
      toggleCheckboxCell,
      slots.checkbox,
      applyServerSideCellEdits,
      detailRowEnabled,
      expandedDetailRowKeys,
      detailIsExpandable,
      detailDrawable,
      detailRows,
      renderRowDragHandleCell,
      numberSkipViewIndexes,
      editController,
      treeDataParts,
      gridApi,
      localeTexts.multiSelectSeparator,
      features.multiSelect,
    ],
  );
  // 追加(1.9.0 / ツリーデータ): 木の列のセルは、中身の前に深さぶんの字下げと開閉の印を置きます(renderCell の列でも。セルは
  //   flex なので、既定の文字の省略記号はそのまま)。印の読み上げの名前の {row} は木の列の文字(空なら行の番号)。
  const TreeCellPrefix = treeDataParts?.TreeCellPrefix;
  const renderCellContent = useCallback(
    (
      row: T,
      rowIndex: number,
      column: GridColumn<T>,
      colIndex: number,
      cellState: CellRenderState,
    ) => {
      const treeRow = treeStage ? rowModel.getTreeRow?.(rowIndex) : undefined;
      const content = renderBaseCellContent(row, rowIndex, column, colIndex, cellState, treeRow);
      if (!treeRow || !TreeCellPrefix || column.key !== treeColumnKey) {
        return content;
      }
      const rowKey = rowModel.getRowKey(rowIndex) ?? rowIndex;
      const text = formatCellText(column, getCellValue(row, column), row, localeTexts.multiSelectSeparator);
      return (
        <>
          <TreeCellPrefix
            level={treeRow.level}
            hasChildren={treeRow.hasChildren}
            open={treeRow.open}
            rowLabel={text}
            // 変更(1.15.0 / ページ送り): 行の番号は通し番号。
            rowNumber={rowIndex + (rowModel.pageStart ?? 0) + 1}
            onToggle={(open) => gridApi.handle.setTreeRowOpen(rowKey, open)}
            onPress={editController.endEditLeftOpen}
          />
          {content}
        </>
      );
    },
    [
      renderBaseCellContent,
      treeStage,
      rowModel,
      TreeCellPrefix,
      treeColumnKey,
      gridApi,
      editController,
      localeTexts.multiSelectSeparator,
    ],
  );

  // ── global filter setter ──────────────────────────────
  // 追加: topBar / bottomBar 用に global filter setter を公開します。
  const setGlobalFilterText = useCallback(
    (value: string) => {
      dispatch(gridActions.setGlobalFilter(value));
    },
    [dispatch],
  );

  // ── bar context ───────────────────────────────────────
  // 追加: bar 用 context / derived summary は hook へ逃がします。
  // 追加(選択範囲の集計): 出す先が無いときは計算しません(大きな選択の走査を省く)。出す先 = ボトムバー(既定 /
  //   renderBottomBar)か、自前のトップバー(renderTopBar)。既定のトップバーは集計を出さないため数えません。
  // 変更(差し込み式 段階 2): 集計の hook は機能(features/selectionAggregates)から。無い構成では常に null。
  const selectionAggregates = features.selectionAggregates.useSelectionAggregates<T>({
    enabled: showSelectionAggregates && (showBottomBar || (showTopBar && renderTopBar !== undefined)),
    selection: uiState.selection,
    viewRowCount,
    orderedColumns,
    rowModel,
    extraSelections,
    multiRange: multiRangeParts,
  });

  // 追加(1.15.0 / ページ送り): 下部バー(既定のページ送りの部品と renderBottomBar の ctx.pagination)へ渡す今のページと操作。
  const paginationContext = useMemo<GridPaginationContext | null>(
    () =>
      pageWindow === null || paginationOptions === null
        ? null
        : {
            page: pageWindow.page,
            pageCount: pageWindow.pageCount,
            pageSize: pageWindow.pageSize,
            rowCount: pageWindow.rowCount,
            firstRow: pageWindow.firstRow,
            pageSizeOptions: paginationOptions.pageSizeOptions,
            // ハンドルと同じ(編集中ならエディタを確定してから替える)。
            setPage: gridApi.handle.setPage,
            setPageSize: gridApi.handle.setPageSize,
          },
    [pageWindow, paginationOptions, gridApi],
  );
  // 追加(1.15.0 / ページ送り): バーの番地と slotContext の activeCell / selection は通し番号(ページの中の番号に pageStart を足す)。
  const barSelection = useMemo(
    () => shiftSelectionRows({ activeCell: uiState.activeCell, selection: uiState.selection }, pageStart),
    [uiState.activeCell, uiState.selection, pageStart],
  );
  const barUiState =
    pageStart === 0 ? uiState : { ...uiState, activeCell: barSelection.activeCell, selection: barSelection.selection };
  // 追加(1.19.0 / 複数の範囲): 足した範囲もバーと slotContext では通し番号。
  const barExtraSelections = useMemo(
    () =>
      extraSelections === undefined || pageStart === 0
        ? extraSelections
        : extraSelections.map(
            (range) => shiftSelectionRows({ activeCell: null, selection: range }, pageStart).selection ?? range,
          ),
    [extraSelections, pageStart],
  );
  const { slotContext } = useGridBarContext({
    rows,
    localeTexts,
    columnTitles,
    // 変更(DS-3-7): filteredRows(配列)→ viewRowCount(件数)+ getFilteredRows(遅延 factory)。
    //   bar summary は件数のみ、公開 slotContext.filteredRows は外部スロットが読んだ時だけ生成。
    // 変更(grouping ④): summary の件数はグループ行を除く leafRowCount です(slotContext.filteredRows
    //   = leaf 行配列と整合)。
    viewRowCount: leafRowCount,
    // 追加(label-row ③): 分母(総データ行数)はラベル行を除きます(未指定 = rows.length)。
    // 変更(audit M-02): serverSide は rows が空配列のため分母が常に 0(「Rows: 10000 / 0」)になっていた。
    //   サーバーが返した件数(現在のクエリでの総件数 = viewRowCount)を分母にする。
    totalRowCount: isServerSide
      ? baseRowCount
      : labelLayout
        ? labelLayout.dataRowCount
        : undefined,
    getFilteredRows,
    columns,
    visibleColumns,
    // 追加(audit V-12): A1 ラベルの列名から合成列を除くための画面の並び。
    orderedColumns,
    // 追加(dogfood DF-10): 番地と行数をラベル行を飛ばして数えます(行ヘッダーの番号と揃える)。
    labelViewIndexes: numberSkipViewIndexes,
    uiState: barUiState,
    setGlobalFilterText,
    // 追加(F-async): グローバルフィルタの適用状態/進捗を slotContext へ渡します(ローディング表示用)。
    globalFilterStatus,
    globalFilterProgress,
    selectionAggregates,
    // 追加(1.8.0): 変更の追跡の件数(効いていなければ null)。
    unsavedChanges,
    // 追加(1.15.0): ページ送り(効いていなければ null)と読み込み中。
    pagination: paginationContext,
    loading,
    // 追加(dogfood DF-20): フィルターの機能が無い構成では、状態のフィルターを「Filter: …」に数えません。
    filtersApplied: filteringAvailable,
    // 追加(1.19.0 / 複数の範囲): 足した範囲と、番地の「B3:D5, F2:F8 ほか 2」を作る部品。
    extraSelections: barExtraSelections,
    summarizeRanges: multiRangeActive ? multiRangeParts?.summarizeSelectionRangesForBar : undefined,
    // 範囲は通し番号なので、端はページの先頭 + ページの中の表示行の数で詰めます(件数の leafRowCount はグループ行を数えない)。
    rangeRowCount: pageStart + viewRowCount,
    rangeRowStart: pageStart,
  });
  // 追加(作り直しの確認 lite-1): 同じく、見出しの「フィルター適用中」の印(漏斗とアクセント色)も出しません
  //   (applyState で渡したフィルターは状態に残るが、行には効いていない)。
  const headerColumnFilterValues = filteringAvailable ? uiState.filters.columnFilters : NO_HEADER_COLUMN_FILTERS;

  // ── styles ────────────────────────────────────────────
  // 変更(UI CSS移行): 外枠 frame(境界/角丸/影/クリップ)は styles.css の .ssg-root へ、
  //   本体シェル(overflow/bg/position)は .ssg-shell へ移行しました。shell の cursor
  //   (autosize 計測中 progress)だけ動的なので、使用箇所で inline 指定します。

  // 変更(A-1): style オブジェクトを useMemo で安定化します。
  //   これらは GridBodyRow(memo) に props として渡るため、毎レンダーで新しい参照を作ると
  //   memo の shallow 比較が必ず不一致になり、行のスキップが効かなくなります。
  // 変更(UI CSS移行): ヘッダーセルの静的スタイルは styles.css(.ssg-header-cell)へ移行しました。
  //   行ヘッダー「#」セル / コーナーが必要とする動的な幅だけを rowHeaderCellStyle に残します。
  const rowHeaderCellStyle: CSSProperties = useMemo(
    () => ({
      width: rowHeaderWidth,
      minWidth: rowHeaderWidth,
    }),
    [rowHeaderWidth],
  );

  // 追加(10-G): 共有スクロールコンテナ（縦横ともにネイティブスクロール）の style です。
  // 変更理由: スクロールを 1 つの要素に集約し、固定列は position: sticky で横方向だけ留めます。
  //           これにより全ペインが同一スクロールで動き、固定列のチカチカ（ティアリング）が
  //           原理的に消えます。

  // 追加(10-G): スクロールコンテンツ本体（3 ペインを横並びにする flex 行）の style です。
  //             width=コンテンツ全幅 / height=ヘッダー+ボディ全高 を明示し、
  //             縦横のスクロール範囲を確定させます。

  // 追加(12-B): フィルター結果 0 行時の空状態表示(AG Grid の "No Matching Rows" 相当)です。
  // 変更理由: 従来は totalBodyHeight=0 でボディが高さごと潰れ、空白だけが残っていました。
  //           sticky ヘッダーの下に固定高の案内領域を確保し、メッセージを表示します。
  // 配置のポイント:
  //   - inner flex row(幅 totalScrollWidth)の「後ろ」に通常フローで置くことで、
  //     ブロック要素の auto 幅はスクロールコンテナの clientWidth に一致します
  //     (兄弟のはみ出し幅には引っ張られません)。
  //   - position: sticky; left: 0 により、横スクロールしてもメッセージが
  //     ビューポート中央に留まります(ヘッダーは従来どおり横スクロール可能)。
  const isBodyEmpty = viewRowCount === 0;


  // 追加(DS-4 ①-(2)): autosize 計測中の Pending overlay です。12-B の空状態と同じ
  //   「中央寄せの案内層」ですが、本層は body 上へ重ねる必要があるため、gridShell
  //   (position: relative)への絶対配置 + pointer-events: none にし、計測中もスクロール /
  //   選択などの操作を素通しで生かします(時間分割の意味を保つため)。表示するのは遅延
  //   overlay(OVERLAY_DELAY_MS)が発火した「本当に重い時」だけで、短時間で終わる規模では
  //   一度も出ません(チラつき防止)。

  // 追加(10-B): 固定ペイン共通の style です。
  // 変更(10-G): position: sticky で横方向だけ留めます（縦は共有スクロールで一緒に動きます）。
  //   - side: 'left' は left:0、'right' は right:0 でビューポート端へ貼り付きます。
  //   - 固定ペイン自身には overflow を付けません。overflow を付けると独自のスクロール
  //     コンテナ化／sticky 破綻を招くためです。固定列は内容幅ぴったりで横へはみ出さないので
  //     clip は不要です。
  //   - frozen shadow（影）＋ ペイン境界線は従来どおり付けます（hasContent のときのみ）。
  //   - zIndex で中央ペイン(zIndex:1)より前面に描画し、影が中央ペインのセルに重なって
  //     「浮いた固定列」に見えるようにします。
  // 追加(合計行 3A): 各ペインの合計行(無効時は何も描かない)。行ヘッダーの持ち主 / 列の並びは本体の行と同じです。
  const TotalRow = totalRowFeature?.TotalRow;
  const renderTotalRow = (
    pane: GridPaneKind,
    ownsRowHeader: boolean,
    leadingWidth: number,
    renderEntries: PaneColumnEntry<T>[],
  ) =>
    totalRowEnabled && TotalRow ? (
      <TotalRow<T>
        pane={pane}
        ownsRowHeader={ownsRowHeader}
        leadingWidth={leadingWidth}
        // 変更(1.1.0 / 固定行): 下の固定行があるときは本体ぶんの空きは固定行の器が持ちます(合計行はその直後)。
        //   変更(1.2.0 / RV3-要望): 下の固定行を合計行の下に置くときは合計行が持ち、sticky の bottom を固定行の高さぶん上げる。
        bodyHeight={pinnedBottom && !pinnedBelowTotal ? 0 : physicalBodyHeight}
        stickyBottom={pinnedBelowTotal ? pinnedBottomCount * rowHeight : 0}
        height={totalRowHeight}
        renderEntries={renderEntries}
        cells={totalRowCells}
        label={totalRowLabel}
        labelColumnKey={totalRowLabelColumnKey}
        ariaRowIndex={ariaBodyRowCount + 2 + pinnedTopCount + (pinnedBelowTotal ? 0 : pinnedBottomCount) + headerRowDepth}
        rowHeaderCellStyle={rowHeaderCellStyle}
        renderCell={totalRowRenderCell}
        rowClassName={totalRowSlot.className}
        rowStyle={totalRowSlot.style}
        slots={slots}
        onPointerEnter={handleTotalRowPointerEnter}
      />
    ) : null;

  // 追加(1.1.0 / 固定行): 上 / 下の固定行の器(各ペイン)。行見出しの読み上げは「上に固定 1」など。行に入ったら
  //   行ホバーを外します(合計行と同じ)。
  const renderPinnedRows = (
    position: GridPinnedRowPosition,
    pane: GridPaneKind,
    ownsRowHeader: boolean,
    leadingWidth: number,
    renderEntries: PaneColumnEntry<T>[],
  ) => {
    const pinnedRows = position === 'top' ? pinnedTop : pinnedBottom;
    return pinnedRows && PinnedRows ? (
      <PinnedRows<T>
        pane={pane}
        position={position}
        ownsRowHeader={ownsRowHeader}
        leadingWidth={leadingWidth}
        rows={pinnedRows}
        rowHeight={rowHeight}
        stickyOffset={position === 'top' ? columnGroupHeight + columnHeaderHeight + headerFilterRowHeight : pinnedBelowTotal ? 0 : totalRowHeight}
        bodyHeight={position === 'top' || pinnedBelowTotal ? 0 : physicalBodyHeight}
        renderEntries={renderEntries}
        rowKeyGetter={resolvedRowKeyGetter}
        ariaRowIndexStart={(position === 'top' ? 2 : ariaBodyRowCount + 2 + pinnedTopCount + (pinnedBelowTotal ? 1 : 0)) + headerRowDepth}
        rowHeaderCellStyle={rowHeaderCellStyle}
        getRowClassName={getRowClassName}
        showCellOverflowTooltip={showCellOverflowTooltip}
        conditionalFormat={conditionalFormatFeature}
        conditionalFormatStats={conditionalFormatStats}
        multiSelect={features.multiSelect}
        slots={slots}
        onPointerEnter={handleTotalRowPointerEnter}
      />
    ) : null;
  };

  // ── 列のグループの段(1.6.0 / 列見出しの多段化)──────────────────
  // ペインごとの段の見出し(中央は描いている列に重なるものだけ描く = 横の仮想化)。列見出しの行へは、段の高さ(sticky の top)・
  //   行番号・列を上へ伸ばす段の数を渡します(段が無ければ何も渡さない = 今までどおり)。
  const ColumnGroupHeader = columnGroupsFeature?.ColumnGroupHeader;
  const headerRowGroupProps = useMemo(
    () =>
      columnGroupsFeature && columnGroupTree
        ? {
            stickyTop: columnGroupHeight,
            ariaRowIndex: columnGroupDepth + 1,
            groupRowHeight: columnGroupRowHeight,
            getHeaderSpanRows: (columnKey: string) => columnGroupsFeature.columnHeaderSpanRows(columnGroupTree, columnKey),
          }
        : null,
    [columnGroupsFeature, columnGroupTree, columnGroupHeight, columnGroupDepth, columnGroupRowHeight],
  );
  const columnGroupStickyInset = useMemo(
    () => ({ left: leftPaneTotalWidth + centerLeadingWidth, right: rightPaneTotalWidth }),
    [leftPaneTotalWidth, centerLeadingWidth, rightPaneTotalWidth],
  );
  const renderColumnGroupHeader = (pane: GridPaneKind, leadingWidth: number) =>
    ColumnGroupHeader && columnGroupTree ? (
      <ColumnGroupHeader
        pane={pane}
        tree={columnGroupTree}
        groupRowHeight={columnGroupRowHeight}
        leadingWidth={leadingWidth}
        entries={paneLayout[pane].entries}
        renderEntries={pane === 'center' ? centerRenderEntries : undefined}
        closedKeys={uiState.closedColumnGroupKeys}
        selectionSnapshot={selectionSnapshot}
        selectedColumnRuns={selectionLookup?.columnRuns}
        isWholeGridSelected={isWholeGridSelected}
        stickyInset={pane === 'center' ? columnGroupStickyInset : null}
        enableColumnResize={enableColumnResize}
        slots={slots}
        dispatch={dispatch}
        onGroupPointerDown={handleColumnGroupHeaderPointerDown}
        onResizePointerDown={handleColumnGroupResizePointerDown}
        onGripPointerDown={onColumnsChange ? columnReorder.onColumnGroupDragHandlePointerDown : undefined}
      />
    ) : null;

  // ── 見出しのフィルター欄の段(1.17.0)──────────────────────
  // 列見出しの行の直後の sticky の行(各ペイン)。中央は描いている列だけ(フォーカスのある欄の列は外さない = 部品の中)。
  const HeaderFilterRow = headerFiltersFeature?.HeaderFilterRow;
  const renderHeaderFilterRow = (
    pane: GridPaneKind,
    ownsRowHeader: boolean,
    leadingWidth: number,
    renderEntries: PaneColumnEntry<T>[],
  ) =>
    HeaderFilterRow && headerFiltersActive && headerFilterController !== null ? (
      <HeaderFilterRow<T>
        pane={pane}
        ownsRowHeader={ownsRowHeader}
        leadingWidth={leadingWidth}
        height={headerFilterRowHeight}
        stickyTop={columnGroupHeight + columnHeaderHeight}
        ariaRowIndex={columnGroupDepth + 2}
        rowHeaderCellStyle={rowHeaderCellStyle}
        renderEntries={renderEntries}
        paneEntries={paneLayout[pane].entries}
        fields={headerFilterFields}
        columnFilters={uiState.filters.columnFilters}
        controller={headerFilterController}
        titleOf={headerFilterTitleOf}
        openedPopoverColumnKey={openedFilterColumn?.key ?? null}
        slots={slots}
      />
    ) : null;

  // 追加(1.2.0 / RV3-要望): 各ペインの下端の行(下の固定行と合計行)。既定は固定行 → 合計行、'belowTotal' は合計行 → 固定行。
  const renderFooterRows = (
    pane: GridPaneKind,
    ownsRowHeader: boolean,
    leadingWidth: number,
    renderEntries: PaneColumnEntry<T>[],
  ) => {
    const pinned = renderPinnedRows('bottom', pane, ownsRowHeader, leadingWidth, renderEntries);
    const total = renderTotalRow(pane, ownsRowHeader, leadingWidth, renderEntries);
    return pinnedBelowTotal ? (
      <>
        {total}
        {pinned}
      </>
    ) : (
      <>
        {pinned}
        {total}
      </>
    );
  };

  const pinnedPaneStyle = (
    side: 'left' | 'right',
    width: number,
    hasContent: boolean,
  ): CSSProperties => ({
    position: 'sticky',
    ...(side === 'left' ? { left: 0 } : { right: 0 }),
    width,
    minWidth: width,
    flexShrink: 0,
    alignSelf: 'stretch',
    zIndex: 2,
    ...(hasContent
      ? side === 'left'
        ? {
            // 変更(TH-DK-1): 境界/影はトークン参照(要素は .ssg-root 内のため var() が解決されます)。
            borderRight: '1px solid var(--ssg-pane-border)',
            boxShadow: 'var(--ssg-pane-shadow-left)',
          }
        : {
            borderLeft: '1px solid var(--ssg-pane-border)',
            boxShadow: 'var(--ssg-pane-shadow-right)',
          }
      : {}),
  });

  // 追加(10-B): 中央ペインの style です。
  // 変更(10-G): 自前のスクロールは持たず、固定幅(centerContentWidth)で並べます。
  //           縦横スクロールは外側の共有コンテナが担うため overflow は指定しません。
  //           固定ペインの影が重なるよう position: relative + zIndex: 1（固定ペインより背面）。

  // ── column menu popover(13-A) ────────────────────────
  // 追加(段階 2 DU-24): 列メニューのグループ化の入口。列のどれかに rowGroup を書いている(false を含む = グループ化を使う表)
  //   ときだけ出します(グルーピングを使わない表のメニューは変えない)。列定義は controlled なので onColumnsChange が要り、
  //   グルーピングの機能・clientSide・ラベル行なしが条件です。集計のある列(aggFunc)はグループ化の対象に出しません。
  const columnMenuGroupingAvailable =
    features.grouping !== undefined &&
    !isServerSide &&
    !labelRowEnabled &&
    onColumnsChange !== undefined &&
    columns.some((column) => column.rowGroup !== undefined);
  // 追加(13-A): 列メニュー popover の描画です(portal で body 直下へ出します)。
  const renderedColumnMenuPopover = openedMenuColumn ? (
    <features.columnMenu.ColumnMenuPopover
      slots={slots}
      themeClassName={portalClassName}
      isOpen={isColumnMenuOpen}
      title={openedMenuColumn.title || openedMenuColumn.key}
      columnKey={openedMenuColumn.key}
      canFilter={columnFilterEnabled && Boolean(openedMenuColumn.filterType)}
      onOpenFilter={() => handleColumnMenuOpenFilter(openedMenuColumn)}
      canSort={sortingEnabled}
      sortDirection={
        // 変更(MS-1): 配列からこの列のエントリ方向を引きます(未ソートなら null)。
        uiState.sort.find((entry) => entry.columnKey === openedMenuColumn.key)
          ?.direction ?? null
      }
      onSortChange={(direction) =>
        handleColumnMenuSortChange(openedMenuColumn.key, direction)
      }
      onOpenSortManager={toolPanelAvailable ? handleColumnMenuOpenSortManager : undefined}
      canManageFilters={columnFilterEnabled}
      onOpenFilterManager={toolPanelAvailable ? handleColumnMenuOpenFilterManager : undefined}
      pinned={openedMenuColumn.pinned}
      canChangePinned={Boolean(onColumnsChange)}
      layout={columnMenuLayout}
      popoverRef={columnMenuRef}
      onPinnedChange={handleColumnMenuPinnedChange}
      onAutosizeColumn={columnAutosize.available ? handleColumnMenuAutosizeColumn : undefined}
      onAutosizeAllColumns={columnAutosize.available ? handleColumnMenuAutosizeAllColumns : undefined}
      onOpenColumnChooser={toolPanelAvailable ? handleColumnMenuOpenChooser : undefined}
      canResetColumns={Boolean(onColumnsChange)}
      onResetColumns={handleColumnMenuResetColumns}
      onGroupByColumn={
        // 修正(段階 2 の見直し): 表に出ている最後のデータ列は出さない(自動グループ列だけが残ると列メニューが無くなり、
        //   「グループ化を外す」へ戻れなかった。列の表示 / 非表示の「最後の 1 列は外せない」と同じ)。
        columnMenuGroupingAvailable &&
        openedMenuColumn.aggFunc == null &&
        openedMenuColumn.rowGroup !== true &&
        visibleColumns.some(
          (column) =>
            column.key !== openedMenuColumn.key && column.rowGroup !== true && !isSyntheticColumnKey(column.key),
        )
          ? () => handleColumnMenuGroupBy(openedMenuColumn.key)
          : undefined
      }
      onUngroup={columnMenuGroupingAvailable && rowGroupingActive ? handleColumnMenuUngroup : undefined}
      columnGroupToggles={
        // 追加(1.6.0 の実アプリの点検 G5-02): この列が入っている開閉できるグループ(外側から。閉じているもので止める)。
        columnGroupsFeature && columnGroupTree
          ? columnGroupsFeature
              .resolveColumnMenuGroupToggles(columnGroupTree, uiState.closedColumnGroupKeys, openedMenuColumn.key)
              .map((toggle) => ({
                key: toggle.key,
                open: toggle.open,
                label: formatLocaleText(
                  toggle.open
                    ? (localeTexts as FeatureLocaleText<typeof DEFAULT_COLUMN_GROUPS_LOCALE_TEXT>).collapseColumnGroup
                    : (localeTexts as FeatureLocaleText<typeof DEFAULT_COLUMN_GROUPS_LOCALE_TEXT>).expandColumnGroup,
                  { group: toggle.title },
                ),
              }))
          : undefined
      }
      onToggleColumnGroup={(groupKey, open) => {
        closeColumnMenu();
        dispatch(gridActions.setColumnGroupOpen(groupKey, open));
      }}
      onRequestClose={closeColumnMenu}
    />
  ) : null;

  // ── tool panel(UP-1) ─────────────────────────────────
  // 変更(UP-1): 旧 3 パネル(列の表示 / 並び替え / フィルター管理)の描画を統合ツール
  //   パネル 1 本へ集約しました(portal で body 直下へ出すのはシェル ToolPanel の責務)。
  //   コンテンツはアクティブタブに応じて選んで children へ渡します(非アクティブタブは
  //   アンマウント = タブ内の一時状態はタブ切替でリセット)。
  //   SegmentedControl のバッジ: フィルター = 適用中の列フィルター数 + グローバル(適用時 1)/
  //   並び替え = 基準数。0 件は非表示です。
  const showGlobalFilterRow =
    globalFilterEnabled && globalFilterText.trim().length > 0;
  const filterTabBadge =
    filterManagerEntries.length + (showGlobalFilterRow ? 1 : 0);
  const toolPanelTabs: ToolPanelTabDescriptor[] = availableToolPanelTabs.map(
    (tab): ToolPanelTabDescriptor => {
      if (tab === 'filter') {
        return { tab, label: localeTexts.toolPanelFilters, badge: filterTabBadge };
      }
      if (tab === 'sort') {
        return { tab, label: localeTexts.toolPanelSort, badge: uiState.sort.length };
      }
      return { tab, label: localeTexts.toolPanelColumns };
    },
  );

  // アクティブタブのコンテンツです。✎(編集)と「フィルターを追加」は同じジャンプ経路
  // (jumpToColumnFilter)です(FM-1 から不変)。
  // 変更(lazy-popups): タブの中身の部品はツールパネルと同じチャンク(toolPanelViews)から受け取ります。
  const toolPanelContent: Record<ToolPanelTab, (views: ToolPanelViews) => ReactNode> = {
    filter: ({ FilterManagementPanel }) => (
      <FilterManagementPanel
        entries={filterManagerEntries}
        addableColumns={filterManagerAddableColumns}
        showGlobalFilterRow={showGlobalFilterRow}
        globalFilterText={globalFilterText}
        canFilter={columnFilterEnabled}
        onEditFilter={jumpToColumnFilter}
        onAddFilter={jumpToColumnFilter}
        onClearFilter={handleFilterManagerClearFilter}
        onClearAllFilters={handleFilterManagerClearAll}
        onClearGlobalFilter={handleFilterManagerClearGlobal}
      />
    ),
    columns: ({ ColumnChooserPanel }) => (
      <ColumnChooserPanel
        items={columnChooserItems}
        canToggle={Boolean(onColumnsChange)}
        onToggleColumnVisibility={handleColumnChooserToggleVisibility}
        onToggleColumnsVisibility={handleColumnChooserToggleColumnsVisibility}
        clampDropIndex={clampColumnChooserDrop}
        onShowAllColumns={handleColumnChooserShowAll}
        onHideAllColumns={handleColumnChooserHideAll}
        onResetColumns={handleColumnChooserReset}
        onReorderColumns={handleColumnChooserReorder}
      />
    ),
    sort: ({ SortManagementPanel }) => (
      <SortManagementPanel
        entries={uiState.sort}
        columns={sortManagerColumns}
        canSort={sortingEnabled}
        onAddLevel={handleSortManagerAddLevel}
        onChangeDirection={handleSortManagerChangeDirection}
        onChangeColumn={handleSortManagerChangeColumn}
        onRemoveLevel={handleSortManagerRemoveLevel}
        onClearAll={handleSortManagerClearAll}
        onMove={handleSortManagerMove}
      />
    ),
  };

  // 変更(lazy-popups): 部品(別チャンク)の読み込み前と、まだ一度も開いていない間は描画しません。一度開いたあとは
  //   従来どおり常に置きます(閉じている間はコンポーネント側が null を返す)。
  const renderedToolPanel = toolPanelViews ? (
    <toolPanelViews.ToolPanel
      popoverSlot={slots.popover}
      themeClassName={portalClassName}
      activeTab={activeToolPanelTab}
      flashTick={toolPanelFlashTick}
      tabs={toolPanelTabs}
      layout={toolPanelLayout}
      panelRef={toolPanelRef}
      onSelectTab={openToolPanel}
      onRequestClose={closeToolPanel}
      onPanelMove={moveToolPanel}
    >
      {activeToolPanelTab !== null
        ? toolPanelContent[activeToolPanelTab](toolPanelViews)
        : null}
    </toolPanelViews.ToolPanel>
  ) : null;

  // ── cell context menu popover(バッチ②) ───────────────
  // 追加(バッチ②): コンテキストメニュー popover の描画です(portal で body 直下へ出します)。
  //             closed 時はコンポーネント側が null を返すため、常時この 1 要素を tail に置きます。
  const renderedCellContextMenuPopover = renderContextMenuPopover(slots, portalClassName);
  // 追加(1.18.0 / 画面で書けるメモ): メモの画面(機能 cellNotes。開いている間だけ部品を読んで描く)。
  const NoteEditorHost = cellNotesParts?.NoteEditorHost;
  const renderedNoteEditor =
    NoteEditorHost && noteEditor ? (
      <NoteEditorHost
        controller={noteEditor}
        snapshot={noteEditorSnapshot}
        texts={localeTexts as Parameters<typeof NoteEditorHost>[0]['texts']}
        prefetch={cellNotesActive}
        themeClassName={portalClassName}
        slots={slots}
      />
    ) : null;

  // 追加(13-A): いずれかの popup(フィルター / 列メニュー)表示中かどうかです。
  //             grid root の tab フォーカス / keyboard / paste handler の一時停止に使います
  //             (従来は isFilterPopoverOpen のみで判定していました)。
  // 変更(13-B2-1): 列の表示/非表示パネルも含めます(パネル表示中も grid の
  //             keyboard/paste を止めます。パネルの検索入力にフォーカスが入るため)。
  // 変更(MS-3-1): 並び替え管理パネルも含めます(パネル内の <select> 等にフォーカスが
  //             入るため、grid の keyboard/paste を止めます)。
  const isAnyGridPopupOpen =
    isFilterPopoverOpen ||
    isColumnMenuOpen ||
    // 変更(UP-1): 統合ツールパネル(旧: 列の表示 / 並び替えパネル)表示中も止めます
    //             (パネル内の検索入力 / <select> 等にフォーカスが入るため)。
    activeToolPanelTab !== null ||
    // 追加(バッチ②): コンテキストメニュー表示中も grid の tab/keyboard/paste を止めます。
    isContextMenuOpen ||
    // 追加(1.18.0 / 画面で書けるメモ): メモの画面を開いている間も。
    noteEditorSnapshot.target !== null;

  // 追加(1.0.1 / 2026-11-09 実アプリの総点検 AP-17): グリッドが使う Escape(編集の取り消し・検索バーやポップアップを閉じる・
  //   範囲の選択を外す)で、グリッドを入れたダイアログまで閉じないようにします(window の capture で印を付ける)。
  const [escapeClaim] = useState(createEscapeClaimController);
  useControllerLifecycle(escapeClaim, {
    gridRootRef,
    isClaimedTarget: (target: Element, root: HTMLElement) => {
      const state = gridStore.getState();
      if (!root.contains(target)) {
        if (target.closest(GRID_POPUP_SELECTOR) !== null) {
          return isAnyGridPopupOpen || state.editingCell !== null;
        }
        // 追加(1.0.1 のレビュー RA-6): 右クリックメニューやマウスで開いた列メニューは、開くときにフォーカスを外す
        //   (blurForPopover)ので、Escape の対象は body になる。その Escape はメニューを閉じるのに使う。
        const ownerDocument = target.ownerDocument;
        return isAnyGridPopupOpen && (target === ownerDocument.body || target === ownerDocument.documentElement);
      }
      // 変更(1.17.0 / レビュー B-3): 見出しのフィルター欄の Escape も(打ちかけを戻して表へ戻るのに使う)。
      if (target.closest('.ssg-cell-editor, [data-ssg-find-bar], .ssg-header-filter-row') !== null) {
        return true;
      }
      if (target === root || target.hasAttribute('data-ssg-ime-input')) {
        // 変更(1.0.1 の確かめ直し J): コピー範囲の点線を出している間の Escape も、点線を消すのに使う(1 セルのコピーでも)。
        return state.editingCell !== null || isClearableSelection(state.selection, state.extraSelections) || copiedSelection !== null;
      }
      return false;
    },
    // 追加(1.18.0 の点検 MN1-01): 状態が変わったら、前もって付ける印を見直す。
    subscribe: gridStore.subscribe,
  });
  const handleShellKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLDivElement>) => {
      if (!isAnyGridPopupOpen) {
        handleRootKeyDown(event);
      }
      // 印の付いた Escape は外へ伝えません(React のイベントで Escape を聞くモーダル = React Aria / HeroUI が閉じないように)。
      if (isEscapeClaimedByGrid(event.nativeEvent)) {
        event.stopPropagation();
      }
    },
    [isAnyGridPopupOpen, handleRootKeyDown],
  );

  // ── slot bars ─────────────────────────────────────────
  // 追加: slot helper を使って top/bottom の描画を解決します。
  // 変更: showTopBar / showBottomBar(既定 true)を最優先のマスタースイッチにします。
  //   false のときは renderTopBar / renderBottomBar / enableGlobalFilter に関わらず当該バーを
  //   一切描画しません(矛盾指定時はキルスイッチ勝ち)。true のときは従来どおり
  //   「カスタム renderer → 既定バー」の順で解決します。
  // 変更(バー内訳): 既定トップバーの中身を 2 パート(summary / filter)に分け、show* で出し分けます。
  //   - summary: showTopBarSummary に従う。
  //   - filter : showTopBarFilter かつ globalFilterEnabled(機能有効)が前提
  //              (無効な機能の入力欄は出さない)。
  //   両方とも非表示(中身が空)になる場合は既定バー自体を描画しません(空バーを出さない)。
  //   なお renderTopBar 指定時はカスタム側が中身を全て決めるため show* 内訳は関与しません。
  const showDefaultTopSummary = showTopBarSummary;
  const showDefaultTopFilter = showTopBarFilter && globalFilterEnabled;
  const defaultTopBar =
    showDefaultTopSummary || showDefaultTopFilter ? (
      <DefaultGridTopBar
        slot={slots.toolbar}
        // 変更(監査 M-04): slotContext を丸ごと渡さず、使うフィールドだけを渡します(開発ビルドの props 差分記録が
        //   context の rows / filteredRows = 全行の配列を走査して 100 万行で数十秒かかっていたため)。
        derivedSummary={slotContext.derivedSummary}
        globalFilterText={slotContext.globalFilterText}
        setGlobalFilterText={slotContext.setGlobalFilterText}
        showSummary={showDefaultTopSummary}
        showFilter={showDefaultTopFilter}
        showCounts={showTopBarCounts}
        globalFilterPlaceholder={globalFilterPlaceholder}
        globalFilterIcon={globalFilterIcon}
        // 追加(FM-3): Filters chip クリックでフィルター管理パネルをトグルします
        //   (フィルター機能が無効なら渡さない = chip は従来どおり非クリックの span)。
        onFilterSummaryClick={
          columnFilterEnabled && toolPanelAvailable ? handleFilterSummaryChipClick : undefined
        }
        filterPanelOpen={activeToolPanelTab === 'filter'}
        loadingText={loading ? localeTexts.loadingRows : null}
      />
    ) : null;

  const resolvedTopBar = !showTopBar
    ? null
    : resolveGridSlot(renderTopBar, slotContext, defaultTopBar);

  // 追加(1.13.0 / 差分の表示 showRemoved): 削除の行の描画設定(行番号の読み上げの名前)。
  const removedRowDescription = (localeTexts as DiffViewTexts).diffRemovedRow;
  const removedRowLayer = useMemo(
    () => (diffShowRemoved && removedViewIndexes ? { description: removedRowDescription } : undefined),
    [diffShowRemoved, removedViewIndexes, removedRowDescription],
  );
  // 追加(1.13.0 / 差分の表示): 下部バーの差分の件数(追加・削除・変更)と変更を回る ▲ ▼(ユーザー判断 D)。
  const DiffBarChip = diffViewParts?.DiffBarChip;
  const diffTexts = localeTexts as DiffViewTexts;
  const diffCanNavigate =
    changeSnapshot.cellCount > 0 || changeSnapshot.addedCount > 0 || (diffShowRemoved && changeSnapshot.removedCount > 0);
  // 変更(1.13.0 の実アプリでの点検 RD3-08): rows や baseline を丸ごと差し替えて比べ直している間も「比べています…」(前の結果を
  //   新しい行数と並べていた)。
  const diffComparing = diffInfo?.result == null || diffInfo.running;
  // 追加(1.13.0 の実アプリでの点検 RD2-10 / RD3-08): changedOnly の空の表は「変更はありません」/「比べています…」(「一致する行が
  //   ありません」は絞り込みに読めた)。
  const diffEmptyText =
    diffChangedOnly && rows.length > 0
      ? diffComparing
        ? diffTexts.diffComparing
        : changeSnapshot.cellCount + changeSnapshot.addedCount + changeSnapshot.removedCount === 0
          ? diffTexts.diffNoChanges
          : null
      : null;
  const diffBarChip =
    diffActive && DiffBarChip && diffViewParts ? (
      <DiffBarChip
        parts={diffViewParts.formatDiffSummaryParts(changeSnapshot, !diffComparing, diffTexts)}
        comparingText={diffTexts.diffComparing}
        separator={diffTexts.unsavedSeparator}
        prevLabel={diffTexts.diffPrevChange}
        nextLabel={diffTexts.diffNextChange}
        canNavigate={diffCanNavigate}
        onPrev={gridApi.handle.goToPrevChange}
        onNext={gridApi.handle.goToNextChange}
      />
    ) : null;

  // 追加(1.15.0 / ページ送り): 既定の下部バーの右のページ送り(renderBottomBar で差し替えた表では描かず ctx.pagination を渡す)と、
  //   下部バーを出さない表の下の帯(ページを替える手段が無くなるため)。
  const Pager = paginationParts?.Pager;
  const pagerTexts = localeTexts as FeatureLocaleText<NonNullable<NonNullable<typeof paginationParts>['localeText']>>;
  const barPager =
    Pager && paginationContext ? (
      <Pager
        info={paginationContext}
        localeTexts={pagerTexts}
        variant="bar"
        withCounts={showBottomBarCounts}
        loading={loading}
      />
    ) : null;
  const pagerBand =
    !showBottomBar && Pager && paginationContext ? (
      <div className="ssg-pager-band">
        <Pager info={paginationContext} localeTexts={pagerTexts} variant="band" loading={loading} />
      </div>
    ) : null;

  // 追加: bottom は未指定時に既定ステータスバーを表示します。
  const resolvedBottomBar = !showBottomBar
    ? pagerBand
    : resolveGridSlot(
        renderBottomBar,
        slotContext,
        <DefaultGridBottomBar
          slot={slots.statusBar}
          derivedSummary={slotContext.derivedSummary}
          selectionAggregates={slotContext.selectionAggregates}
          showCounts={showBottomBarCounts}
          localeTexts={localeTexts}
          SelectionAggregates={features.selectionAggregates.SelectionAggregates}
          unsavedText={
            changeTrackingParts && !diffActive
              ? changeTrackingParts.formatUnsavedSummary(unsavedChanges, localeTexts as ChangeTrackingTexts)
              : null
          }
          diffChip={diffBarChip}
          loadingText={loading ? localeTexts.loadingRows : null}
          pager={barPager}
        />,
      );

  // ── render ────────────────────────────────────────────
  // 変更(fill-height): height/maxHeight → inline style の解決は logic/gridHeight へ移しました。
  //   - 両者未指定: inline を付けず CSS 既定 480px に委ねる(従来挙動・後方互換)。
  //   - number / '%' を含まない文字列: スクロールコンテナの明示高さ(従来どおり)。
  //   - '%' を含む文字列('100%' 等): ルートへ高さを当てて .ssg-root--fill-height で flex column 化し、
  //     バーを除いた残りをスクロールコンテナへ配分します(旧実装は '%' が .ssg-shell(高さ auto)基準で
  //     解決され、親が確定高さでも全行分まで伸びていました)。
  //   - maxHeight: スクロールコンテナの高さ上限(height と併用可)。
  const heightLayout = resolveGridHeightLayout(height, maxHeight);
  const scrollContainerStyle: CSSProperties | undefined =
    heightLayout.scrollContainerStyle;

  // 追加(1.9.0 / ツリーデータ): ハンドル(setTreeRowOpen / expandAllTreeRows / collapseAllTreeRows / revealRow / getState)と
  //   エクスポートが読む木の段と操作。開閉の通知は passive でまとめて呼びます(engine.treeRowOpenNotifier)。
  const treeApi = useMemo(
    () =>
      treeStage && treeColumnKey !== undefined
        ? {
            stage: treeStage,
            columnKey: treeColumnKey,
            filterSignature: treeFilterSignature,
            getClosedRowKeys: rowPipeline.getClosedTreeRowKeys,
            getOpenResolver: rowPipeline.getTreeOpenResolver,
            getAllOpenDisplay: rowPipeline.getTreeAllOpenDisplay,
            notifyOpenChange: engine.treeRowOpenNotifier.push,
          }
        : undefined,
    [treeStage, treeColumnKey, treeFilterSignature, rowPipeline, engine],
  );
  // ── imperative API(ref ハンドル)──────────────────────
  // 変更(本体分解 E-5): 実体は engine/gridApi.ts(React 非依存)。update(レイアウト effect)で最新の状態 / 派生値 /
  //   連携先を渡し、ハンドルは 1 回だけ生成した参照安定なオブジェクトをそのまま返します(旧 apiStateRef =
  //   30 フィールドのレンダー中 ref 代入を解消)。
  useControllerLifecycle(gridApi, {
    scrollContainerRef,
    dispatch,
    // 追加(1.19.0 / 複数の範囲): selectRanges が 2 つ以上を選べる表か。
    multiRangeSelection: multiRangeActive,
    // 追加(1.16.0 / セルの結合): エクスポートの cellSpans。
    cellSpans: engine.cellSpan,
    // 追加(1.18.0 / 画面で書けるメモ): エクスポートの notes(書いたメモの表)と openCellNote の開く口。
    cellNotes: cellNotesActive ? cellNoteIndex : undefined,
    openCellNote: cellNotesActive && cellNotesController !== null ? cellNotesController.open : undefined,
    // 追加(1.10.0 / 入力行): focusNewRow() が移る最初の編集できる列を決める。
    readOnly: editLocked,
    rowModel,
    viewRowCount,
    leafRowCount,
    groupTree,
    rowMetrics,
    paneLayout,
    orderedColumns,
    columns,
    onColumnsChange,
    includeGroupingInState,
    uiState,
    // 追加(dogfood DU-06): applyState / getState が store の今の状態を読むため。
    getUiState: gridStore.getState,
    // 追加(dogfood DU-02): focus() / startEditing() の委譲先(ルートへの focus は imeDirectInput 有効時は入力受けへ回る)。
    focusGrid: focusGridRoot,
    beforeDetailRowsCollapse: detailRows.returnFocusFromCards,
    startEditCell: tryStartEditCell,
    // 追加(1.15.0 / ページ送り): ほかのページのセルの編集を始められるか(ページを替える前に確かめる)と、ページ送りの接続。
    canStartEditCell: cellCommands.canStartEdit,
    pagination:
      pageWindow === null
        ? null
        : {
            controller: engine.pagination,
            fullRowModel: baseRowModel,
            hasNewRow: newRowActive && !loadingEmpty,
            applyServerSideCellEdits: applyServerSideCellEditsAbsolute,
          },
    // 追加(1.6.0 / 列見出しの多段化): setColumnGroupOpen / getState の closedColumnGroups / エクスポートの段。
    columnGroupTree,
    headerHeight,
    verticalScaleFactor,
    leftPaneTotalWidth,
    rightPaneTotalWidth,
    centerLeadingWidth,
    windowFirstRow,
    windowLastRow,
    physicalBodyHeight,
    // 追加(監査 M-05): scrollToBottom() 直後の末尾再補正を行高実測モードに限るための判定です。
    measuredRowHeights: autoHeightActive || detailActive,
    rows,
    isServerSide,
    serverSideRefresh: serverSide.refresh,
    serverSideRetryFailed: serverSide.retryFailedBlocks,
    serverSideLoading: serverSide.isLoading,
    resolvedRowKeyGetter,
    isRowExportable,
    // 追加(label-row ④): ラベル行のエクスポート設定(scope 'raw' の除外 / includeLabelRows の出力値)。
    labelRowExport,
    // 追加(英語対応): getInvalidCells のメッセージ・エクスポートの小計の文言。
    localeTexts,
    // 追加(段階 2 N-4): getRowNumber が行番号の列と同じ番号を返すため(ラベル行を数えない)。
    labelViewIndexes: numberSkipViewIndexes,
    // 追加(合計行 3A): 合計行のエクスポート(includeTotalRow)と、末尾 / 行を見せる位置の計算に使う高さ。
    totalRowExport,
    pinnedRowsExport,
    footerHeight,
    // 追加(段階 2 の確かめ直し N4-1): scrollToRow / scrollToCell が上へ見せる行をラベル行の固定の帯の下に置く。
    stickyTopInset,
    activeToolPanelTab,
    openToolPanel,
    closeToolPanel,
    // 追加(F-2): セル内検索の命令的 API(openFind / closeFind / findNext / findPrev)の委譲先。
    find: {
      open: engine.find.open,
      close: engine.find.close,
      next: engine.find.next,
      prev: engine.find.prev,
      // 追加(1.12.0 / 検索と置換): openFind({ replace: true }) / replaceNext / replaceAll の委譲先(置換が使えるときだけ)。
      replace: findReplaceEnabled
        ? {
            open: engine.findReplace.open,
            replaceCurrent: engine.findReplace.replaceCurrent,
            replaceAll: engine.findReplace.replaceAll,
          }
        : undefined,
    },
    undoRows,
    // 追加(1.8.0): 変更の追跡(getChanges / markChangesSaved / revertChanges の委譲先)。
    changeTracker,
    changeTrackingActive,
    // 追加(1.13.0 / 差分の表示): goToNextChange / goToPrevChange(削除の行に動いたら行に目印)。
    diffActive,
    setChangeNavRow,
    announceChangeNav,
    // 追加(1.9.0 / ツリーデータ): 木の開閉のハンドル・getState の closedTreeRows・エクスポートの深さ・検索の移動。
    treeData: treeApi,
    redoRows,
    canUndoRows,
    canRedoRows,
    clearUndoHistory,
    // 追加(段階 2 DU-21): applyRows の委譲先(履歴に積んでから onRowsChange。1.1.0 から関数の形と undoable: false)。
    applyRowsChange: applyRowsWithHistory,
    // 追加(1.14.0): setCellValues の書いてよいセルの判定と、serverSide の書き込み口。
    canEditCell,
    applyServerSideCellEdits,
    detailRowEnabled,
    detailIsExpandable,
    detailIndexCacheRef: detailIndexCacheHolder,
    moveRowByKey,
    commitRowSelection: rowSelectionCommands.commitRowSelection,
    pendingRowSelection: rowSelectionCommands.pendingRowSelection,
    // 変更(1.1.0 の確かめ直しの見直し): 命令的なスクロールでは、アクティブセルの合わせ直しをやめます(1 秒の間に
    //   scrollToTop などを呼ぶと、行を測り直したときにアクティブセルへ引き戻していた)。
    markApiScroll: () => {
      cancelActiveCellFollow();
      return scrollSync.markApiScroll();
    },
  });
  useImperativeHandle(ref, () => gridApi.handle, [gridApi]);

  // 追加(1.9.0 / ツリーデータ): 閉じている親の行のキー(絞り込みの間の開閉は入れない。内容が同じなら通知しない)。
  const treeClosedRowKeys = useMemo(
    () => (treeStage ? rowPipeline.getClosedTreeRowKeys(uiState.treeOpen) : null),
    [treeStage, rowPipeline, uiState.treeOpen],
  );
  // ── onStateChange(永続スライス + 列メタ変化の通知)──────
  // 設計: 純ロジック decideStateChangeEmit に判定を委ね、ここは「現在 snapshot を作って判定 → 必要なら
  //   通知 → lastEmitted を更新」の薄い配線に留めます。effect は永続 3 スライス + 列メタ(columns)+
  //   dragState の参照変化でのみ走ります(activeCell / selection 等の一時 UI 変化では監視対象の参照が
  //   変わらないため走りません)。判定詳細(ドラッグ中保留 / 初回非発火 / 同値非発火)は純ロジック側。
  //   列メタ(可視 / 順序 / ピン)は columns prop なので、変化検出のため columns を監視 + snapshot に含め、
  //   isSameGridState の列メタ比較で no-op 参照変化(同値の新配列)を握りつぶします。
  //   onStateChange は latest-ref 経由で読み、毎レンダーで新しいインライン関数が渡されても effect を
  //   再実行しません(deps から外します)。先頭ガードで onStateChange 未使用時は snapshot+比較すら
  //   行いません(計算ゼロ)。未使用時は lastEmitted が null のままですが、後から付いた初回は prev=null で
  //   非発火→baseline 記録となり整合的です。
  // 変更(本体分解 E-6a): 判定 / 通知は engine/notifiers.ts の createStateChangeNotifier へ(passive = 旧 effect と同じ)。
  useControllerLifecycle(
    engine.stateChangeNotifier,
    {
      columnWidths: uiState.columnWidths,
      filters: uiState.filters,
      sort: uiState.sort,
      dragState: uiState.dragState,
      columns,
      // 追加(1.2.0 / H-04): 折りたたんだグループ(includeGroupingInState のときだけ状態に入る)。
      collapsedGroupKeys: uiState.collapsedGroupKeys,
      includeGroupingInState,
      // 追加(1.6.0 / 列見出しの多段化): 閉じている列のグループ(開閉できるグループがあるときだけ状態に入る)。
      closedColumnGroupKeys: uiState.closedColumnGroupKeys,
      columnGroupTree,
      // 追加(1.9.0 / ツリーデータ): 閉じている親の行のキー(ツリーデータのときだけ状態に入る)。
      closedTreeRows: treeClosedRowKeys,
      // 追加(1.15.0 のレビュー): ページと 1 ページの行の数(ページ送りのときだけ状態に入る。getState と同じ今のページ)。
      //   変更(1.15.0 の実アプリの点検): 行が 0 の間(読み込み前)は store に残しているページ(initialState のページ)。
      page: resolveStatePage(pageWindow),
      pageSize: pageWindow?.pageSize,
      pageProvisional: pageWindow?.provisional === true,
      onStateChange,
      onFiltersChange,
      onSortChange,
    },
    'passive',
  );
  // 追加(1.9.0 / ツリーデータ): 木の行の開閉の通知(開閉の印・キー・setTreeRowOpen・revealRow・検索の移動で開閉した行ごと)。
  useControllerLifecycle(engine.treeRowOpenNotifier, { onTreeRowOpenChange }, 'passive');
  // 追加(1.6.0 / 列見出しの多段化): 列のグループの開閉の通知(最初の描画では呼ばない)。
  useControllerLifecycle(
    engine.columnGroupOpenNotifier,
    {
      closedColumnGroupKeys: uiState.closedColumnGroupKeys,
      columnGroupTree,
      onColumnGroupOpenChange,
    },
    'passive',
  );

  // 変更(DevBI の報告): ポップアップへトークンを写すとき(hooks/usePortalTokens)の元として、表の要素を渡します。
  const shellElement = (
    <div
      className={cx(
        'ssg-root',
        // 追加(THEME-2): density プリセット修飾子(standard は付与なし=既定寸法のまま)。
        density !== 'standard' && `ssg-root--density-${density}`,
        // 追加(TH-DK-2): ダークテーマ修飾子(light は付与なし=既定トークンのまま)。
        themeClassName,
        // 追加(motion-0): モーション停止の修飾子('on' は付与なし=既定の継続時間のまま)。
        motionClassName,
        // 追加(motion-1 / M-1): ポインタで範囲選択をドラッグ中はオーバーレイを瞬時に追従させます(styles.css で
        //   transition を切る。キーボード移動 / クリックでは滑る)。
        uiState.dragState?.type === 'selection' && 'ssg-root--selecting',
        // 追加(フィルハンドル 1A): ハンドルをドラッグ中(十字カーソル / オーバーレイの瞬時追従)。
        fill.filling && 'ssg-root--filling',
        // 追加(motion-3 / M-4・M-5): 行の並び替えアニメ(行要素の transform に transition)。
        animateRowsActive && 'ssg-root--animate-rows',
        // 追加(1.13.0 のレビュー DA-5): 列の幅を引いている間(範囲の飾りの枠を滑らせない)。
        uiState.dragState?.type === 'columnResize' && 'ssg-root--resizing-column',
        // 追加(motion-5 / M-6): クロスヘア(列ヘッダー / 行番号を選択色で染める。列の帯は ColumnHoverOverlay)。
        hoverHighlight === 'cross' && 'ssg-root--hover-cross',
        // 追加(1.16.0 の別視点のレビュー): セルの結合を描いている(内部のクラス。列のホバーの帯を結合の行より上へ)。
        cellSpanIndex.active && 'ssg-root--cell-spans',
        // 追加(THEME-3): readonly 淡色表示の opt-in 修飾子(styles.css 側で :where ゲート)。
        dimReadOnlyCells && 'ssg-root--dim-readonly',
        // 追加(1.5.0 / serverSideRefetch="keep"): 取り直しの間に前の行を見せている(行を薄くする)。
        refetchingRows && 'ssg-root--refetching',
        // 追加(1.15.0): 読み込み中(行が無い間の骨組みのときも、行があって薄くする面と動く線のときも)。
        loading && 'ssg-root--loading',
        // 追加(1.13.0 / 差分の表示): baseline と比べている(変更のセル・追加の行・削除の行を色で塗る。ユーザー判断 C)。
        diffActive && 'ssg-root--diff',
        // 追加(fill-height): '%' を含む height のときだけ flex column 化します(styles.css)。
        heightLayout.fillParent && 'ssg-root--fill-height',
        className,
        slots.root?.className,
      )}
      // 変更(fill-height): 親基準モードの高さ(rootStyle)を先頭に置き、利用側の style が後勝ちです。
      style={mergeStyles<CSSProperties>(heightLayout.rootStyle, slots.root?.style, style)}
    >
      {resolvedTopBar}

      {/* 追加(FM-2): フィルターチップバー(opt-in)。適用中の列フィルターをチップで常時表示します。
          entries / ハンドラはフィルター管理パネル(FM-1)と完全共用です(要約・非表示列の扱いが
          自動で一致)。0 件時はコンポーネント側が null を返すため、条件は prop のみで判定します。 */}
      {/* 変更(差し込み式 段階 5): 部品は機能セットの filtering から(無い構成の代役は何も描かない)。 */}
      {showFilterChipBar && (
        <features.filtering.FilterChipBar
          slot={slots.filterChipBar}
          entries={filterManagerEntries}
          canFilter={columnFilterEnabled}
          onEditFilter={jumpToColumnFilter}
          onClearFilter={handleFilterManagerClearFilter}
          onClearAllFilters={handleFilterManagerClearAll}
        />
      )}

      <div
        ref={gridRootRef}
        className="ssg-shell"
        style={{ cursor: isAutosizing ? 'progress' : undefined }}
        onDragStart={handleNativeDragStart}
        // 追加(UI hover): grid 本体(ヘッダー+ボディ)から出たら行ホバーをクリアします。
        onPointerLeave={() => {
          applyHoveredRowChange(null);
          // 追加(motion-5 / M-6): クロスヘアの列ホバーも本体から出たら消します。
          if (hoverHighlight === 'cross') {
            setHoveredColumnIndex(null);
          }
        }}
        // 追加(1.0.2 / 2026-11-09 実アプリの総点検 C-06): ラベル行(全幅の帯。固定した帯も)には行のホバーも列の帯も
        //   出しません。セルからラベル行へポインタを動かしたとき、前の行のホバーと列の帯が残っていました(ラベル行には
        //   セルの pointerenter が無いため)。
        onPointerOver={(event) => {
          if (
            event.target instanceof Element &&
            event.target.closest('[data-ssg-label-row], [data-ssg-sticky-label]') !== null
          ) {
            applyHoveredRowChange(null);
            if (hoverHighlight === 'cross') {
              setHoveredColumnIndex(null);
            }
          }
        }}
        onPointerMoveCapture={(event) => {
          pointerClientRef.current = { x: event.clientX, y: event.clientY };
          updateSelectionFromPointer(event.clientX, event.clientY);
        }}
        // 追加(フォーカスの枠): マウス / タッチで触ったら data-ssg-pointer を付け、キーを押したときと、フォーカスが
        //   グリッドの外へ移ったときに外します(styles.css の .ssg-shell:focus-visible。Chromium はクリックでシェルへ
        //   フォーカスを移した後も :focus-visible にするため、枠を出すのはキーボードで操作しているときだけにする)。
        //   ウィンドウを切り替えたときの blur(document.hasFocus() が false)では外しません。
        onPointerDownCapture={(event) => event.currentTarget.setAttribute('data-ssg-pointer', '')}
        onKeyDownCapture={(event) => event.currentTarget.removeAttribute('data-ssg-pointer')}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget) && document.hasFocus()) {
            event.currentTarget.removeAttribute('data-ssg-pointer');
          }
        }}
        // 追加: popup(フィルター / 列メニュー)open 中は grid root を tab フォーカス対象から外します。
        tabIndex={isAnyGridPopupOpen ? -1 : 0}
        // 追加(audit V-05): フォーカスを持つシェルからアクティブセルを指します(aria-activedescendant を持てる
        //   role として group。表そのもの(role="grid")は内側のスクロールコンテナ。シェルには検索バー / エラー
        //   バー / 入力受けなど表の行ではない要素も入るため)。
        role="group"
        aria-activedescendant={activeDescendantId}
        // 追加(フォーカスの枠): アクティブセルがあるか(画面外でも)。無いときだけシェルにフォーカスの枠を出します
        //   (styles.css の .ssg-shell:focus-visible。Tab で入った直後など)。
        data-ssg-has-active-cell={uiState.activeCell === null ? undefined : ''}
        // 追加: popup open 中は root の keyboard/paste handler 自体を外します。
        onKeyDown={handleShellKeyDown}
        onPaste={isAnyGridPopupOpen ? undefined : handlePaste}
        // 追加(バッチ②): ボディ右クリックの委譲。未 opt-in / 対象外は素通しで標準メニューになります。
        onContextMenu={handleBodyContextMenu}
      >
        {/* ── 変更(10-G): 縦横スクロールを 1 本化した共有スクロールコンテナ ── */}
        {/*   旧: 中央ペインのみ overflow:auto + 左右ペインを JS の transform で同期     */}
        {/*   新: 外側コンテナが縦横ともネイティブスクロール / 固定列は position: sticky  */}
        {/*   pinned 列がない場合は左右ペインが width:0 で非表示、中央ペインのみ表示。     */}
        <div
          ref={scrollContainerRef}
          // 追加(dogfood DF-08): スクロールする要素は、中にフォーカスできる要素が無いとブラウザ(Chrome 130 以降など)が Tab で
          //   止まる要素にします。見出しの ⋮ などを Tab の順番から外したので、ここも外し(tabIndex=-1)、クリック等でここに
          //   フォーカスが来たときはシェル(キー操作を受ける要素)へ移します。
          tabIndex={-1}
          onFocus={handleScrollContainerFocus}
          // 追加(audit V-05): ARIA の表。行数は見出し行 + 表示行(仮想化で描画していない行も数える)、列数は
          //   行番号列 + 視覚順の列。範囲選択できるなら複数選択可、readOnly なら読み取り専用。
          // 変更(1.9.0 / ツリーデータ): ツリーデータのときは treegrid(行に aria-level / aria-expanded)。
          role={treeStage ? 'treegrid' : 'grid'}
          aria-label={ariaLabel}
          // 変更(合計行 3A): 合計行を表示しているときは 1 行足します(見出し行 + 表示行 + 合計行)。
          aria-rowcount={ariaBodyRowCount + 1 + pinnedTopCount + pinnedBottomCount + (totalRowEnabled ? 1 : 0) + headerRowDepth}
          aria-colcount={orderedColumns.length + 1}
          aria-multiselectable={enableRangeSelection || undefined}
          aria-readonly={readOnly || undefined}
          // 追加(1.5.0 / serverSideRefetch="keep"): 前の行を見せたまま取り直している間は読み込み中。
          aria-busy={refetchingRows || loading || undefined}
          className={cx(
            'ssg-scroll-container',
            // 追加(scrollHint): カスタムスクロールバー有効時はネイティブ縦バーを隠し、
            //   右端にガターぶんの余白(margin-right)を空けます(GridScrollHint が描画)。
            //   minRows 未達時(activeScrollHint=null)はネイティブバーのままにします。
            activeScrollHint?.scrollbar === true &&
              'ssg-scroll-container--custom-scrollbar',
          )}
          style={scrollContainerStyle}
        >
          <div
            className="ssg-inner-row"
            style={{
              width: totalScrollWidth,
              minWidth: totalScrollWidth,
              // 変更(合計行 3A): 下端に固定する合計行の高さを足します(無効時 0)。
              height: headerHeight + physicalBodyHeight + footerHeight,
            }}
          >

          {/* ── 左固定ペイン ── */}
          {/* 変更(10-C): 左固定列があるときだけヘッダー・ボディ・行ヘッダーを描画します。*/}
          {/*   固定列が無いときは hasLeftPane=false で width:0 の空ペイン（従来どおり）。*/}
          <div
            ref={leftPaneScrollRef}
            // 変更(段階 2 DU-22): 行ヘッダーだけの左ペイン(左固定列なし)は境界線と影を付けません(見た目は今までの行ヘッダーのまま)。
            style={pinnedPaneStyle('left', leftPaneTotalWidth, paneLayout.left.entries.length > 0)}
          >
            {hasLeftPane && (
              <div
                style={{
                  position: 'relative',
                  // 追加(scroll-space 仮想化 修正2): scaling 時の wrapper translateY は正値
                  //   (最大 ≈ physicalBodyHeight)になり、CSS transform はスクロールコンテナの
                  //   scrollable-overflow を下方向へ広げます。その結果、最終行の下に余分な
                  //   スクロール領域(余白)が生じます。overflow: clip でこの relative ボックス
                  //   ([0, headerHeight+physicalBodyHeight])外への波及を遮断します。
                  //   overflow: clip はスクロールコンテナを生成しないため sticky ヘッダーには
                  //   影響せず、ヘッダー/行/オーバーレイはいずれもこのボックス内に収まるため
                  //   視覚的なクリップも起きません。
                  overflow: 'clip',
                  width: leftPaneTotalWidth,
                  minWidth: leftPaneTotalWidth,
                  // 変更(合計行 3A): 合計行(ボックスの下端の sticky 行)の高さを足します。
                  height: headerHeight + physicalBodyHeight + footerHeight,
                }}
              >
                {/* 追加(1.6.0 / 列見出しの多段化): 列のグループの段(列見出しの行の前の sticky の器)。 */}
                {renderColumnGroupHeader('left', leftLeadingWidth)}
                <GridHeaderRow
                  {...headerRowGroupProps}
                  pane="left"
                  ownsRowHeader
                  leadingWidth={leftLeadingWidth}
                  headerHeight={columnHeaderHeight}
                  rowHeaderCellStyle={rowHeaderCellStyle}
                  slots={slots}
                  isCornerHovered={isCornerHovered}
                  isWholeGridSelected={isWholeGridSelected}
                  showSelectAllCheckbox={enableSelectAllRows}
                  selectAllState={selectAllRowsState}
                  filteredRowsLength={viewRowCount}
                  visibleColumnsLength={visibleColumns.length}
                  renderEntries={leftRenderEntries}
                  hoveredColumnIndex={hoveredColumnIndex}
                  selectionSnapshot={selectionSnapshot}
                  selectedColumnRuns={selectionLookup?.columnRuns}
                  columnFilterValues={headerColumnFilterValues}
                  sortState={uiState.sort}
                  onCornerPointerDown={handleCornerHeaderPointerDown}
                  onCornerPointerEnter={handleCornerPointerEnterStable}
                  onCornerPointerLeave={handleCornerPointerLeaveStable}
                  onColumnHeaderPointerDown={handleColumnHeaderPointerDown}
                  onColumnHeaderPointerEnter={handleColumnHeaderPointerEnter}
                  onColumnHeaderPointerLeave={handleColumnHeaderPointerLeaveStable}
                  onColumnResizePointerDown={handleColumnResizePointerDown}
                  enableColumnMenu={columnMenuEnabled}
                  enableColumnResize={enableColumnResize}
                  openedMenuColumnKey={openedMenuColumnKey}
                  onColumnMenuButtonPointerDown={openColumnMenuFromButtonClosingFilter}
                  onColumnMenuButtonClick={openColumnMenuFromButtonClick}
                  onColumnHeaderContextMenu={openColumnMenuFromContextMenu}
                  onColumnDragHandlePointerDown={headerDragHandler}
                />
                {/* 追加(1.17.0 / 見出しのフィルター欄): 列見出しの行の直後の欄の段(sticky)。 */}
                {renderHeaderFilterRow('left', true, leftLeadingWidth, leftRenderEntries)}
                {/* 追加(1.1.0 / 固定行): 上に固定する行(列見出しの直後の sticky の器)。 */}
                {renderPinnedRows('top', 'left', true, leftLeadingWidth, leftRenderEntries)}

                {/* 追加(10-D): 左固定ペイン内の overlay（ペインローカル座標）。*/}
                {/*   active cell / 選択範囲が左固定列にあるときだけ矩形が出ます。*/}
                {/* 変更(10-G): overlay + body をまとめる絶対配置レイヤーです。       */}
                {/*   transform 同期は廃止し、縦スクロールは共有コンテナが担います。  */}
                {/*   この div が絶対配置子の containing block となり、中のセルは        */}
                {/*   headerHeight + start で配置され、sticky ヘッダーの背面を流れます。*/}
                {/* 追加(label-row ③.5): ラベル行の縦スクロール固定レイヤー(ヘッダー直後の通常フロー / sticky)。 */}
                {StickyLabelLayer && (
                  <StickyLabelLayer
                    pane="left"
                    ownsRowHeader
                    entry={stickyLabelEntry}
                    headerHeight={headerHeight}
                    rowHeaderCellStyle={rowHeaderCellStyle}
                    renderContent={null}
                    contentStickyLeft={0}
                    contentWidth={0}
                    rowClassName={stickyLabelSlot.className}
                    rowStyle={stickyLabelSlot.style}
                    slots={slots}
                  />
                )}
                <div
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    width: leftPaneTotalWidth,
                    height: headerHeight + physicalBodyHeight,
                    // 追加(scroll-space 仮想化): 行/overlay を物理ウィンドウへ引き込む変換。
                    transform: bodyLayerTransform,
                  }}
                >
                {/* 追加(1.13.0 / 範囲の飾り): 行と列のキーの範囲の枠と名札(選択の枠より下)。 */}
                {RangeDecorationFrames && (
                  <RangeDecorationFrames
                    frames={rangeDecorationFramesForPane('left')}
                    headerHeight={headerHeight}
                    baseOffset={overlayBaseOffset}
                    leadingWidth={leftLeadingWidth}
                  />
                )}
                {/* 追加(1.12.0 / 検索と置換): 「選んだ範囲だけ」の範囲の色(選択の枠より下)。 */}
                {FindScopeOverlay &&
                  findScopeRectsForPane('left').map((rect, segmentIndex) => (
                    <FindScopeOverlay
                      key={segmentIndex}
                      rect={rect}
                      headerHeight={headerHeight}
                      baseOffset={overlayBaseOffset}
                      leadingWidth={leftLeadingWidth}
                    />
                  ))}
                {/* 追加(1.19.0 / 複数の範囲): 足した範囲の細い枠(最後の範囲の枠より下)。 */}
                {extraSelectionRects?.left.map((rect, segmentIndex) => (
                  <SelectionOverlay
                    slot={slots.selectionOverlay}
                    key={`extra-${segmentIndex}`}
                    rect={rect}
                    extra
                    headerHeight={headerHeight}
                    baseOffset={overlayBaseOffset}
                    leadingWidth={leftLeadingWidth}
                  />
                ))}
                {(
                  selectionRectsForPane('left') ?? [selectionRectForPane('left')]
                ).map((rect, segmentIndex) => (
                  <SelectionOverlay
                    slot={slots.selectionOverlay}
                    key={segmentIndex}
                    rect={rect}
                    headerHeight={headerHeight}
                    baseOffset={overlayBaseOffset}
                    leadingWidth={leftLeadingWidth}
                  />
                ))}
                {/* 追加(motion-4 / M-3): コピー範囲の動く点線(選択の塗りと同じ座標系)。 */}
                {CopyRangeOverlay &&
                  copyRectsForPane('left').map((rect, segmentIndex) => (
                    <CopyRangeOverlay
                      slot={slots.copyRangeOverlay}
                      key={segmentIndex}
                      rect={rect}
                      headerHeight={headerHeight}
                      baseOffset={overlayBaseOffset}
                      leadingWidth={leftLeadingWidth}
                    />
                  ))}
                {/* 追加(motion-5 / M-6): クロスヘアのポインタ列の帯。 */}
                {ColumnHoverOverlay && (
                  <ColumnHoverOverlay
                    rect={columnHoverRectForPane('left')}
                    headerHeight={headerHeight}
                    baseOffset={overlayBaseOffset}
                    leadingWidth={leftLeadingWidth}
                  />
                )}

                <ActiveCellOverlay
                  slot={slots.activeCellOverlay}
                  rect={activeCellRectForPane('left')}
                  headerHeight={headerHeight}
                  baseOffset={overlayBaseOffset}
                  leadingWidth={leftLeadingWidth}
                />
                {/* 追加(フィルハンドル 1A): ハンドル / ドラッグ中の点線 / 埋めたあとのボタン。 */}
                {fill.renderLayer('left', leftLeadingWidth)}

                <CellEditorLayer
                  slots={slots}
                  rect={editorRectForPane('left')}
                  headerHeight={headerHeight}
                  baseOffset={overlayBaseOffset}
                  leadingWidth={leftLeadingWidth}
                  initialValue={editorInitialValue}
                  editor={editingEditor}
                  editorSession={editorSession}
                  themeClassName={portalClassName}
                  onCommit={commitEdit}
                  onCancel={cancelEdit}
                  onCommitToSelection={fillSelectionEnabled ? engine.excelShortcuts.commitToSelection : undefined}
                  onRegisterFlush={registerDraftFlush}
                  onRegisterLateCommit={editController.registerLateCommitReceiver}
                  SearchSelectEditor={features.selectSearch?.SearchSelectCellEditor}
                  DateTimeEditor={features.dateTimeEditors?.DateTimeCellEditor}
                  MultiSelectEditor={features.multiSelect?.MultiSelectCellEditor}
                  align={editingColumn?.align}
                  enterMove={editorEnterMove}
                  domId={cellEditorDomId}
                  alignTop={editorAlignTop}
                  leadingInset={editorLeadingInset}
                />

                <GridBodyLayer
                  activeCellDomId={activeCellDomId}
                  cellEditorDomId={cellEditorDomId}
                  pane="left"
                  ownsRowHeader
                  leadingWidth={leftLeadingWidth}
                  rowModel={layoutRowModel}
                  virtualRows={virtualRows}
                  virtualRowIndexes={virtualRowIndexes}
                  renderEntries={leftRenderEntries}
                  rowHeight={rowHeight}
                  autoHeight={autoHeightActive}
                  verticalAlign={verticalAlign}
                  showCellOverflowTooltip={showCellOverflowTooltip}
                  showValidationMarks={showValidationMarks}
                  conditionalFormatStats={conditionalFormatStats}
                  conditionalFormatResolvers={conditionalFormatFeature}
                  unsavedMarks={unsavedMarks}
                  removedRowLayer={removedRowLayer}
                  changeNavRowKey={changeNavRowKey}
                  activeCellDecorationText={activeCellDecorationText}
                  treeColumnKey={treeStage ? treeColumnKey : undefined}
                  cellSpans={cellSpanLayout}
                  cellNotes={cellNoteIndex}
                  spanStickyTop={spanStickyTop}
                  isServerSide={isServerSide || loadingEmpty}
                  placeholderRows={loadingEmpty}
                  collapsedGroupKeys={uiState.collapsedGroupKeys}
                  onGroupToggle={handleGroupToggle}
                  GroupRow={GroupRow}
                  rowHeaderCellStyle={rowHeaderCellStyle}
                  ariaRowOffset={pinnedTopCount + headerRowDepth}
                  hoveredRowIndex={resolvedHoveredRowIndex}
                  isWholeGridSelected={isWholeGridSelected}
                  enableRowSelection={enableRowSelection}
                  rowSelectionState={rowSelectionState}
                  activeCell={uiState.activeCell}
                  editingCell={uiState.editingCell}
                  selectionSnapshot={selectionSnapshot}
                  selectionLookup={selectionLookup}
                  readOnly={readOnly}
                  canEditCell={canEditCell}
                  onRowHeaderPointerDown={handleRowHeaderPointerDown}
                  onRowHeaderPointerEnter={handleRowHeaderPointerEnter}
                  onRowHeaderPointerLeave={handleRowHeaderPointerLeaveStable}
                  onCellPointerDown={handleCellPointerDown}
                  onCellPointerEnter={handleCellPointerEnter}
                  onCellClick={handleCellClick}
                  onCellDoubleClick={handleCellDoubleClickGuarded}
                  renderCellContent={renderCellContent}
                  getRowClassName={getRowClassName}
                  labelRowLayer={labelRowLayerBand}
                  newRowLayer={newRowLayer}
                  labelViewIndexes={numberSkipViewIndexes}
                  slots={slots}
                />

                {/* 追加(detail ③): 展開行の帯(左固定ペイン幅ぶんの背景だけ。カードは中央ペイン)。 */}
                <GridDetailLayer
                  slots={slots}
                  entries={detailEntries}
                  mode="band"
                  paneWidth={leftPaneTotalWidth}
                  cardStickyLeft={0}
                  cardWidth={0}
                  renderCard={renderDetailCard}
                />
                {/* 追加(row-drag ③): 行ドロップ位置のガイド線(左固定ペイン分)。 */}
                {rowDragAvailable &&
                  renderRowDropIndicator('left', 'ssg-row-drop-indicator ssg-row-drop-indicator--cap')}
                </div>
                {/* 追加(合計行 3A): 下端に固定する合計行(本体ぶんの空きの直後 = ボックスの下端の sticky 行)。 */}
                {/* 追加(1.1.0 / 固定行): 下に固定する行(本体ぶんの空きの後。合計行はその後ろ)。 */}
                {renderFooterRows('left', true, leftLeadingWidth, leftRenderEntries)}
              </div>
            )}

            {/* 追加(13-B3-3): 左固定ペインのドロップインジケータ(縦線)。
                変更点: 旧来は hasLeftPane 内の relative コンテナ直下に置いていましたが、
                空ペイン(pinned-left 0 本)時にも線を出せるよう、常時レンダーされる
                wrapper(sticky;left:0 = absolute 子の containing block)直下へ移しました。
                非空時は wrapper と内側 relative コンテナが原点(0,0)・高さ共通のため、
                leftPx の意味・縦線位置は従来と不変です。 */}
            {columnReorder.renderDropIndicator('left', columnDropIndicatorStyle)}
          </div>

          {/* ── 中央ペイン ── */}
          {/* 変更(10-G): 自前のスクロールは持たず、共有コンテナのスクロールに乗ります。   */}
          {/*   bodyScrollRef はヒットテストの基準矩形としてのみ使用します（scrollTop/Left は 0）。*/}
          {/* 変更(10-C): 行ヘッダーは左固定列が無いときだけ中央が持ちます（従来と同一）。*/}
          <div
            ref={bodyScrollRef}
            className="ssg-center-pane"
            style={{ width: centerContentWidth, minWidth: centerContentWidth }}
          >
            <div
              style={{
                position: 'relative',
                // 追加(scroll-space 仮想化 修正2): wrapper の正値 translateY による
                //   scrollable-overflow 拡張(末尾下の余白)を遮断するクリップ(詳細は左ペイン参照)。
                overflow: 'clip',
                width: centerContentWidth,
                minWidth: centerContentWidth,
                // 変更(合計行 3A): 合計行(ボックスの下端の sticky 行)の高さを足します。
                height: headerHeight + physicalBodyHeight + footerHeight,
              }}
            >
              {/* 追加(1.6.0 / 列見出しの多段化): 列のグループの段(列見出しの行の前の sticky の器)。 */}
              {renderColumnGroupHeader('center', centerLeadingWidth)}
              <GridHeaderRow
                {...headerRowGroupProps}
                pane="center"
                ownsRowHeader={centerOwnsRowHeader}
                leadingWidth={centerLeadingWidth}
                headerHeight={columnHeaderHeight}
                rowHeaderCellStyle={rowHeaderCellStyle}
                slots={slots}
                isCornerHovered={isCornerHovered}
                isWholeGridSelected={isWholeGridSelected}
                showSelectAllCheckbox={enableSelectAllRows}
                selectAllState={selectAllRowsState}
                filteredRowsLength={viewRowCount}
                visibleColumnsLength={visibleColumns.length}
                renderEntries={centerRenderEntries}
                hoveredColumnIndex={hoveredColumnIndex}
                selectionSnapshot={selectionSnapshot}
                selectedColumnRuns={selectionLookup?.columnRuns}
                columnFilterValues={headerColumnFilterValues}
                sortState={uiState.sort}
                onCornerPointerDown={handleCornerHeaderPointerDown}
                onCornerPointerEnter={handleCornerPointerEnterStable}
                onCornerPointerLeave={handleCornerPointerLeaveStable}
                onColumnHeaderPointerDown={handleColumnHeaderPointerDown}
                onColumnHeaderPointerEnter={handleColumnHeaderPointerEnter}
                onColumnHeaderPointerLeave={handleColumnHeaderPointerLeaveStable}
                onColumnResizePointerDown={handleColumnResizePointerDown}
                enableColumnMenu={columnMenuEnabled}
                enableColumnResize={enableColumnResize}
                openedMenuColumnKey={openedMenuColumnKey}
                onColumnMenuButtonPointerDown={openColumnMenuFromButtonClosingFilter}
                  onColumnMenuButtonClick={openColumnMenuFromButtonClick}
                onColumnHeaderContextMenu={openColumnMenuFromContextMenu}
                onColumnDragHandlePointerDown={headerDragHandler}
              />
              {/* 追加(1.17.0 / 見出しのフィルター欄): 列見出しの行の直後の欄の段(sticky)。 */}
              {renderHeaderFilterRow('center', centerOwnsRowHeader, centerLeadingWidth, centerRenderEntries)}
              {/* 追加(1.1.0 / 固定行): 上に固定する行(列見出しの直後の sticky の器)。 */}
              {renderPinnedRows('top', 'center', centerOwnsRowHeader, centerLeadingWidth, centerRenderEntries)}

              {/* 変更(10-D): 中央ペインの overlay をペインローカル座標に切替。*/}
              {/*   leadingWidth は centerLeadingWidth（固定列なしのとき rowHeaderWidth）。*/}
              {/* 追加(scroll-space 仮想化): 行/overlay を物理ウィンドウへ引き込む transform 層
                  (左右ペインと同型)。header と drop indicator は transform 外に置き、
                  ヘッダーは sticky のまま動かしません。原点(0,0)・同サイズの wrapper のため
                  overlay 内部のペインローカル座標は不変で、transform のみ加わります。*/}
              {/* 追加(label-row ③.5): ラベル行の縦スクロール固定レイヤー(ヘッダー直後の通常フロー / sticky)。 */}
              {StickyLabelLayer && (
                <StickyLabelLayer
                  pane="center"
                  ownsRowHeader={centerOwnsRowHeader}
                  entry={stickyLabelEntry}
                  headerHeight={headerHeight}
                  rowHeaderCellStyle={rowHeaderCellStyle}
                  renderContent={renderLabelRowContent}
                  contentStickyLeft={detailCardStickyLeft}
                  contentWidth={detailCardWidth}
                  rowClassName={stickyLabelSlot.className}
                  rowStyle={stickyLabelSlot.style}
                  slots={slots}
                />
              )}
              <div
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: centerContentWidth,
                  height: headerHeight + physicalBodyHeight,
                  transform: bodyLayerTransform,
                }}
              >
                {/* 追加(1.13.0 / 範囲の飾り): 行と列のキーの範囲の枠と名札(選択の枠より下)。 */}
                {RangeDecorationFrames && (
                  <RangeDecorationFrames
                    frames={rangeDecorationFramesForPane('center')}
                    headerHeight={headerHeight}
                    baseOffset={overlayBaseOffset}
                    leadingWidth={centerLeadingWidth}
                  />
                )}
                {/* 追加(1.12.0 / 検索と置換): 「選んだ範囲だけ」の範囲の色(選択の枠より下)。 */}
                {FindScopeOverlay &&
                  findScopeRectsForPane('center').map((rect, segmentIndex) => (
                    <FindScopeOverlay
                      key={segmentIndex}
                      rect={rect}
                      headerHeight={headerHeight}
                      baseOffset={overlayBaseOffset}
                      leadingWidth={centerLeadingWidth}
                    />
                  ))}
                {/* 追加(1.19.0 / 複数の範囲): 足した範囲の細い枠(最後の範囲の枠より下)。 */}
                {extraSelectionRects?.center.map((rect, segmentIndex) => (
                  <SelectionOverlay
                    slot={slots.selectionOverlay}
                    key={`extra-${segmentIndex}`}
                    rect={rect}
                    extra
                    headerHeight={headerHeight}
                    baseOffset={overlayBaseOffset}
                    leadingWidth={centerLeadingWidth}
                  />
                ))}
                {(
                  selectionRectsForPane('center') ?? [selectionRectForPane('center')]
                ).map((rect, segmentIndex) => (
                  <SelectionOverlay
                    slot={slots.selectionOverlay}
                    key={segmentIndex}
                    rect={rect}
                    headerHeight={headerHeight}
                    baseOffset={overlayBaseOffset}
                    leadingWidth={centerLeadingWidth}
                  />
                ))}
                {/* 追加(motion-4 / M-3): コピー範囲の動く点線(選択の塗りと同じ座標系)。 */}
                {CopyRangeOverlay &&
                  copyRectsForPane('center').map((rect, segmentIndex) => (
                    <CopyRangeOverlay
                      slot={slots.copyRangeOverlay}
                      key={segmentIndex}
                      rect={rect}
                      headerHeight={headerHeight}
                      baseOffset={overlayBaseOffset}
                      leadingWidth={centerLeadingWidth}
                    />
                  ))}
                {/* 追加(motion-5 / M-6): クロスヘアのポインタ列の帯。 */}
                {ColumnHoverOverlay && (
                  <ColumnHoverOverlay
                    rect={columnHoverRectForPane('center')}
                    headerHeight={headerHeight}
                    baseOffset={overlayBaseOffset}
                    leadingWidth={centerLeadingWidth}
                  />
                )}

                <ActiveCellOverlay
                  slot={slots.activeCellOverlay}
                  rect={activeCellRectForPane('center')}
                  headerHeight={headerHeight}
                  baseOffset={overlayBaseOffset}
                  leadingWidth={centerLeadingWidth}
                />
                {/* 追加(フィルハンドル 1A): ハンドル / ドラッグ中の点線 / 埋めたあとのボタン。 */}
                {fill.renderLayer('center', centerLeadingWidth)}

                <CellEditorLayer
                  slots={slots}
                  rect={editorRectForPane('center')}
                  headerHeight={headerHeight}
                  baseOffset={overlayBaseOffset}
                  leadingWidth={centerLeadingWidth}
                  initialValue={editorInitialValue}
                  editor={editingEditor}
                  editorSession={editorSession}
                  themeClassName={portalClassName}
                  onCommit={commitEdit}
                  onCancel={cancelEdit}
                  onCommitToSelection={fillSelectionEnabled ? engine.excelShortcuts.commitToSelection : undefined}
                  onRegisterFlush={registerDraftFlush}
                  onRegisterLateCommit={editController.registerLateCommitReceiver}
                  SearchSelectEditor={features.selectSearch?.SearchSelectCellEditor}
                  DateTimeEditor={features.dateTimeEditors?.DateTimeCellEditor}
                  MultiSelectEditor={features.multiSelect?.MultiSelectCellEditor}
                  align={editingColumn?.align}
                  enterMove={editorEnterMove}
                  domId={cellEditorDomId}
                  alignTop={editorAlignTop}
                  leadingInset={editorLeadingInset}
                />

                <GridBodyLayer
                  activeCellDomId={activeCellDomId}
                  cellEditorDomId={cellEditorDomId}
                  pane="center"
                  ownsRowHeader={centerOwnsRowHeader}
                  leadingWidth={centerLeadingWidth}
                  rowModel={layoutRowModel}
                  virtualRows={virtualRows}
                  virtualRowIndexes={virtualRowIndexes}
                  renderEntries={centerRenderEntries}
                  rowHeight={rowHeight}
                  autoHeight={autoHeightActive}
                  verticalAlign={verticalAlign}
                  showCellOverflowTooltip={showCellOverflowTooltip}
                  showValidationMarks={showValidationMarks}
                  conditionalFormatStats={conditionalFormatStats}
                  conditionalFormatResolvers={conditionalFormatFeature}
                  unsavedMarks={unsavedMarks}
                  removedRowLayer={removedRowLayer}
                  changeNavRowKey={changeNavRowKey}
                  activeCellDecorationText={activeCellDecorationText}
                  treeColumnKey={treeStage ? treeColumnKey : undefined}
                  cellSpans={cellSpanLayout}
                  cellNotes={cellNoteIndex}
                  spanStickyTop={spanStickyTop}
                  isServerSide={isServerSide || loadingEmpty}
                  placeholderRows={loadingEmpty}
                  collapsedGroupKeys={uiState.collapsedGroupKeys}
                  onGroupToggle={handleGroupToggle}
                  GroupRow={GroupRow}
                  rowHeaderCellStyle={rowHeaderCellStyle}
                  ariaRowOffset={pinnedTopCount + headerRowDepth}
                  hoveredRowIndex={resolvedHoveredRowIndex}
                  isWholeGridSelected={isWholeGridSelected}
                  enableRowSelection={enableRowSelection}
                  rowSelectionState={rowSelectionState}
                  activeCell={uiState.activeCell}
                  editingCell={uiState.editingCell}
                  selectionSnapshot={selectionSnapshot}
                  selectionLookup={selectionLookup}
                  readOnly={readOnly}
                  canEditCell={canEditCell}
                  onRowHeaderPointerDown={handleRowHeaderPointerDown}
                  onRowHeaderPointerEnter={handleRowHeaderPointerEnter}
                  onRowHeaderPointerLeave={handleRowHeaderPointerLeaveStable}
                  onCellPointerDown={handleCellPointerDown}
                  onCellPointerEnter={handleCellPointerEnter}
                  onCellClick={handleCellClick}
                  onCellDoubleClick={handleCellDoubleClickGuarded}
                  renderCellContent={renderCellContent}
                  getRowClassName={getRowClassName}
                  labelRowLayer={labelRowLayerCenter}
                  newRowLayer={newRowLayer}
                  labelViewIndexes={numberSkipViewIndexes}
                  slots={slots}
                />

                {/* 追加(detail ③): 展開行の帯 + カード。カードは sticky でビューポート中央可視幅に留まります。 */}
                <GridDetailLayer
                  slots={slots}
                  entries={detailEntries}
                  onCardKeyDown={handleDetailCardKeyDown}
                  onCardFocusLost={detailRows.handleCardFocusLost}
                  mode="center"
                  paneWidth={centerContentWidth}
                  cardStickyLeft={detailCardStickyLeft}
                  cardWidth={detailCardWidth}
                  cardSlot={detailCardSlot}
                  renderCard={renderDetailCard}
                />
                {/* 追加(row-drag ③): 行ドロップ位置のガイド線(中央ペイン分)。 */}
                {rowDragAvailable &&
                  renderRowDropIndicator(
                    'center',
                    cx(
                      'ssg-row-drop-indicator',
                      // 左固定ペインが無いときは中央が最左 = キャップ付き。
                      centerOwnsRowHeader && 'ssg-row-drop-indicator--cap',
                    ),
                  )}
              </div>
              {/* 追加(合計行 3A): 下端に固定する合計行(本体ぶんの空きの直後 = ボックスの下端の sticky 行)。 */}
              {/* 追加(1.1.0 / 固定行): 下に固定する行(本体ぶんの空きの後。合計行はその後ろ)。 */}
              {renderFooterRows('center', centerOwnsRowHeader, centerLeadingWidth, centerRenderEntries)}

              {/* 追加(13-B3-2): 中央ペインのドロップインジケータ(縦線)。
                  controller が ref 経由で display/left を imperative に制御します
                  (ドラッグ中の再レンダーなし → GridHeaderRow の memo を維持)。 */}
              {columnReorder.renderDropIndicator('center', columnDropIndicatorStyle)}
            </div>
          </div>

          {/* ── 右固定ペイン ── */}
          {/* 変更(10-C): 右固定列があるときだけ描画します。行ヘッダーは持ちません。*/}
          <div
            ref={rightPaneScrollRef}
            style={pinnedPaneStyle('right', rightPaneTotalWidth, hasRightPane)}
          >
            {hasRightPane && (
              <div
                style={{
                  position: 'relative',
                  // 追加(scroll-space 仮想化 修正2): wrapper の正値 translateY による
                  //   scrollable-overflow 拡張(末尾下の余白)を遮断するクリップ(詳細は左ペイン参照)。
                  overflow: 'clip',
                  width: rightPaneTotalWidth,
                  minWidth: rightPaneTotalWidth,
                  // 変更(合計行 3A): 合計行(ボックスの下端の sticky 行)の高さを足します。
                  height: headerHeight + physicalBodyHeight + footerHeight,
                }}
              >
                {/* 追加(1.6.0 / 列見出しの多段化): 列のグループの段(列見出しの行の前の sticky の器)。 */}
                {renderColumnGroupHeader('right', rightLeadingWidth)}
                <GridHeaderRow
                  {...headerRowGroupProps}
                  pane="right"
                  ownsRowHeader={false}
                  leadingWidth={rightLeadingWidth}
                  headerHeight={columnHeaderHeight}
                  rowHeaderCellStyle={rowHeaderCellStyle}
                  slots={slots}
                  isCornerHovered={isCornerHovered}
                  isWholeGridSelected={isWholeGridSelected}
                  showSelectAllCheckbox={enableSelectAllRows}
                  selectAllState={selectAllRowsState}
                  filteredRowsLength={viewRowCount}
                  visibleColumnsLength={visibleColumns.length}
                  renderEntries={rightRenderEntries}
                  hoveredColumnIndex={hoveredColumnIndex}
                  selectionSnapshot={selectionSnapshot}
                  selectedColumnRuns={selectionLookup?.columnRuns}
                  columnFilterValues={headerColumnFilterValues}
                  sortState={uiState.sort}
                  onCornerPointerDown={handleCornerHeaderPointerDown}
                  onCornerPointerEnter={handleCornerPointerEnterStable}
                  onCornerPointerLeave={handleCornerPointerLeaveStable}
                  onColumnHeaderPointerDown={handleColumnHeaderPointerDown}
                  onColumnHeaderPointerEnter={handleColumnHeaderPointerEnter}
                  onColumnHeaderPointerLeave={handleColumnHeaderPointerLeaveStable}
                  onColumnResizePointerDown={handleColumnResizePointerDown}
                  enableColumnMenu={columnMenuEnabled}
                  enableColumnResize={enableColumnResize}
                  openedMenuColumnKey={openedMenuColumnKey}
                  onColumnMenuButtonPointerDown={openColumnMenuFromButtonClosingFilter}
                  onColumnMenuButtonClick={openColumnMenuFromButtonClick}
                  onColumnHeaderContextMenu={openColumnMenuFromContextMenu}
                  onColumnDragHandlePointerDown={headerDragHandler}
                />
                {/* 追加(1.17.0 / 見出しのフィルター欄): 列見出しの行の直後の欄の段(sticky)。 */}
                {renderHeaderFilterRow('right', false, rightLeadingWidth, rightRenderEntries)}
                {/* 追加(1.1.0 / 固定行): 上に固定する行(列見出しの直後の sticky の器)。 */}
                {renderPinnedRows('top', 'right', false, rightLeadingWidth, rightRenderEntries)}

                {/* 追加(10-D): 右固定ペイン内の overlay（ペインローカル座標）。*/}
                {/* 変更(10-G): 左ペインと同様、overlay + body をまとめる絶対配置レイヤーです。*/}
                {/*   transform 同期は廃止し、縦スクロールは共有コンテナが担います。         */}
                {/* 追加(label-row ③.5): ラベル行の縦スクロール固定レイヤー(ヘッダー直後の通常フロー / sticky)。 */}
                {StickyLabelLayer && (
                  <StickyLabelLayer
                    pane="right"
                    ownsRowHeader={false}
                    entry={stickyLabelEntry}
                    headerHeight={headerHeight}
                    rowHeaderCellStyle={rowHeaderCellStyle}
                    renderContent={null}
                    contentStickyLeft={0}
                    contentWidth={0}
                    rowClassName={stickyLabelSlot.className}
                    rowStyle={stickyLabelSlot.style}
                    slots={slots}
                  />
                )}
                <div
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    width: rightPaneTotalWidth,
                    height: headerHeight + physicalBodyHeight,
                    // 追加(scroll-space 仮想化): 行/overlay を物理ウィンドウへ引き込む変換。
                    transform: bodyLayerTransform,
                  }}
                >
                {/* 追加(1.13.0 / 範囲の飾り): 行と列のキーの範囲の枠と名札(選択の枠より下)。 */}
                {RangeDecorationFrames && (
                  <RangeDecorationFrames
                    frames={rangeDecorationFramesForPane('right')}
                    headerHeight={headerHeight}
                    baseOffset={overlayBaseOffset}
                    leadingWidth={rightLeadingWidth}
                  />
                )}
                {/* 追加(1.12.0 / 検索と置換): 「選んだ範囲だけ」の範囲の色(選択の枠より下)。 */}
                {FindScopeOverlay &&
                  findScopeRectsForPane('right').map((rect, segmentIndex) => (
                    <FindScopeOverlay
                      key={segmentIndex}
                      rect={rect}
                      headerHeight={headerHeight}
                      baseOffset={overlayBaseOffset}
                      leadingWidth={rightLeadingWidth}
                    />
                  ))}
                {/* 追加(1.19.0 / 複数の範囲): 足した範囲の細い枠(最後の範囲の枠より下)。 */}
                {extraSelectionRects?.right.map((rect, segmentIndex) => (
                  <SelectionOverlay
                    slot={slots.selectionOverlay}
                    key={`extra-${segmentIndex}`}
                    rect={rect}
                    extra
                    headerHeight={headerHeight}
                    baseOffset={overlayBaseOffset}
                    leadingWidth={rightLeadingWidth}
                  />
                ))}
                {(
                  selectionRectsForPane('right') ?? [selectionRectForPane('right')]
                ).map((rect, segmentIndex) => (
                  <SelectionOverlay
                    slot={slots.selectionOverlay}
                    key={segmentIndex}
                    rect={rect}
                    headerHeight={headerHeight}
                    baseOffset={overlayBaseOffset}
                    leadingWidth={rightLeadingWidth}
                  />
                ))}
                {/* 追加(motion-4 / M-3): コピー範囲の動く点線(選択の塗りと同じ座標系)。 */}
                {CopyRangeOverlay &&
                  copyRectsForPane('right').map((rect, segmentIndex) => (
                    <CopyRangeOverlay
                      slot={slots.copyRangeOverlay}
                      key={segmentIndex}
                      rect={rect}
                      headerHeight={headerHeight}
                      baseOffset={overlayBaseOffset}
                      leadingWidth={rightLeadingWidth}
                    />
                  ))}
                {/* 追加(motion-5 / M-6): クロスヘアのポインタ列の帯。 */}
                {ColumnHoverOverlay && (
                  <ColumnHoverOverlay
                    rect={columnHoverRectForPane('right')}
                    headerHeight={headerHeight}
                    baseOffset={overlayBaseOffset}
                    leadingWidth={rightLeadingWidth}
                  />
                )}

                <ActiveCellOverlay
                  slot={slots.activeCellOverlay}
                  rect={activeCellRectForPane('right')}
                  headerHeight={headerHeight}
                  baseOffset={overlayBaseOffset}
                  leadingWidth={rightLeadingWidth}
                />
                {/* 追加(フィルハンドル 1A): ハンドル / ドラッグ中の点線 / 埋めたあとのボタン。 */}
                {fill.renderLayer('right', rightLeadingWidth)}

                <CellEditorLayer
                  slots={slots}
                  rect={editorRectForPane('right')}
                  headerHeight={headerHeight}
                  baseOffset={overlayBaseOffset}
                  leadingWidth={rightLeadingWidth}
                  initialValue={editorInitialValue}
                  editor={editingEditor}
                  editorSession={editorSession}
                  themeClassName={portalClassName}
                  onCommit={commitEdit}
                  onCancel={cancelEdit}
                  onCommitToSelection={fillSelectionEnabled ? engine.excelShortcuts.commitToSelection : undefined}
                  onRegisterFlush={registerDraftFlush}
                  onRegisterLateCommit={editController.registerLateCommitReceiver}
                  SearchSelectEditor={features.selectSearch?.SearchSelectCellEditor}
                  DateTimeEditor={features.dateTimeEditors?.DateTimeCellEditor}
                  MultiSelectEditor={features.multiSelect?.MultiSelectCellEditor}
                  align={editingColumn?.align}
                  enterMove={editorEnterMove}
                  domId={cellEditorDomId}
                  alignTop={editorAlignTop}
                  leadingInset={editorLeadingInset}
                />

                <GridBodyLayer
                  activeCellDomId={activeCellDomId}
                  cellEditorDomId={cellEditorDomId}
                  pane="right"
                  ownsRowHeader={false}
                  leadingWidth={rightLeadingWidth}
                  rowModel={layoutRowModel}
                  virtualRows={virtualRows}
                  virtualRowIndexes={virtualRowIndexes}
                  renderEntries={rightRenderEntries}
                  rowHeight={rowHeight}
                  autoHeight={autoHeightActive}
                  verticalAlign={verticalAlign}
                  showCellOverflowTooltip={showCellOverflowTooltip}
                  showValidationMarks={showValidationMarks}
                  conditionalFormatStats={conditionalFormatStats}
                  conditionalFormatResolvers={conditionalFormatFeature}
                  unsavedMarks={unsavedMarks}
                  removedRowLayer={removedRowLayer}
                  changeNavRowKey={changeNavRowKey}
                  activeCellDecorationText={activeCellDecorationText}
                  treeColumnKey={treeStage ? treeColumnKey : undefined}
                  cellSpans={cellSpanLayout}
                  cellNotes={cellNoteIndex}
                  spanStickyTop={spanStickyTop}
                  isServerSide={isServerSide || loadingEmpty}
                  placeholderRows={loadingEmpty}
                  collapsedGroupKeys={uiState.collapsedGroupKeys}
                  onGroupToggle={handleGroupToggle}
                  GroupRow={GroupRow}
                  rowHeaderCellStyle={rowHeaderCellStyle}
                  ariaRowOffset={pinnedTopCount + headerRowDepth}
                  hoveredRowIndex={resolvedHoveredRowIndex}
                  isWholeGridSelected={isWholeGridSelected}
                  enableRowSelection={enableRowSelection}
                  rowSelectionState={rowSelectionState}
                  activeCell={uiState.activeCell}
                  editingCell={uiState.editingCell}
                  selectionSnapshot={selectionSnapshot}
                  selectionLookup={selectionLookup}
                  readOnly={readOnly}
                  canEditCell={canEditCell}
                  onRowHeaderPointerDown={handleRowHeaderPointerDown}
                  onRowHeaderPointerEnter={handleRowHeaderPointerEnter}
                  onRowHeaderPointerLeave={handleRowHeaderPointerLeaveStable}
                  onCellPointerDown={handleCellPointerDown}
                  onCellPointerEnter={handleCellPointerEnter}
                  onCellClick={handleCellClick}
                  onCellDoubleClick={handleCellDoubleClickGuarded}
                  renderCellContent={renderCellContent}
                  getRowClassName={getRowClassName}
                  labelRowLayer={labelRowLayerBand}
                  newRowLayer={newRowLayer}
                  labelViewIndexes={numberSkipViewIndexes}
                  slots={slots}
                />

                {/* 追加(detail ③): 展開行の帯(右固定ペイン幅ぶんの背景だけ)。 */}
                <GridDetailLayer
                  slots={slots}
                  entries={detailEntries}
                  mode="band"
                  paneWidth={rightPaneTotalWidth}
                  cardStickyLeft={0}
                  cardWidth={0}
                  renderCard={renderDetailCard}
                />
                {/* 追加(row-drag ③): 行ドロップ位置のガイド線(右固定ペイン分)。 */}
                {rowDragAvailable && renderRowDropIndicator('right', 'ssg-row-drop-indicator')}
                </div>
                {/* 追加(合計行 3A): 下端に固定する合計行(本体ぶんの空きの直後 = ボックスの下端の sticky 行)。 */}
                {/* 追加(1.1.0 / 固定行): 下に固定する行(本体ぶんの空きの後。合計行はその後ろ)。 */}
                {renderFooterRows('right', false, rightLeadingWidth, rightRenderEntries)}
              </div>
            )}

            {/* 追加(13-B3-3): 右固定ペインのドロップインジケータ(縦線)。
                左と同様、空ペイン(pinned-right 0 本)時にも線を出せるよう、常時レンダーされる
                wrapper(sticky;right:0 = absolute 子の containing block)直下へ移しました。
                非空時は leftPx の意味・位置とも従来と不変です。空時は wrapper 原点が
                ビューポート右端のため、controller が leftPx を負値(-inset)にして端の内側へ寄せます。 */}
            {columnReorder.renderDropIndicator('right', columnDropIndicatorStyle)}
          </div>

          </div>
          {/* ── /スクロールコンテンツ本体（inner flex row） ── */}

          {/* 追加(12-B): 0 行時の空状態表示です。rows 自体が 0 件か、
              フィルターで 0 件になったかでメッセージを切り替えます。 */}
          {/* 変更(1.15.0): 読み込み中で行が無い間は骨組みの行を描くので、空の文言は出しません。 */}
          {isBodyEmpty && !loadingEmpty && (
            <div
              className={cx('ssg-empty-state', slots.emptyState?.className)}
              style={slots.emptyState?.style}
            >
              {(isServerSide ? !filterConditionsActive : rows.length === 0 && !manualFilterActive)
                ? (noRowsText ?? localeTexts.noRows)
                : (diffEmptyText ?? noMatchingRowsText ?? localeTexts.noMatchingRows)}
            </div>
          )}
        </div>
        {/* ── /共有スクロールコンテナ ── */}
        {/* 追加(段階 2 C-N2): 表の直後の目印。Tab の順番に入れるのはカードが描かれているときだけです。 */}
        {/* 変更(1.0.2 / F-10): 展開行が無い表でも置きます(最終列の Tab で表の中のボタンを飛ばして外へ出るため)。 */}
        <span
          ref={tableExitRef}
          className="ssg-tab-exit"
          tabIndex={hasDetailCards ? 0 : -1}
          // 変更(1.3.0 / S6-02): Tab の順番に入れている間は aria-hidden を付けません(フォーカスできる要素を隠すと読み上げで
          //   迷う。axe の aria-hidden-focus)。中身は空で、フォーカスが来たらすぐ表の外へ移します。
          aria-hidden={hasDetailCards ? undefined : 'true'}
          onFocus={handleTableExitFocus}
        />

        {/* 追加(scrollHint): スクロール位置インジケーター(行番号バブル)です。autosize /
            filter overlay と同じくシェルへの絶対配置・pointer-events: none の装飾オーバーレイ。
            「スクロール中か」の活動状態はコンポーネント内部(自前 passive リスナー)が持ち、
            位置・行番号は親の scrollTop / 縦ジオメトリから毎レンダー導出します。 */}
        {activeScrollHint !== null && ScrollHint && (
          <ScrollHint
            slot={slots.scrollHint}
            options={activeScrollHint}
            scrollContainerRef={scrollContainerRef}
            scrollTop={scrollTop}
            viewportHeight={viewportHeight}
            headerHeight={headerHeight}
            physicalBodyHeight={physicalBodyHeight}
            verticalScaleFactor={verticalScaleFactor}
            rowMetrics={rowMetrics}
            rowModel={rowModel}
            labelViewIndexes={numberSkipViewIndexes}
            rowOffset={pageStart}
            totalDataRowCount={pageWindow === null ? undefined : leafRowCount}
          />
        )}

        {/* 追加(DS-4 ①-(2)): autosize 計測中の Pending overlay です。
            遅延表示(OVERLAY_DELAY_MS 経過後)・pointer-events: none で操作素通し。 */}
        {isAutosizing && (
          <div className="ssg-autosize-overlay">
            <span className="ssg-autosize-pill">{localeTexts.sizingColumns}</span>
          </div>
        )}

        {/* 追加(1.13.0 の実アプリでの点検 RD4-02): ▲ ▼ で回った先の読み上げ(見た目には出さない)。差分の表示の間だけ置きます
            (aria-live の要素は文字を入れる前から置いておく)。 */}
        {diffActive && diffViewParts ? (
          <span className="ssg-visually-hidden" aria-live="polite" aria-atomic="true">
            {changeNavAnnouncement}
          </span>
        ) : null}

        {/* 追加(F-async): グローバルフィルタ適用中のローディング overlay です。autosize overlay と
            同じ作法(シェルに absolute で重ねる・中央配置・pointer-events:none)で、バーのフロー外に
            z 方向で配置します。これによりトップバーのレイアウト/幅から独立します。
            globalFilterStatus は大規模データ(しきい値超)の時間分割中のみ 'filtering' です。 */}
        {globalFilterStatus === 'filtering' && (
          <div className="ssg-filter-overlay">
            <span
              className="ssg-filter-overlay-chip"
              role="status"
              aria-live="polite"
            >
              <span className="ssg-filter-spinner" aria-hidden="true" />
              <span className="ssg-filter-overlay-text">
                {formatLocaleText(localeTexts.applyingFilter, { percent: Math.round(globalFilterProgress * 100) })}
              </span>
            </span>
          </div>
        )}

        {/* 追加(F-2): セル内検索バー(右上に浮く。ヘッダー直下)。開いているときだけ描画。 */}
        {findSnapshot.open && FindBar && (
          <FindBar
            snapshot={findSnapshot}
            headerHeight={headerHeight}
            onQueryChange={engine.find.setQuery}
            onNext={engine.find.next}
            onPrev={engine.find.prev}
            onClose={closeFindAndRefocus}
            slot={slots.findBar}
            replace={
              findReplaceEnabled && findReplaceParts
                ? {
                    toggle: (
                      <findReplaceParts.FindReplaceToggle
                        expanded={findReplaceSnapshot.expanded}
                        onToggle={() => engine.findReplace.setExpanded(!findReplaceSnapshot.expanded)}
                      />
                    ),
                    section: findReplaceSnapshot.expanded ? (
                      <findReplaceParts.FindReplaceSection
                        snapshot={findReplaceSnapshot}
                        matchCount={findSnapshot.matches.length}
                        onReplacementChange={engine.findReplace.setReplacement}
                        onReplace={() => {
                          engine.findReplace.replaceCurrent();
                        }}
                        onReplaceAll={() => {
                          void engine.findReplace.replaceAll();
                        }}
                        onScopeChange={engine.findReplace.setScopeEnabled}
                        onClose={closeFindAndRefocus}
                      />
                    ) : null,
                    onShortcut: () => engine.findReplace.setExpanded(true),
                  }
                : undefined
            }
          />
        )}

        {/* 追加(batch 9): SSRM エラーバー(getRows 失敗の再試行 UI)/ 保存失敗バー(SSRM 書き戻し)です。
            変更(差し込み式 段階 5): 中身は機能セットの serverSide から(無い構成の代役は何も描かない)。 */}
        {isServerSide && serverSide.renderErrorBars(slots.errorBar, localeTexts)}
        {/* 追加(1.5.0 / serverSideRefetch="keep"): 前の行を見せたまま取り直している間、本体の見えている所を薄くする面と、
            列見出しの下に流れる線(大きさはスクロールバーを除いた見える範囲。測る前は CSS の left / right / bottom)。 */}
        {(refetchingRows || loadingWithRows) && (
          <>
            <div
              className="ssg-refetch-veil"
              aria-hidden="true"
              style={{
                top: headerHeight,
                width: viewportWidth > 0 ? viewportWidth : undefined,
                height: viewportHeight > headerHeight ? viewportHeight - headerHeight : undefined,
              }}
            />
            <div
              className="ssg-refetch-bar"
              aria-hidden="true"
              style={{ top: headerHeight, width: viewportWidth > 0 ? viewportWidth : undefined }}
            />
          </>
        )}
        {/* 追加(G-2): IME オンのままの直接入力の入力受け(imeDirectInput 有効時のみ)。非制御で、値 / 位置 / 変換中の
            表示はコントローラが直接扱います。Tab の順番には入れません(タブストップはシェルのまま)。 */}
        {imeDirectInputEnabled ? (
          <input
            ref={attachImeInput}
            {...{ [IME_INPUT_ATTRIBUTE]: '' }}
            className="ssg-ime-input"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            aria-label={localeTexts.cellInput}
          />
        ) : null}
      </div>

      {resolvedBottomBar}
      {renderedFilterPopover}
      {/* 追加(13-A): 列メニュー popover(列固定の切替 UI)です。*/}
      {renderedColumnMenuPopover}
      {/* 変更(UP-1): 統合ツールパネル(フィルター管理 / 列の表示 / 並び替えのタブ切替)です。*/}
      {renderedToolPanel}
      {/* 追加(バッチ②): セル/行の汎用コンテキストメニュー(完全カスタム)です。*/}
      {renderedCellContextMenuPopover}
      {/* 追加(1.18.0 / 画面で書けるメモ): メモの画面(ポータル)。 */}
      {renderedNoteEditor}
      {/* 追加(フィルハンドル 1A): 埋めたあとのメニュー / ドラッグ中の値のツールチップ(ポータル)。 */}
      {fill.renderPortals()}
    </div>
  );
  return (
    <PortalTokenSourceContext.Provider value={gridRootRef}>
      <PopupContainerContext.Provider value={getPopupContainer}>
        <GridLocaleTextContext.Provider value={localeTexts}>{shellElement}</GridLocaleTextContext.Provider>
      </PopupContainerContext.Provider>
    </PortalTokenSourceContext.Provider>
  );
}