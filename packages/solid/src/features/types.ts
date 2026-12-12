// Solid 版の機能セットの型です(React 版の features/types.ts にあたるもの)。エンジン(core)の機能セット(GridCoreFeatures)を
//   広げ、シェルが描画に使う部品(Solid の部品 / 純関数)を足します。各機能の値は features/<機能名>.ts にあり、全部入りの表は
//   features/full.ts です。
//   - React 版と違い、Solid には hook の呼ぶ順番の決まりが無いので、無い機能の代役は要りません(シェルは features.X が
//     あるときだけ部品を作る / 描く)。
//   - 機能の部品は中身の見えない GridFeature<K> で公開します(React 版と同じ。利用側が推論のまま export しても d.ts を書ける)。
//   段階 2 で 21 の機能を順に足します(足した機能だけがこの表にある)。
import type { RichCopyParts } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/clipboardHtml';
import type { GridCoreFeatures } from '@ishibashi0112/spreadsheet-grid-core/internal/engine/features';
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
import type {
  buildRevertMenuItems,
  describeUnsavedCell,
  formatUnsavedSummary,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/changeTracking';
import type { resolveNewRowPlaceholder } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/newRow';
import type { createRangeDecorationResolver } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/rangeDecorations';
import type {
  resolveAutoPageSize,
  resolvePaginationOptions,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/pagination';
import type {
  describeChangeNavTarget,
  describeDiffCell,
  formatDiffOriginalText,
  formatDiffSummaryParts,
  nextChangeNavAnnouncement,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/diffView';
import type {
  createCellSpanLayoutResolver,
  resolveCellSpanPlacement,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/cellSpanLayout';
import type { hasCellSpanColumns } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/cellSpans';
import type { GridRangeDecorationFrames } from '../view/GridRangeDecorations';
import type { GridPager } from '../view/GridPager';
import type { GridDiffBarChip } from '../view/GridDiffBar';
import type { GridLocaleText } from '@ishibashi0112/spreadsheet-grid-core';
import type { GridChip } from '../view/GridChip';
import type { GridTotalRow } from '../view/GridTotalRow';
import type { GridPinnedRows } from '../view/GridPinnedRows';
import type { SearchSelectCellEditor } from '../editors/SearchSelectCellEditor';
import type { DateTimeCellEditor } from '../editors/DateTimeCellEditor';
import type { MultiSelectCellEditor } from '../editors/MultiSelectCellEditor';
import type { GridMultiSelectChips } from '../view/GridMultiSelectChips';
import type {
  resolveMultiSelectChipLabels,
  splitRangesByChips,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/multiSelect';
import type { GridColumnGroupHeader } from '../view/GridColumnGroupHeader';
import type { GridHeaderFilterRow } from '../view/GridHeaderFilterRow';
import type {
  createHeaderFilterController,
  resolveHeaderFilterColumns,
  warnHeaderFiltersWithoutColumnFilter,
} from '@ishibashi0112/spreadsheet-grid-core/internal/controllers/headerFilterController';
import type { GridTreeAggregateValue, GridTreeCellPrefix } from '../view/GridTreeCell';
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
import type { ColumnGroupDragSupport } from '@ishibashi0112/spreadsheet-grid-core/internal/controllers/columnHeaderDragController';
import type { GridSelectionAggregates } from '../view/GridSelectionAggregates';
import type { createSelectionAggregates } from '../primitives/selectionAggregates';
import type { GridScrollHint } from '../view/GridScrollHint';
import type { ColumnHoverOverlay, CopyRangeOverlay } from '../view/CopyRangeOverlay';
import type { resolveScrollHintOptions } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/scrollHint';
import type { splitTextByFindRanges } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/find';
import type { GridFindBar } from '../view/GridFindBar';
import type { GridFindReplaceSection, GridFindReplaceToggle, GridFindScopeOverlay } from '../view/GridFindReplace';
import type { createColumnAutosize } from '../primitives/columnAutosize';
import type { createColumnReorder } from '../primitives/columnReorder';
import type { createRowDrag } from '../primitives/rowDrag';
import type { RowDragHandle } from '../view/RowDragHandle';
import type { createFillHandle } from '../primitives/fillHandle';
import type { FillHandleLayer, FillHandlePortals } from '../view/FillHandleLayer';
import type { createCellContextMenu } from '../primitives/contextMenu';
import type { CellContextMenuPopover } from '../view/CellContextMenuPopover';
import type {
  BodyContextMenuInput,
  CellContextMenuInput,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/contextMenuTarget';
import type { GridContextMenuParams } from '../model/gridTypes';
import type { resolveContextMenuItemsToOpen, isMacPlatform } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/contextMenuItems';
import type {
  createStandardContextMenu,
  resolveStandardContextMenuAvailability,
} from '@ishibashi0112/spreadsheet-grid-core/internal/engine/standardContextMenu';
import type { createCellNotesController } from '@ishibashi0112/spreadsheet-grid-core/internal/engine/cellNotesController';
import type { CellNoteEditorHost } from '../view/CellNoteEditorHost';
import type { createFilterOrder } from '../primitives/filterOrder';
import type { createFilterPopover } from '../primitives/filterPopover';
import type { ColumnFilterPopoverHost } from '../view/ColumnFilterPopoverHost';
import type { createFilterManagement } from '../primitives/filterManagement';
import type { GridFilterChipBar } from '../view/GridFilterChipBar';
import type { createToolPanel } from '../primitives/toolPanel';
import type { FilterPopoverViews, LazyModuleSignalOptions, ToolPanelViews } from '../view/lazyPopups';
import type { createColumnMenu } from '../primitives/columnMenu';
import type { ColumnMenuPopover } from '../view/ColumnMenuPopover';
import type { GridBodyGroupRow } from '../view/GridBodyGroupRow';
import type { GridBodyLabelRow } from '../view/GridBodyLabelRow';
import type { createServerSide } from '../primitives/serverSide';
import type { GridServerSideErrorBars } from '../view/GridServerSideErrorBars';
import type { GridBodySkeletonRow } from '../view/GridBodySkeletonRow';
import type { GridStickyLabelLayer } from '../view/GridStickyLabelLayer';

// 機能だけが使う文言の既定(core の logic/localeText<機能>.ts の表)。シェルが本体の既定に重ねて部品へ渡します(React 版と同じ)。
type FeatureLocaleDefaults = { localeText?: Readonly<Partial<GridLocaleText>> | undefined };

export type SolidGridFeatures = {
  // エクスポート(命令的 API の exportCsv / downloadCsv / getExportData)。描画の部品は無い。
  export?: NonNullable<GridCoreFeatures['export']> | undefined;
  // 行の高さの実測(autoHeight): 実測のコントローラ + 行高ストア(core)。描画の部品は無い(セルの器はシェルが描く)。
  autoHeight?: NonNullable<GridCoreFeatures['autoHeight']> | undefined;
  // 条件付き書式: min / max の集計(core)+ データバー / カラースケール(本体の行)+ 状態チップ(セルの中身)。
  conditionalFormat?:
    | (NonNullable<GridCoreFeatures['conditionalFormat']> & {
        resolveDataBar: typeof resolveDataBar;
        resolveColorScaleBackground: typeof resolveColorScaleBackground;
        resolveChipSpec: typeof resolveChipSpec;
        GridChip: typeof GridChip;
      })
    | undefined;
  // 合計行(totalRow): 集計(core)+ 各ペインに描く部品 + 表示の純関数。
  totalRow?:
    | (NonNullable<GridCoreFeatures['totalRow']> & {
        TotalRow: typeof GridTotalRow;
        formatTotalRowCellText: typeof formatTotalRowCellText;
        resolveTotalRowCaption: typeof resolveTotalRowCaption;
        resolveTotalRowLabelColumnKey: typeof resolveTotalRowLabelColumnKey;
      })
    | undefined;
  // 固定行(pinnedTopRows / pinnedBottomRows): 表示だけの行を各ペインに描く部品。
  pinnedRows?: (FeatureLocaleDefaults & { PinnedRows: typeof GridPinnedRows }) | undefined;
  // 検索できる選択エディタ(1.7.0 / select エディタの search / loadOptions / allowFreeText): 打って絞り込むエディタの部品。
  selectSearch?: (FeatureLocaleDefaults & { SearchSelectCellEditor: typeof SearchSelectCellEditor }) | undefined;
  // 時刻・日時・カレンダーの日付のエディタ(1.11.0 / editor の type 'time' / 'datetime' / date の picker: 'calendar'): エディタの部品。
  dateTimeEditors?: (FeatureLocaleDefaults & { DateTimeCellEditor: typeof DateTimeCellEditor }) | undefined;
  // 複数選択(1.11.0 / select エディタの multiple): チップとチェックつきの一覧のエディタ・セルのチップの部品(React 版と同じ)。
  multiSelect?:
    | (FeatureLocaleDefaults & {
        MultiSelectCellEditor: typeof MultiSelectCellEditor;
        MultiSelectChips: typeof GridMultiSelectChips;
        resolveChipLabels: typeof resolveMultiSelectChipLabels;
        splitRangesByChips: typeof splitRangesByChips;
      })
    | undefined;
  // 変更の追跡(1.8.0 / trackChanges): 保存済みの値の控え(core)+ セルの説明・バーの件数・右クリックの「取り消す」の項目。
  //   セルの印と行番号の点は本体の行が描く(この機能が無ければ控えが無いので描かない。React 版と同じ)。
  changeTracking?:
    | (NonNullable<GridCoreFeatures['changeTracking']> &
        FeatureLocaleDefaults & {
          describeUnsavedCell: typeof describeUnsavedCell;
          formatUnsavedSummary: typeof formatUnsavedSummary;
          buildRevertMenuItems: typeof buildRevertMenuItems;
        })
    | undefined;
  // 差分の表示(1.13.0 / trackChanges の baseline): baseline との突き合わせ・削除の行の段・変更を回る所(core)+ 差分の言い方の
  //   文字と下部バーの件数と ▲ ▼ の部品。印とツールチップは changeTracking の仕組み(その機能も要る。React 版と同じ)。
  diffView?:
    | (NonNullable<GridCoreFeatures['diffView']> &
        FeatureLocaleDefaults & {
          describeDiffCell: typeof describeDiffCell;
          formatDiffOriginalText: typeof formatDiffOriginalText;
          formatDiffSummaryParts: typeof formatDiffSummaryParts;
          describeChangeNavTarget: typeof describeChangeNavTarget;
          nextChangeNavAnnouncement: typeof nextChangeNavAnnouncement;
          DiffBarChip: typeof GridDiffBarChip;
        })
    | undefined;
  // 範囲の飾り(1.13.0 / rangeDecorations): 範囲を今の表示の位置の枠へ直す計算(core)+ 枠と名札の部品(React 版と同じ)。
  rangeDecorations?:
    | {
        createRangeDecorationResolver: typeof createRangeDecorationResolver;
        RangeDecorationFrames: typeof GridRangeDecorationFrames;
      }
    | undefined;
  // 入力行(1.10.0 / newRow): 入力行の下書きと行にする時(core。行モデルに入力行を足すコントローラ)+ 空の入力行の文字の決まりと
  //   文言の既定(入力行の行と行番号はシェルの本体の行が描く。React 版と同じ)。
  newRow?:
    | (NonNullable<GridCoreFeatures['newRow']> &
        FeatureLocaleDefaults & { resolveNewRowPlaceholder: typeof resolveNewRowPlaceholder })
    | undefined;
  // ページ送り(1.15.0 / pagination): ページの包みとページの状態(core。行モデルを今のページだけにするコントローラ)+ prop の解決・
  //   自動の大きさ + ページ送りの部品(既定の下部バーの右・下部バーを出さない表の帯。React 版と同じ)。
  pagination?:
    | (NonNullable<GridCoreFeatures['pagination']> &
        FeatureLocaleDefaults & {
          resolvePaginationOptions: typeof resolvePaginationOptions;
          resolveAutoPageSize: typeof resolveAutoPageSize;
          Pager: typeof GridPager;
        })
    | undefined;
  // Excel のキー(1.10.0 / excelShortcuts): 切り取り以外の 6 つのキーのコマンド(core)。切り取りは本体(React 版と同じ)。
  excelShortcuts?: NonNullable<GridCoreFeatures['excelShortcuts']> | undefined;
  // セルの結合(1.16.0 / cellSpan): 結合の表・選択の広げ方・書き込み(core)+ 行ごとの描き方・アクティブセルとエディタの位置
  //   (core logic/cellSpanLayout。React 版と同じ)。
  cellSpan?:
    | (NonNullable<GridCoreFeatures['cellSpan']> & {
        createCellSpanLayoutResolver: typeof createCellSpanLayoutResolver;
        resolveCellSpanPlacement: typeof resolveCellSpanPlacement;
        // 結合の列があるか(無い表は行モデルや並びを読まない = 購読を増やさない)。
        hasCellSpanColumns: typeof hasCellSpanColumns;
      })
    | undefined;
  // 追加(1.19.0 / 複数の範囲 multiRangeSelection): Ctrl / ⌘ で範囲を足す表の部品(足した範囲の見張り・つなぎ方・帯・下部バーの
  //   数・枠の置き場所・できないときの案内。すべて core。React 版と同じ)。
  multiRangeSelection?: (NonNullable<GridCoreFeatures['multiRangeSelection']> & FeatureLocaleDefaults) | undefined;
  // ツリーデータ(1.9.0 / treeData): 木の形・見せる行・親の集計・開閉(core)+ 木の列の字下げと開閉の印・子を持つ行の集計の
  //   セルの部品(React 版と同じ)。
  treeData?:
    | (NonNullable<GridCoreFeatures['treeData']> &
        FeatureLocaleDefaults & {
          TreeCellPrefix: typeof GridTreeCellPrefix;
          TreeAggregateValue: typeof GridTreeAggregateValue;
        })
    | undefined;
  // 列のグループ(1.6.0 / columnGroups): 定義の木・開閉で隠す列・段の区切り・列を置ける所の判定(core)+ 段の見出しの部品。
  columnGroups?:
    | (FeatureLocaleDefaults &
        Omit<ColumnGroupDragSupport, 'tree'> & {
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
        })
    | undefined;
  // 追加(1.17.0 / 見出しのフィルター欄): 欄のコントローラ・欄のある列の選び方(core)+ 欄の段の部品。filtering も要る。
  headerFilters?:
    | (FeatureLocaleDefaults & {
        createHeaderFilterController: typeof createHeaderFilterController;
        resolveHeaderFilterColumns: typeof resolveHeaderFilterColumns;
        warnHeaderFiltersWithoutColumnFilter: typeof warnHeaderFiltersWithoutColumnFilter;
        HeaderFilterRow: typeof GridHeaderFilterRow;
      })
    | undefined;
  // 選択範囲の集計(既定の下部バーの平均 / データの個数 / 合計): 集計を求めるアダプタ(core のコントローラ)+ バーの部品。
  selectionAggregates?:
    | (FeatureLocaleDefaults & {
        createSelectionAggregates: typeof createSelectionAggregates;
        SelectionAggregates: typeof GridSelectionAggregates;
      })
    | undefined;
  // スクロール位置インジケーター(行番号のバブル / カスタムスクロールバー / ルーラー): オプションの解決(core)+ 描画の部品。
  scrollHint?:
    | (FeatureLocaleDefaults & {
        resolveScrollHintOptions: typeof resolveScrollHintOptions;
        ScrollHint: typeof GridScrollHint;
      })
    | undefined;
  // 動きの追加分: 変わったセルのフラッシュ(core のコントローラ)+ コピー範囲の点線 / クロスヘアの列の帯の部品。
  motionExtras?:
    | (NonNullable<GridCoreFeatures['motionExtras']> & {
        CopyRangeOverlay: typeof CopyRangeOverlay;
        ColumnHoverOverlay: typeof ColumnHoverOverlay;
      })
    | undefined;
  // 列幅の自動調整: 計測の時間分割ランナー(core)の接続。描画の部品は無い(計測中の overlay はシェルが描く)。
  columnAutosize?: { createColumnAutosize: typeof createColumnAutosize } | undefined;
  // 列見出しのドラッグによる並べ替え: ドラッグのコントローラ(core)の接続。見出しの grip とドロップの縦線はシェルが描く。
  columnReorder?: { createColumnReorder: typeof createColumnReorder } | undefined;
  // 行ドラッグによる並べ替え: ドラッグのコントローラ(core)の接続 + ハンドル列のセルの部品。ガイド線はシェルが描く。
  rowDrag?: (FeatureLocaleDefaults & { createRowDrag: typeof createRowDrag; RowDragHandle: typeof RowDragHandle }) | undefined;
  // フィルハンドル: コントローラ(core)の接続と位置の計算 + 各ペインのハンドル / 点線 / ボタンとメニュー / ツールチップの部品。
  fillHandle?:
    | (FeatureLocaleDefaults & {
        createFillHandle: typeof createFillHandle;
        FillHandleLayer: typeof FillHandleLayer;
        FillHandlePortals: typeof FillHandlePortals;
      })
    | undefined;
  // 右クリックメニュー: コントローラ(core)の接続 + ポップアップの部品 + 右クリックの対象(セル / 行番号)の解決。
  contextMenu?:
    | (FeatureLocaleDefaults & {
        createCellContextMenu: typeof createCellContextMenu;
        CellContextMenuPopover: typeof CellContextMenuPopover;
        buildBodyContextMenuParams: <T>(input: BodyContextMenuInput<T>) => GridContextMenuParams<T> | null;
        buildCellContextMenuParams: <T>(input: CellContextMenuInput<T>) => GridContextMenuParams<T> | null;
        // 追加(1.18.0): 開くときの項目(getContextMenuItems の戻り値か標準の項目。名前は項目へ広げる。開かないときは null)。
        resolveItemsToOpen: typeof resolveContextMenuItemsToOpen;
      })
    | undefined;
  // 右クリックの標準の項目(1.18.0 / enableContextMenu="standard"・params.defaultItems・getContextMenuItems の名前): 名前 → 項目と
  //   押したときの動き(core)+ 表として使える項目の決め方 + キーの表示の Mac の判定。メニューの窓は contextMenu の機能。
  standardContextMenu?:
    | (FeatureLocaleDefaults & {
        createStandardContextMenu: typeof createStandardContextMenu;
        resolveStandardContextMenuAvailability: typeof resolveStandardContextMenuAvailability;
        isMacPlatform: typeof isMacPlatform;
      })
    | undefined;
  // 画面で書けるメモ(1.18.0 / cellNotes / onCellNotesChange): メモの表・開く口・書く口とメモの画面のコントローラ(core)+
  //   メモの画面の部品を読んで描く部品(画面は後から読むかたまり)。
  cellNotes?:
    | (FeatureLocaleDefaults & {
        createCellNotesController: typeof createCellNotesController;
        NoteEditorHost: typeof CellNoteEditorHost;
      })
    | undefined;
  // フィルター: 行パイプラインの列フィルターの段 + 相対日付プリセットの日付の変わり目の見張り(いずれも core。エンジンが作る)+
  //   グローバルフィルターの適用(大きな表は時間分割)+ 列フィルターのポップオーバー(コントローラの接続と、候補の収集・
  //   コマンド・描画の部品)+ 適用中のフィルターの一覧と列へ移って開く処理 + フィルターのチップのバー。
  filtering?:
    | (NonNullable<GridCoreFeatures['filtering']> &
        FeatureLocaleDefaults & {
          createFilterOrder: typeof createFilterOrder;
          createFilterPopover: typeof createFilterPopover;
          FilterPopoverHost: typeof ColumnFilterPopoverHost;
          // ポップオーバーの部品(別のチャンク)の読み込み。読み込み前は null(段階 3-3)。
          createFilterPopoverViews: (options: LazyModuleSignalOptions) => () => FilterPopoverViews | null;
          createFilterManagement: typeof createFilterManagement;
          FilterChipBar: typeof GridFilterChipBar;
        })
    | undefined;
  // ツールパネル(フィルター / 列 / 並び替えの 3 タブ): コントローラ(core)の接続 + 枠と 3 つのタブの中身の部品(別のチャンク)の
  //   読み込み。読み込み前は null(段階 3-3)。
  toolPanel?:
    | {
        createToolPanel: typeof createToolPanel;
        createToolPanelViews: (options: LazyModuleSignalOptions) => () => ToolPanelViews | null;
      }
    | undefined;
  // 列メニュー: コントローラ(core)の接続 + ポップアップの部品。
  columnMenu?:
    | (FeatureLocaleDefaults & {
        createColumnMenu: typeof createColumnMenu;
        ColumnMenuPopover: typeof ColumnMenuPopover;
      })
    | undefined;
  // IME オンのままの直接入力: 透明な入力受けのコントローラ + 入力してよいセルの判定 + 編集の初期値の決定(いずれも core)。
  imeDirectInput?: NonNullable<GridCoreFeatures['imeDirectInput']> | undefined;
  // 行のグループ化(列の rowGroup / aggFunc): グループのツリーの構築と開閉の適用(core)+ グループ行の部品。
  grouping?:
    | (NonNullable<GridCoreFeatures['grouping']> & FeatureLocaleDefaults & { BodyGroupRow: typeof GridBodyGroupRow })
    | undefined;
  // ラベル行(labelRow): 配置 / 表示順 / 行のモデル / serverSide のラッパ / 縦スクロールの固定の解決(core)+ 帯の行と
  //   縦スクロールの固定の層の部品。
  // サーバーサイドの行モデル(SSRM。dataSource): 保存状態の表示(core)+ 行モデルのコントローラの接続・内蔵のエラーバー・
  //   読み込み中の行の部品。
  serverSide?:
    | (NonNullable<GridCoreFeatures['serverSide']> &
        FeatureLocaleDefaults & {
          createServerSide: typeof createServerSide;
          ErrorBars: typeof GridServerSideErrorBars;
          BodySkeletonRow: typeof GridBodySkeletonRow;
        })
    | undefined;
  labelRow?:
    | (NonNullable<GridCoreFeatures['labelRow']> & {
        BodyLabelRow: typeof GridBodyLabelRow;
        StickyLabelLayer: typeof GridStickyLabelLayer;
      })
    | undefined;
  // セル内検索: 検索のコントローラ(core)+ 右上の検索バーの部品 + ヒットを分ける純関数(既定のセルの <mark>)。
  find?:
    | (NonNullable<GridCoreFeatures['find']> &
        FeatureLocaleDefaults & {
          FindBar: typeof GridFindBar;
          splitTextByFindRanges: typeof splitTextByFindRanges;
        })
    | undefined;
  // 追加(1.12.0 / 書式つきのコピー copyFormat="rich"): text/html の表を組む・色を読む・両方の形で書く(core logic/clipboardHtml)。
  richCopy?: RichCopyParts | undefined;
  // 追加(1.12.0 / 検索と置換 find={{ replace: true }}): 置換の段の状態と書き込み(core)+ ▸・置換の段・範囲の色。find も要る。
  findReplace?:
    | (NonNullable<GridCoreFeatures['findReplace']> &
        FeatureLocaleDefaults & {
          FindReplaceToggle: typeof GridFindReplaceToggle;
          FindReplaceSection: typeof GridFindReplaceSection;
          FindScopeOverlay: typeof GridFindScopeOverlay;
        })
    | undefined;
};

declare const gridFeatureBrand: unique symbol;
/** 機能セットのキー(`createSpreadsheetGrid` の `features` のキー)。 */
export type GridFeatureName = keyof SolidGridFeatures;
/** 機能の部品(`exportFeature` など)の型。中身は内部の実装で、型からは見えません。`K` はその部品を入れる機能セットのキーです。 */
export interface GridFeature<K extends GridFeatureName> {
  readonly [gridFeatureBrand]: K;
}
/** `createSpreadsheetGrid` の `features` の型(機能セットのキー → その機能の部品)。どの機能も省略できます。 */
export type GridFeatures = { [K in GridFeatureName]?: GridFeature<K> | undefined };
// 機能の部品の中身の型(内部)。features/<名前> が satisfies で使います。
export type GridFeatureParts<K extends GridFeatureName> = NonNullable<SolidGridFeatures[K]>;