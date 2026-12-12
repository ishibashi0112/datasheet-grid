// 追加(差し込み式 段階 2): React 版の機能セットの型です。エンジン(core)の機能セット(GridCoreFeatures)を広げ、
//   シェルが描画に使う部品(コンポーネント / 純関数 / hook)を足します。各機能の値は features/<機能名>.ts にあり、
//   全部入りの表は features/full.ts です。
//   - ReactGridFeatures は利用側が渡す形(どの機能も省略できる)、GridShellFeatures はシェルが受け取る形です。
//     hook の部品はシェルが機能を移す前と同じ位置で必ず呼ぶため、無い機能には代役を入れて渡します(features/resolve.ts)。
//     機能セットはモジュールの読み込み時に決まって描画中は変わらないため、本物と代役が入れ替わることはありません。
import type { RichCopyParts } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/clipboardHtml';
import type { CSSProperties, MouseEvent as ReactMouseEvent, ReactNode, RefObject } from 'react';
import type { GridCoreFeatures } from '@ishibashi0112/spreadsheet-grid-core/internal/engine/features';
// 追加(1.18.0): 右クリックの標準の項目と画面で書けるメモの部品の型。
import type {
  createStandardContextMenu,
  resolveStandardContextMenuAvailability,
} from '@ishibashi0112/spreadsheet-grid-core/internal/engine/standardContextMenu';
import type { isMacPlatform } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/contextMenuItems';
import type { createCellNotesController } from '@ishibashi0112/spreadsheet-grid-core/internal/engine/cellNotesController';
import type { CellNoteEditorHostProps } from '../view/CellNoteEditorHost';
import type { resolveContextMenuItemsToOpen } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/contextMenuItems';
import type { splitTextByFindRanges } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/find';
import type { resolveScrollHintOptions } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/scrollHint';
import type {
  resolveChipSpec,
  resolveColorScaleBackground,
  resolveDataBar,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/conditionalFormat';
import type {
  formatTotalRowCellText,
  resolveTotalRowCaption,
  resolveTotalRowLabelColumnKey,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/totalRow';
import type { FillHandleControllerArgs } from '@ishibashi0112/spreadsheet-grid-core/internal/controllers/fillHandleController';
import type {
  ColumnGroupDragSupport,
  ColumnHeaderDragController,
} from '@ishibashi0112/spreadsheet-grid-core/internal/controllers/columnHeaderDragController';
import type {
  buildColumnGroupTree,
  columnHeaderSpanRows,
  createColumnChooserDropClamp,
  resolveCollapsedColumnKeys,
  followColumnKeysAfterColumnGroupChange,
  placeUnpinnedColumnInGroup,
  resolveColumnMenuGroupToggles,
  resolveColumnGroupDistinctTitles,
  warnUnknownColumnGroupKeys,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/columnGroups';
import type { ColumnAutosizeRunnerArgs } from '@ishibashi0112/spreadsheet-grid-core/internal/controllers/columnAutosizeRunner';
import type { DateRolloverStore } from '@ishibashi0112/spreadsheet-grid-core/internal/controllers/dateRolloverStore';
import type { RowOrder } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/filtering';
import type {
  buildRevertMenuItems,
  describeUnsavedCell,
  formatUnsavedSummary,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/changeTracking';
import type { ResolvedGridLocaleText } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeText';
import type { createRangeDecorationResolver } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/rangeDecorations';
import type {
  describeChangeNavTarget,
  describeDiffCell,
  formatDiffOriginalText,
  formatDiffSummaryParts,
  nextChangeNavAnnouncement,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/diffView';
import type { resolveNewRowPlaceholder } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/newRow';
import type {
  resolveAutoPageSize,
  resolvePaginationOptions,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/pagination';
import type {
  createCellSpanLayoutResolver,
  resolveCellSpanPlacement,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/cellSpanLayout';
import type { GridUiAction } from '@ishibashi0112/spreadsheet-grid-core/internal/model/gridActions';
import type { ColumnPane, GridPaneLayout } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/geometry';
import type { DetailRowExtra, RowMetrics } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/verticalGeometry';
import type {
  CellCoord,
  ColumnFilterValue,
  ColumnFilterUiType,
  GridColumn,
  GridContextMenuItem,
  GridContextMenuParams,
  GridContextMenuTarget,
  GridContextMenuItemName,
  GridResolvedSlots,
  GridSelection,
  GridSelectionAggregates,
  GridLocaleText,
  GridUiState,
  GlobalFilterStatus,
  GridGlobalFilterMatch,
  GridRowKey,
  RowModel,
  SpreadsheetGridProps,
} from '../model/gridTypes';
import type { GridFindBar } from '../view/GridFindBar';
import type { GridPager } from '../view/GridPager';
import type { GridFindReplaceSection, GridFindReplaceToggle, GridFindScopeOverlay } from '../view/GridFindReplace';
import type { GridScrollHint } from '../view/GridScrollHint';
import type { GridTotalRow } from '../view/GridTotalRow';
import type { GridPinnedRows } from '../view/GridPinnedRows';
import type { GridColumnGroupHeader } from '../view/GridColumnGroupHeader';
import type { GridHeaderFilterRow } from '../view/GridHeaderFilterRow';
import type {
  createHeaderFilterController,
  resolveHeaderFilterColumns,
  warnHeaderFiltersWithoutColumnFilter,
} from '@ishibashi0112/spreadsheet-grid-core/internal/controllers/headerFilterController';
import type { SearchSelectCellEditor } from '../editors/SearchSelectCellEditor';
import type { DateTimeCellEditor } from '../editors/DateTimeCellEditor';
import type { MultiSelectCellEditor } from '../editors/MultiSelectCellEditor';
import type { GridMultiSelectChips } from '../view/GridMultiSelectChips';
import type { GridRangeDecorationFrames } from '../view/GridRangeDecorations';
import type { GridDiffBarChip } from '../view/GridDiffBar';
import type {
  resolveMultiSelectChipLabels,
  splitRangesByChips,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/multiSelect';
import type { GridTreeAggregateValue, GridTreeCellPrefix } from '../view/GridTreeCell';
import type { GridBodyLabelRow } from '../view/GridBodyLabelRow';
import type { GridBodyGroupRow } from '../view/GridBodyGroupRow';
import type { GridStickyLabelLayer } from '../view/GridStickyLabelLayer';
import type { GridChip } from '../view/GridChip';
import type { CopyRangeOverlay } from '../CopyRangeOverlay';
import type { ColumnHoverOverlay } from '../ColumnHoverOverlay';
import type { GridSelectionAggregates as GridSelectionAggregatesView } from '../view/GridSelectionAggregates';
import type { UseSelectionAggregatesArgs } from '../hooks/useSelectionAggregates';
import type { UseColumnHeaderDragControllerArgs } from '../hooks/useColumnHeaderDragController';
import type { UseRowDragControllerArgs } from '../hooks/useRowDragController';
import type { UseColumnMenuControllerArgs, UseColumnMenuControllerResult } from '../hooks/useColumnMenuController';
import type { ColumnMenuPopover } from '../view/ColumnMenuPopover';
import type { GridFilterChipBar } from '../view/GridFilterChipBar';
import type { FilterManagementAddableColumn, FilterManagementEntry } from '../view/FilterManagementPanel';
import type { UseToolPanelControllerArgs, UseToolPanelControllerResult } from '../hooks/useToolPanelController';
import type { FilterPopoverViews, ToolPanelViews, UseLazyModuleOptions } from '../view/lazyPopups';
import type { useFilterPopoverController } from '../hooks/useFilterPopoverController';
import type { UseServerSideRowModelParams, UseServerSideRowModelResult } from '../hooks/useServerSideRowModel';

// フィルハンドル(fillHandle)の hook が受け取るシェルの値です(シェルにあったときの自由変数そのまま)。
export type FillHandleFeatureArgs<T> = {
  fillHandle: SpreadsheetGridProps<T>['fillHandle'];
  readOnly: boolean;
  isServerSide: boolean;
  rows: FillHandleControllerArgs<T>['rows'];
  rowModel: RowModel<T>;
  orderedColumns: GridColumn<T>[];
  uiState: GridUiState;
  serverSideQueryKey: string;
  serverSideRefreshToken: number | undefined;
  canEditCell: FillHandleControllerArgs<T>['canEditCell'];
  dispatch: FillHandleControllerArgs<T>['dispatch'];
  getCellCoordFromClientPoint: FillHandleControllerArgs<T>['hitTest'];
  scrollContainerRef: FillHandleControllerArgs<T>['scrollContainerRef'];
  gridRootRef: FillHandleControllerArgs<T>['gridRootRef'];
  footerHeight: number;
  stickyTopHeight: number;
  handleRowsChange: FillHandleControllerArgs<T>['applyRowsChange'];
  amendRowsChange: FillHandleControllerArgs<T>['amendRowsChange'];
  applyServerSideCellEdits: FillHandleControllerArgs<T>['applyServerSideCellEdits'];
  viewRowCount: number;
  paneLayout: GridPaneLayout<T>;
  rowMetrics: RowMetrics;
  windowFirstRow: number;
  windowLastRow: number;
  detailActive: boolean;
  detailExtras: readonly DetailRowExtra[];
  viewportHeight: number;
  scrollTop: number;
  // 追加(1.0 前の最終チェック FC-23): 縦の縮尺(約 41 万行以上で 1 未満)。物理 scrollTop を論理へ直すのに使います。
  verticalScaleFactor: number;
  headerHeight: number;
  overlayBaseOffset: number;
  // ポータル(メニュー / ツールチップ)へ渡すテーマ / モーションのクラス。
  portalClassName: string | undefined;
};

export type FillHandleFeatureResult = {
  // ドラッグ中か(ルートの .ssg-root--filling)。
  filling: boolean;
  // 各ペインの overlay 層に置く、ハンドル / 点線 / 埋めたあとのボタン。
  renderLayer: (pane: ColumnPane, leadingWidth: number) => ReactNode;
  // ルートの末尾に置く、埋めたあとのメニュー / ドラッグ中の値のツールチップ(ポータル)。
  renderPortals: () => ReactNode;
};

// フィルター(filtering)の行の絞り込みの hook が受け取るシェルの値と返す値です。
export type FilterOrderFeatureArgs<T> = {
  rows: T[];
  // 恒等 order(ラベル行があればラベル行を除いたもの)。
  baseOrder: RowOrder;
  // グローバルフィルターの対象列(表示列)/ 相対日付プリセットの範囲の解決に使う列(非表示列を含む)。
  visibleColumns: GridColumn<T>[];
  effectiveColumns: GridColumn<T>[];
  globalFilterText: string;
  // 追加(1.1.0 / AP-08): グローバルフィルターが照らし合わせる文字(globalFilterMatch。省略は 'value')。
  globalFilterMatch?: GridGlobalFilterMatch | undefined;
  // 追加(dogfood DF-18): 検索の文字を遅らせずに評価するとき true(applyState で入れたフィルター)。
  globalFilterUrgent?: boolean | undefined;
  globalFilterEnabled: boolean;
  columnFilterEnabled: boolean;
  columnFilters: Record<string, ColumnFilterValue>;
  deferredColumnFilters: Record<string, ColumnFilterValue>;
  manualFiltering: boolean;
  isServerSide: boolean;
  // エンジンの日付の変わり目の見張り(engine.dateRollover)。
  dateRollover: DateRolloverStore;
};
export type FilterOrderFeatureResult = {
  // グローバルフィルター済み order(列フィルターとソートは行パイプラインが掛ける)。
  globalFilteredOrder: RowOrder;
  globalFilterStatus: GlobalFilterStatus;
  globalFilterProgress: number;
  // 相対日付プリセットの範囲のキー(行パイプライン / serverSide の queryKey の入力。無ければ '')。
  relativeDateKey: string;
  // 追加(dogfood DF-20): フィルターが行に効くか(フィルターの機能が無い構成の代役は false。省略は true)。false のときは
  //   下部 / 上部バーの「Filter: …」に状態のフィルターを数えません(効いていないのに「Filter: 1列」と出ていた)。
  available?: boolean | undefined;
};

// 列フィルターのポップオーバー(filtering)の controller の接続が受け取るシェルの値と返す値です(返す値は controller の
//   hook の戻り値そのまま)。
export type FilterPopoverFeatureArgs<T> = {
  visibleColumns: GridColumn<T>[];
  columnFilters: Record<string, ColumnFilterValue>;
  columnFilterEnabled: boolean;
  gridRootRef: RefObject<HTMLDivElement | null>;
  isServerSide: boolean;
  rows: T[];
  // 追加(別視点のレビュー): ラベル行の判定('auto' 列の種別の推定でラベル行の値を数えないため。ラベル行が無ければ未指定)。
  isLabelRow?: ((row: T, sourceIndex: number) => boolean) | undefined;
  // 追加(段階 2 DU-11): 行グルーピング中のグループ元の列(表示から外れているが絞り込める。グルーピングしていなければ空)。
  groupColumns?: GridColumn<T>[] | undefined;
  // 追加(1.17.0 / 2 つの条件): グリッドの filterConditions(列の filterConditions が先)。
  filterConditions?: 1 | 2 | undefined;
};
// 変更(1.17.0): 'auto' の列の種類を決める所(フィルター画面と見出しのフィルター欄で共有)と、列に置ける条件の数を足します。
export type FilterPopoverFeatureResult<T> = ReturnType<typeof useFilterPopoverController<T>> & {
  resolveColumnFilterType: (column: GridColumn<T>) => ColumnFilterUiType;
};
// ポップオーバーの中身(候補の収集・派生値・コマンド群・描画)の hook が受け取るシェルの値です。
export type FilterPopoverContentFeatureArgs<T> = {
  filterPopover: FilterPopoverFeatureResult<T>;
  // ポップオーバーの部品(読み込み前は null = 描画しない)。
  views: FilterPopoverViews | null;
  rows: T[];
  columnFilters: Record<string, ColumnFilterValue>;
  globalFilterText: string;
  getFilterOptions: SpreadsheetGridProps<T>['getFilterOptions'];
  isServerSide: boolean;
  dispatch: (action: GridUiAction) => void;
  renderFilterDateInput: SpreadsheetGridProps<T>['renderFilterDateInput'];
  popoverSlot: GridResolvedSlots['popover'];
  portalClassName: string | undefined;
  // 追加(英語対応): グリッドの文言(現在値・要約)。
  localeTexts: ResolvedGridLocaleText;
  // 追加(1.6.0 の実アプリの点検 G2-03): 同じ名前の列を見分ける名前(見出しに使う。列のグループの機能が作る)。
  columnTitles?: ReadonlyMap<string, string> | null | undefined;
};

// 適用中フィルターの一覧 / 候補列 / ジャンプ(filtering)の hook が受け取るシェルの値と返す値です。
export type FilterManagementFeatureArgs<T> = {
  columns: GridColumn<T>[];
  orderedColumns: GridColumn<T>[];
  visibleColumns: GridColumn<T>[];
  columnFilters: Record<string, ColumnFilterValue>;
  scrollContainerRef: RefObject<HTMLDivElement | null>;
  gridRootRef: RefObject<HTMLDivElement | null>;
  paneLayout: GridPaneLayout<T>;
  leftPaneTotalWidth: number;
  centerLeadingWidth: number;
  rightPaneTotalWidth: number;
  openColumnFilterPopover: (column: GridColumn<T>) => void;
  // 追加(段階 2 DU-11): 行グルーピング中のグループ元の列(「フィルターを追加」の候補と、自動グループ列の見出しの下で開く)。
  groupColumns?: GridColumn<T>[] | undefined;
  // 追加(英語対応): グリッドの文言(要約・グループ化中の列の名前)。
  localeTexts: ResolvedGridLocaleText;
  // 追加(1.6.0 の実アプリの点検 G2-03): 同じ名前の列を見分ける名前(一覧・チップ・候補の名前に使う)。
  columnTitles?: ReadonlyMap<string, string> | null | undefined;
};
export type FilterManagementFeatureResult = {
  filterManagerEntries: FilterManagementEntry[];
  filterManagerAddableColumns: FilterManagementAddableColumn[];
  // 対象列まで横スクロールしてからフィルターのポップオーバーを開く(パネルの ✎ / フィルターを追加 / チップ)。
  jumpToColumnFilter: (columnKey: string) => void;
};

// サーバーサイド行モデル(serverSide)の hook が受け取る値(行モデルの controller の引数そのまま)と返す値です。
export type ServerSideFeatureArgs<T> = UseServerSideRowModelParams<T>;
export type ServerSideFeatureResult<T> = UseServerSideRowModelResult<T> & {
  // 内蔵エラーバー(取得失敗の再試行 / 保存失敗)。出すものが無ければ何も描かない。
  // 変更(英語対応): 文言を受けます(機能の hook はシェルの文言の context の外で呼ばれるため)。
  renderErrorBars: (errorBarSlot: GridResolvedSlots['errorBar'], localeTexts: ResolvedGridLocaleText) => ReactNode;
};

// 列ヘッダーのドラッグによる並べ替え(columnReorder)の hook が受け取る値(コントローラの引数そのまま)と返す値です。
export type ColumnReorderFeatureArgs<T> = UseColumnHeaderDragControllerArgs<T>;
export type ColumnReorderFeatureResult<T> = {
  // 見出しの grip の pointerdown(無い構成では undefined = grip を出さない)。
  onColumnDragHandlePointerDown: ColumnHeaderDragController<T>['onColumnDragHandlePointerDown'] | undefined;
  // 各ペインのドロップの縦線(無い構成では描かない)。
  renderDropIndicator: (pane: ColumnPane, style: CSSProperties) => ReactNode;
  // 追加(1.6.0 / 列見出しの多段化): 列のグループの見出しの掴み手の pointerdown(無い構成では undefined = 掴み手を出さない)。
  onColumnGroupDragHandlePointerDown: ColumnHeaderDragController<T>['onColumnGroupDragHandlePointerDown'] | undefined;
};

// 行ドラッグによる並べ替え(rowDrag)の hook が受け取る値(コントローラの引数 + ラベル / ハンドルの描画に使う値)と
//   返す値です。
export type RowDragFeatureArgs<T> = Omit<
  UseRowDragControllerArgs,
  'getRowDragLabel' | 'getDragRow' | 'locateDragRow'
> & {
  rowModel: RowModel<T>;
  visibleColumns: GridColumn<T>[];
  isRowDraggable: SpreadsheetGridProps<T>['isRowDraggable'];
  // 追加(1.2.0 / E-07): 落とせるかを決める利用側の関数と、その引数を作る元(並べ替えは表示順が rows の順のときだけ動く
  //   ので、controller の index はそのまま rows の index)。
  canDropRow: SpreadsheetGridProps<T>['canDropRow'];
  rows: readonly T[];
  resolveRowKey: (row: T, index: number) => GridRowKey;
  // 追加(1.0 前の最終チェック FC-12): rowKeyGetter が渡されているか(掴んだ行をキーで探し直してよいか)。
  hasRowKeys: boolean;
  // 追加(英語対応): グリッドの文言(ハンドルのツールチップ・ゴーストのラベル)。
  localeTexts: ResolvedGridLocaleText;
  // 追加(1.13.0 のレビュー DB-1): 差分の表示で削除の行を出しているために止めているか(ハンドルの文言を変える)。
  blockedByRemovedRows?: boolean | undefined;
  // 追加(1.15.0 / ページ送り): ページの先頭の行の通し番号(controller の index はページの中の番号)。
  rowOffset?: number | undefined;
};
export type RowDragFeatureResult<T> = {
  // 行ドラッグハンドル列(合成列)のセルの中身。
  renderHandleCell: (row: T, rowIndex: number) => ReactNode;
  // 各ペインの行ドロップ位置のガイド線。
  renderDropIndicator: (pane: ColumnPane, className: string) => ReactNode;
};

// 列幅の自動調整(columnAutosize)の hook が受け取る値(ランナーの引数そのまま)と返す値です。
export type ColumnAutosizeFeatureArgs<T> = ColumnAutosizeRunnerArgs<T>;
export type ColumnAutosizeFeatureResult<T> = {
  // 機能があるか(無い構成では列メニューの項目を出さない / 境界のダブルクリックは通常のリサイズ)。
  available: boolean;
  // 計測中か(Pending の overlay とカーソル)。
  isAutosizing: boolean;
  runAutosize: (columns: GridColumn<T>[]) => Promise<void>;
};

// 列メニュー(columnMenu)の hook が受け取る値(controller の引数そのまま)と返す値です。available は機能セットに
//   あるかどうか(代役は false。シェルは enableColumnMenu && available で ⋮ ボタンとヘッダーの右クリックを出す)。
export type ColumnMenuFeatureArgs<T> = UseColumnMenuControllerArgs<T>;
export type ColumnMenuFeatureResult<T> = UseColumnMenuControllerResult<T> & { available: boolean };
// ツールパネル(toolPanel)の hook が受け取る値と返す値です。available は機能セットにあるかどうか(代役は false。
//   シェルはツールパネルを開く入口 = 列メニューの 3 項目 / 既定の上部バーの Filters チップを出さない)。
export type ToolPanelFeatureArgs = UseToolPanelControllerArgs;
export type ToolPanelFeatureResult = UseToolPanelControllerResult & { available: boolean };
// セル / 行のコンテキストメニュー(contextMenu)の hook が受け取る値と返す値、右クリックの対象の解決に渡す値です。
export type CellContextMenuFeatureArgs = {
  gridRootRef: RefObject<HTMLDivElement | null>;
  // 追加(1.2.0 / RV3-H2): メニューの読み上げの名前(contextMenuCell / contextMenuRow)。
  localeTexts: ResolvedGridLocaleText;
};
export type CellContextMenuFeatureResult<T> = {
  isContextMenuOpen: boolean;
  // 追加(1.18.0 の点検 MN4-04): 開いているメニューの params(閉じていれば null)と閉じる口(読み込みが始まったら標準の
  //   書き換える項目のメニューを閉じる)。
  contextMenuParams: GridContextMenuParams<T> | null;
  closeContextMenu: () => void;
  // 変更(1.1.0 / AP-33): options.focus = 開いた後のフォーカス('panel' = 右クリック / 'firstItem' = キーボード)。
  openContextMenu: (
    params: GridContextMenuParams<T>,
    items: GridContextMenuItem[],
    options?: { focus?: 'panel' | 'firstItem' },
  ) => void;
  // ルートの末尾に置く popover(閉じているときは何も描かない)。
  renderContextMenuPopover: (slots: GridResolvedSlots, themeClassName: string | undefined) => ReactNode;
};
export type BodyContextMenuInput<T> = {
  event: ReactMouseEvent<HTMLDivElement>;
  rowModel: RowModel<T>;
  orderedColumns: GridColumn<T>[];
  selection: GridSelection;
  activeCell: CellCoord | null;
  // 追加(1.19.0 / 複数の範囲): 足した範囲(最後の範囲 selection より前。範囲を足せない表では省略)。
  extraSelections?: readonly NonNullable<GridSelection>[] | undefined;
  // 追加(1.8.0 / 変更の追跡): 「変更を取り消す」の項目(params.revertItems。trackChanges が効いていなければ省略 = 空)。
  resolveRevertItems?:
    | ((target: GridContextMenuTarget<T>, isTargetSelected: boolean) => GridContextMenuItem[])
    | undefined;
  // 追加(1.18.0 / 右クリックの標準の項目): この表とこの対象の標準の項目の名前(params.defaultItems。機能が無ければ省略 = 空)。
  resolveDefaultItems?: ((targetType: 'cell' | 'rowHeader') => GridContextMenuItemName[]) | undefined;
};
// 追加(1.1.0 / AP-33): キーボード(Shift+F10 / メニューキー)でアクティブセルのメニューを開くときの対象(セルの座標とメニューを出す位置)。
export type CellContextMenuInput<T> = Omit<BodyContextMenuInput<T>, 'event'> & {
  cell: CellCoord;
  clientX: number;
  clientY: number;
};

// 条件付き書式のうち本体の行(GridBodyLayer)が使う部品(データバーの幾何 / カラースケールの背景色)。
export type ConditionalFormatCellResolvers = {
  resolveDataBar: typeof resolveDataBar;
  resolveColorScaleBackground: typeof resolveColorScaleBackground;
};

// 追加(英語対応): 機能だけが使う文言の既定(core の logic/localeText<機能>.ts の表)。シェルが本体の既定に重ねて部品へ
//   渡します(機能を入れない構成の初期 JS に入れないため。hooks/useGridLocaleText の mergeFeatureLocaleDefaults)。
type FeatureLocaleDefaults = { localeText?: Readonly<Partial<GridLocaleText>> | undefined };

export type ReactGridFeatures = {
  // セル内検索(F-2): 走査のコントローラ(core)+ 検索バー + セル文字列のヒット分割。
  find?: NonNullable<GridCoreFeatures['find']> & FeatureLocaleDefaults & {
    FindBar: typeof GridFindBar;
    splitTextByFindRanges: typeof splitTextByFindRanges;
  } | undefined;
  // 検索と置換(1.12.0 / find={{ replace: true }}): 置換の段の状態と書き込み(core)+ 検索バーの ▸・置換の段・「選んだ範囲だけ」の
  //   範囲の色。find の機能も要る。
  findReplace?: NonNullable<GridCoreFeatures['findReplace']> & FeatureLocaleDefaults & {
    FindReplaceToggle: typeof GridFindReplaceToggle;
    FindReplaceSection: typeof GridFindReplaceSection;
    FindScopeOverlay: typeof GridFindScopeOverlay;
  } | undefined;
  // 書式つきのコピー(1.12.0 / copyFormat="rich"): text/html の表を組む・色を読む・両方の形で書く(core logic/clipboardHtml)。
  richCopy?: RichCopyParts | undefined;
  // フィルハンドル(フィルハンドル 1A): コントローラの接続から描画までを 1 つの hook で。
  fillHandle?: FeatureLocaleDefaults & {
    useFillHandle: <T>(args: FillHandleFeatureArgs<T>) => FillHandleFeatureResult;
  } | undefined;
  // 列ヘッダーのドラッグによる列の並べ替え(13-B3 / M-12): grip / ドロップの縦線 / live 方式。
  columnReorder?: {
    useColumnReorder: <T>(args: ColumnReorderFeatureArgs<T>) => ColumnReorderFeatureResult<T>;
  } | undefined;
  // IME オンのままの直接入力(G-2): core の部品そのまま(入力受けのコントローラ + 判定 / 初期値の関数)。
  imeDirectInput?: NonNullable<GridCoreFeatures['imeDirectInput']> | undefined;
  // エクスポート(命令的 API の exportCsv / downloadCsv / getExportData)。描画の部品は無い。
  export?: NonNullable<GridCoreFeatures['export']> | undefined;
  // フィルター(グローバル / 列): 列フィルターの段と日付の変わり目の見張り(core)+ グローバルフィルターの適用と
  //   相対日付プリセットの基準日の hook / 列フィルターのポップオーバー(controller の接続・部品の遅延読み込み・中身)/
  //   適用中フィルターの一覧とジャンプ / チップバーの部品。
  filtering?: NonNullable<GridCoreFeatures['filtering']> & FeatureLocaleDefaults & {
    useFilterOrder: <T>(args: FilterOrderFeatureArgs<T>) => FilterOrderFeatureResult;
    useFilterPopover: <T>(args: FilterPopoverFeatureArgs<T>) => FilterPopoverFeatureResult<T>;
    useFilterPopoverViews: (options: UseLazyModuleOptions) => FilterPopoverViews | null;
    useFilterPopoverContent: <T>(args: FilterPopoverContentFeatureArgs<T>) => ReactNode;
    useFilterManagement: <T>(args: FilterManagementFeatureArgs<T>) => FilterManagementFeatureResult;
    FilterChipBar: typeof GridFilterChipBar;
  } | undefined;
  // サーバーサイド行モデル(SSRM): 保存状態の表示(core)+ 行モデルの接続と内蔵エラーバーの hook。
  serverSide?: NonNullable<GridCoreFeatures['serverSide']> & FeatureLocaleDefaults & {
    useServerSide: <T>(args: ServerSideFeatureArgs<T>) => ServerSideFeatureResult<T>;
  } | undefined;
  // 行の高さの実測(autoHeight): 実測のコントローラ + 行高ストア(core)。描画の部品は無い。
  autoHeight?: NonNullable<GridCoreFeatures['autoHeight']> | undefined;
  // ラベル行(labelRow): 配置 / 表示順 / 行モデル / serverSide のラッパ / 縦スクロール固定の解決(core)+ 帯の行と
  //   縦スクロール固定の層の部品。
  labelRow?: NonNullable<GridCoreFeatures['labelRow']> & {
    BodyLabelRow: typeof GridBodyLabelRow;
    StickyLabelLayer: typeof GridStickyLabelLayer;
  } | undefined;
  // 行グルーピング(rowGroup / aggFunc): グループツリーの構築と開閉の適用(core)+ グループ行の部品。
  grouping?: NonNullable<GridCoreFeatures['grouping']> & FeatureLocaleDefaults & {
    BodyGroupRow: typeof GridBodyGroupRow;
  } | undefined;
  // 列幅の自動調整(DS-4 / 13-B1): 計測の時間分割ランナー。
  columnAutosize?: {
    useColumnAutosize: <T>(args: ColumnAutosizeFeatureArgs<T>) => ColumnAutosizeFeatureResult<T>;
  } | undefined;
  // 合計行(合計行 3A): 集計のリゾルバ(core)+ 描画部品 + 表示の純関数。
  totalRow?: NonNullable<GridCoreFeatures['totalRow']> & {
    TotalRow: typeof GridTotalRow;
    formatTotalRowCellText: typeof formatTotalRowCellText;
    resolveTotalRowCaption: typeof resolveTotalRowCaption;
    resolveTotalRowLabelColumnKey: typeof resolveTotalRowLabelColumnKey;
  } | undefined;
  // 固定行(1.1.0 / pinnedTopRows / pinnedBottomRows): 表示だけの行を各ペインに描く部品。
  pinnedRows?: FeatureLocaleDefaults & {
    PinnedRows: typeof GridPinnedRows;
  } | undefined;
  // 列のグループ(1.6.0 / columnGroups): 定義の木・開閉で隠す列・段の区切り・列を置ける所の判定(core)+ 段の見出しの部品。
  columnGroups?: FeatureLocaleDefaults & Omit<ColumnGroupDragSupport, 'tree'> & {
    buildColumnGroupTree: typeof buildColumnGroupTree;
    warnUnknownColumnGroupKeys: typeof warnUnknownColumnGroupKeys;
    resolveCollapsedColumnKeys: typeof resolveCollapsedColumnKeys;
    followColumnKeysAfterColumnGroupChange: typeof followColumnKeysAfterColumnGroupChange;
    placeUnpinnedColumnInGroup: typeof placeUnpinnedColumnInGroup;
    resolveColumnMenuGroupToggles: typeof resolveColumnMenuGroupToggles;
    resolveColumnGroupDistinctTitles: typeof resolveColumnGroupDistinctTitles;
    columnHeaderSpanRows: typeof columnHeaderSpanRows;
    createColumnChooserDropClamp: typeof createColumnChooserDropClamp;
    ColumnGroupHeader: typeof GridColumnGroupHeader;
  } | undefined;
  // 見出しのフィルター欄(1.17.0 / headerFilters): 欄の打ちかけ・待ち・キーのコントローラと欄のある列の選び方(core)+ 各ペインの
  //   欄の段の部品。列フィルターの記述子を読み書きするので filtering の機能も要る。
  headerFilters?: FeatureLocaleDefaults & {
    createHeaderFilterController: typeof createHeaderFilterController;
    resolveHeaderFilterColumns: typeof resolveHeaderFilterColumns;
    warnHeaderFiltersWithoutColumnFilter: typeof warnHeaderFiltersWithoutColumnFilter;
    HeaderFilterRow: typeof GridHeaderFilterRow;
  } | undefined;
  // 検索できる選択エディタ(1.7.0 / select エディタの search / loadOptions / allowFreeText): 打って絞り込むエディタの部品。
  selectSearch?: FeatureLocaleDefaults & {
    SearchSelectCellEditor: typeof SearchSelectCellEditor;
  } | undefined;
  // 時刻・日時・カレンダーの日付のエディタ(1.11.0 / editor の time / datetime / date の picker: 'calendar'): 文字の入力欄と
  //   カレンダー(遅れて読み込む)・時刻の一覧のエディタの部品。
  dateTimeEditors?: FeatureLocaleDefaults & {
    DateTimeCellEditor: typeof DateTimeCellEditor;
  } | undefined;
  // 複数選択(1.11.0 / select エディタの multiple): チップとチェックつきの一覧のエディタ・セルのチップの部品。
  multiSelect?: FeatureLocaleDefaults & {
    MultiSelectCellEditor: typeof MultiSelectCellEditor;
    MultiSelectChips: typeof GridMultiSelectChips;
    resolveChipLabels: typeof resolveMultiSelectChipLabels;
    splitRangesByChips: typeof splitRangesByChips;
  } | undefined;
  // 変更の追跡(1.8.0 / trackChanges): 保存済みの値の控え(core)+ セルの説明・バーの件数・右クリックの「取り消す」の項目。
  //   セルの印と行番号の点は本体の行が描く(この機能が無ければ控えが無いので描かない)。
  changeTracking?: NonNullable<GridCoreFeatures['changeTracking']> & FeatureLocaleDefaults & {
    describeUnsavedCell: typeof describeUnsavedCell;
    formatUnsavedSummary: typeof formatUnsavedSummary;
    buildRevertMenuItems: typeof buildRevertMenuItems;
  } | undefined;
  // 差分の表示(1.13.0 / trackChanges の baseline): baseline との突き合わせ・削除の行の段・変更を回る所(core)+ 差分の言い方の
  //   文字と下部バーの件数と ▲ ▼ の部品。印とツールチップは changeTracking の仕組み(その機能も要る)。
  diffView?: NonNullable<GridCoreFeatures['diffView']> & FeatureLocaleDefaults & {
    describeDiffCell: typeof describeDiffCell;
    formatDiffOriginalText: typeof formatDiffOriginalText;
    formatDiffSummaryParts: typeof formatDiffSummaryParts;
    describeChangeNavTarget: typeof describeChangeNavTarget;
    nextChangeNavAnnouncement: typeof nextChangeNavAnnouncement;
    DiffBarChip: typeof GridDiffBarChip;
  } | undefined;
  // 範囲の飾り(1.13.0 / rangeDecorations): 範囲を今の表示の位置の枠へ直す計算(core)+ 枠と名札の部品。
  rangeDecorations?: {
    createRangeDecorationResolver: typeof createRangeDecorationResolver;
    RangeDecorationFrames: typeof GridRangeDecorationFrames;
  } | undefined;
  // Excel のキー(1.10.0 / excelShortcuts): 切り取り以外の 6 つのキー(下へコピー・右へコピー・一括入力・今日の日付・行を選ぶ・
  //   列を選ぶ)のコマンド(core)。切り取り(Ctrl / ⌘ + X)は本体にあり、この機能が無くても効く。
  excelShortcuts?: NonNullable<GridCoreFeatures['excelShortcuts']> | undefined;
  // 入力行(1.10.0 / newRow): 入力行の下書きと行にする時(core。行モデルに入力行を足すコントローラ)+ 空の入力行の文字の決まりと
  //   文言の既定。入力行は本体の行(GridBodyRow)が描く(この機能が無ければ行モデルに入力行が無いので描かない)。
  newRow?: NonNullable<GridCoreFeatures['newRow']> & FeatureLocaleDefaults & {
    resolveNewRowPlaceholder: typeof resolveNewRowPlaceholder;
  } | undefined;
  // ページ送り(1.15.0 / pagination): ページの包みとページの状態(core。行モデルを今のページだけにするコントローラ)+ prop の解決・
  //   自動のページの大きさ・ページのボタンの並び + 下部バーの右(と下部バーを出さない表の帯)のページ送りの部品と文言の既定。
  pagination?: NonNullable<GridCoreFeatures['pagination']> & FeatureLocaleDefaults & {
    resolvePaginationOptions: typeof resolvePaginationOptions;
    resolveAutoPageSize: typeof resolveAutoPageSize;
    Pager: typeof GridPager;
  } | undefined;
  // セルの結合(1.16.0 / cellSpan): 結合の表・選択の広げ方・書き込みの決まり(core。エンジンのコントローラ)+ 行ごとの描き方と
  //   アクティブセルの枠の矩形。結合のセルは本体の行(GridBodyRow)が描く(この機能が無ければ結合の表が無いので描かない)。
  cellSpan?: NonNullable<GridCoreFeatures['cellSpan']> & {
    createCellSpanLayoutResolver: typeof createCellSpanLayoutResolver;
    resolveCellSpanPlacement: typeof resolveCellSpanPlacement;
  } | undefined;
  // 複数の範囲(1.19.0 / multiRangeSelection): 足した範囲の見張り・つなぎ方・帯・下部バーの数・すべての範囲への書き込み・枠の矩形・
  //   セルの印の引き方(core)+ 下部バーの「ほか N」とコピーできないときの案内の文言の既定。
  multiRangeSelection?: NonNullable<GridCoreFeatures['multiRangeSelection']> & FeatureLocaleDefaults | undefined;
  // ツリーデータ(1.9.0 / treeData): 木の形・見せる行・親の集計・開閉の適用(core。行の並びの段とエンジンの付け替え)+ 木の列の
  //   字下げと開閉の印・子を持つ行の集計のセルの部品。
  treeData?: NonNullable<GridCoreFeatures['treeData']> & FeatureLocaleDefaults & {
    TreeCellPrefix: typeof GridTreeCellPrefix;
    TreeAggregateValue: typeof GridTreeAggregateValue;
  } | undefined;
  // 条件付き書式(F-3): min / max の集計(core)+ データバー / カラースケール(本体の行)+ 状態チップ(セル内容)。
  conditionalFormat?: NonNullable<GridCoreFeatures['conditionalFormat']> & ConditionalFormatCellResolvers & {
    resolveChipSpec: typeof resolveChipSpec;
    GridChip: typeof GridChip;
  } | undefined;
  // 選択範囲の集計(showSelectionAggregates): 集計の hook(大きな選択は時間分割)+ 既定の下部バーの表示部品。
  selectionAggregates?: FeatureLocaleDefaults & {
    useSelectionAggregates: <T>(args: UseSelectionAggregatesArgs<T>) => GridSelectionAggregates | null;
    SelectionAggregates: typeof GridSelectionAggregatesView;
  } | undefined;
  // 動きの追加分(M-2 / M-3 / M-6): 変更セルの強調(core)+ コピー範囲の点線 + クロスヘアの列の帯。
  motionExtras?: NonNullable<GridCoreFeatures['motionExtras']> & {
    CopyRangeOverlay: typeof CopyRangeOverlay;
    ColumnHoverOverlay: typeof ColumnHoverOverlay;
  } | undefined;
  // 列メニュー(13-A): ⋮ ボタン / ヘッダーの右クリックで開く popover の controller の接続 + popover。
  columnMenu?: FeatureLocaleDefaults & {
    useColumnMenu: <T>(args: ColumnMenuFeatureArgs<T>) => ColumnMenuFeatureResult<T>;
    ColumnMenuPopover: typeof ColumnMenuPopover;
  } | undefined;
  // ツールパネル(UP-1): controller の接続 + 部品(別チャンク)の遅延読み込み。シェルはそれぞれ元の位置で呼ぶ
  //   (useToolPanelViews は列フィルターの部品の読み込みの直後)。
  toolPanel?: {
    useToolPanel: (args: ToolPanelFeatureArgs) => ToolPanelFeatureResult;
    useToolPanelViews: (options: UseLazyModuleOptions) => ToolPanelViews | null;
  } | undefined;
  // セル / 行のコンテキストメニュー(バッチ②): controller の接続 + popover、右クリックの対象の解決。
  contextMenu?: FeatureLocaleDefaults & {
    useCellContextMenu: <T>(args: CellContextMenuFeatureArgs) => CellContextMenuFeatureResult<T>;
    buildBodyContextMenuParams: <T>(input: BodyContextMenuInput<T>) => GridContextMenuParams<T> | null;
    buildCellContextMenuParams: <T>(input: CellContextMenuInput<T>) => GridContextMenuParams<T> | null;
    // 追加(1.18.0): 開くときの項目(getContextMenuItems の戻り値か標準の項目。名前は項目へ広げる。開かないときは null)。
    resolveItemsToOpen: typeof resolveContextMenuItemsToOpen;
  } | undefined;
  // 右クリックの標準の項目(1.18.0 / enableContextMenu="standard"・params.defaultItems・getContextMenuItems の名前): 名前 → 項目と
  //   押したときの動き(core)+ 表として使える項目の決め方 + キーの表示の Mac の判定。メニューの窓は contextMenu の機能。
  standardContextMenu?: FeatureLocaleDefaults & {
    createStandardContextMenu: typeof createStandardContextMenu;
    resolveStandardContextMenuAvailability: typeof resolveStandardContextMenuAvailability;
    isMacPlatform: typeof isMacPlatform;
  } | undefined;
  // 画面で書けるメモ(1.18.0 / cellNotes / onCellNotesChange): メモの表・開く口・書く口とメモの画面のコントローラ(core)+
  //   メモの画面の部品を読んで描く部品(画面は後から読むかたまり)。
  cellNotes?: FeatureLocaleDefaults & {
    createCellNotesController: typeof createCellNotesController;
    NoteEditorHost: (props: CellNoteEditorHostProps) => ReactNode;
  } | undefined;
  // スクロール位置インジケーター(scrollHint): オプションの解決 + 描画部品。
  scrollHint?: FeatureLocaleDefaults & {
    resolveScrollHintOptions: typeof resolveScrollHintOptions;
    ScrollHint: typeof GridScrollHint;
  } | undefined;
  // 行ドラッグによる行の並べ替え(row-drag / M-11): ハンドル列のセル / ガイド線 / live 方式。
  rowDrag?: FeatureLocaleDefaults & {
    useRowDrag: <T>(args: RowDragFeatureArgs<T>) => RowDragFeatureResult<T>;
  } | undefined;
};

// 追加(1.0 の準備): /lite が公開する機能の部品の型です。部品の中身(上の ReactGridFeatures の各機能)は内部の実装で、
//   版によって変わります。中身の型のまま公開すると、利用側が機能の部品や standardFeatures を推論のまま export したとき
//   d.ts に名前を付けられない内部の型が出て TS2883 になるため、部品は中身の見えないこの型で公開します。
//   実行時の値は部品そのものです(各 features/<名前> が satisfies で中身を検査し、型だけを付け替える)。
declare const gridFeatureBrand: unique symbol;
/** 機能セットのキー(`createSpreadsheetGrid` の `features` のキー。`find` / `filtering` など)。 */
export type GridFeatureName = keyof ReactGridFeatures;
/**
 * `/lite` が公開する機能の部品(`findFeature` / `filteringFeature` など)の型。
 * 中身は内部の実装で、型からは見えません。`K` はその部品を入れる機能セットのキーです。
 */
export interface GridFeature<K extends GridFeatureName> {
  readonly [gridFeatureBrand]: K;
}
/** `createSpreadsheetGrid` の `features` の型(機能セットのキー → その機能の部品)。どの機能も省略できます。 */
// 変更(1.0.2 の確かめ直し / K-08): `| undefined` を足します(利用側の exactOptionalPropertyTypes で
//   `find: compact ? undefined : findFeature` のように書けるように。実行時は undefined を「無い」と同じに扱う)。
export type GridFeatures = { [K in GridFeatureName]?: GridFeature<K> | undefined };
// 機能の部品の中身の型(内部)。features/<名前> が satisfies で使います。
export type GridFeatureParts<K extends GridFeatureName> = NonNullable<ReactGridFeatures[K]>;

// シェルが受け取る機能セット: hook の部品を持つ機能は必ずある(無い機能は代役)。それ以外の機能は省略のまま
//   (シェルが ?. で見て、無ければ何もしない)。
type HookFeatureName =
  | 'fillHandle'
  | 'columnReorder'
  | 'rowDrag'
  | 'columnAutosize'
  | 'contextMenu'
  | 'selectionAggregates'
  | 'columnMenu'
  | 'toolPanel'
  | 'filtering'
  | 'serverSide';
export type GridShellFeatures = Omit<ReactGridFeatures, HookFeatureName> &
  Required<Pick<ReactGridFeatures, HookFeatureName>>;