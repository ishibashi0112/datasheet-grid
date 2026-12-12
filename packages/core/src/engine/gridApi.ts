// 追加(本体分解 E-5): 命令的 API(ref ハンドル)の実体です(React 非依存。旧 SpreadsheetGrid.tsx の
//   「imperative API(ref ハンドル)」セクション = apiStateRef(30 フィールドの latest-ref)+ スクロール計算群 +
//   useImperativeHandle の 45 メソッドを移設)。
//   - update(args) で最新の状態 / 派生値 / 連携先を受け取り、handle の各メソッドは呼び出し時点の args を読みます
//     (旧 apiStateRef と同じ鮮度。update はレイアウト effect で毎レンダー呼ばれる)。handle は 1 回だけ生成され
//     参照安定です(useImperativeHandle は handle をそのまま返す)。
//   - スクロール計算(applyScroll / verticalTargetFor / horizontalTargetFor / scrollToCellInternal)も公開し、
//     undo/redo の復元先セル可視化(history controller)が使います。
//   - 命令的 API 由来のスクロールは、クランプ後の位置が実際に変わるときだけ markApiScroll を呼びます
//     (scroll イベントの source:'api' 判定用。位置不変の scrollTo は scroll イベントを発火しないため)。
//   - update 前(マウント前)にメソッドが呼ばれた場合は、旧 apiStateRef=null と同じく安全な既定値を返します。
import type {
  CellCoord,
  DetailRowOptions,
  GridCellValueMarked,
  GridCellValueSkip,
  GridApplyRowsOptions,
  GridFindReplaceResult,
  GridColumn,
  GridRowKey,
  GridSelection,
  GridTreeOpenState,
  GridUiState,
  RowModel,
  RowSelectionState,
  ScrollAlign,
  SpreadsheetGridHandle,
  SpreadsheetGridProps,
} from '../model/gridTypes.unbound';
import { gridActions, type GridUiAction } from '../model/gridActions';
import { normalizeCellRange, normalizeRowRange } from '../model/gridSelectors';
import { MAX_SELECTION_RANGES } from '../model/gridReducer';
import { computeSinglePaneColumnExtent, type GridPaneLayout } from '../logic/geometry';
import { logicalToPhysicalScrollTop, physicalToLogicalScrollTop, type RowMetrics } from '../logic/verticalGeometry';
import {
  findDetailRowIndex,
  findViewRowIndexByKey,
  resolveFirstDataColIndex,
  type DetailIndexCache,
} from '../logic/detailRow';
import { resolveChangeTargetIndex, type ChangeTarget } from '../logic/changeNavigation';
import { resolveFirstEditableColIndex } from '../logic/newRow';
import { resolveDataRowNumber } from '../logic/labelRows';
import { isScrolledToBottom } from '../utils/scrollBottom';
import {
  clearRowSelection,
  countSelectedRows,
  resolveIsRowSelected,
  rowSelectionFromModel,
  rowSelectionToModel,
  selectAllRows,
} from '../logic/rowSelection';
import {
  applyColumnState,
  buildGridState,
  dropUnknownColumnKeys,
  extractColumnState,
  isSameColumnLayout,
  migrateGridStatePatch,
  resolveClosedColumnGroupsForState,
} from '../logic/gridState';
import type { ColumnGroupTree } from '../logic/columnGroups';
import type { TreeDisplay } from '../logic/treeData';
import type { TreeStageResolution } from './rowPipeline';
import { markUrgentFilters } from '../logic/urgentFilters';
import { computeHorizontalScrollTarget, computeVerticalScrollTarget, type StickyTopInset } from '../logic/scrollTargets';
import {
  collectAllGroupKeys,
  collectAllGroupRows,
  findGroupKeyPath,
  type GroupTree,
} from '../logic/grouping';
import type { LabelExportLine } from '../logic/exportCsv';
import type { TotalRowCells } from '../logic/totalRow';
import { scanInvalidCells } from '../logic/validation';
import { resolveCellValueWrite } from '../logic/cellValueWrites';
import { createCellWriteDraft, isViewCellEditable, writeCellValue, type CellWriteDraft } from '../utils/permissions';
import type { ServerSideCellEditInput } from '../logic/serverSideEdits';
import type { ResolvedGridLocaleText } from '../logic/localeText';
import type { ChangeTracker } from '../controllers/changeTracker';
import type { ToolPanelTab } from '../controllers/toolPanelController';
import { createInertExportCommands, type GridCoreFeatures } from './features';
import type { PaginationController } from './paginationController';
import type { CellSpanController } from './cellSpanController';
import type { CellNoteIndex } from '../logic/cellNotes';
import { wrapRowModelForPage, type PageWindow } from '../logic/pagination';

// 状態(getState)に入れるページと 1 ページの行の数(行が 0 の間は store に残しているページ)。
const statePageOf = (window: PageWindow | null): { page: number; pageSize: number } | null =>
  window === null ? null : { page: window.keptPage ?? window.page, pageSize: window.pageSize };

type ReadonlyRef<V> = { readonly current: V };

// 型だけの宣言です(ブラウザに process は無く、利用側のバンドラが process.env.NODE_ENV を文字列へ置き換える)。
declare const process: { env: { NODE_ENV?: string } };

// 追加(dogfood DF-04): applyState が今の列定義に無い列のキーを捨てたとき、開発時だけ知らせます(列定義を読み込む前に
//   applyState を呼んだときなどに、フィルターが消えた理由に気づけるように)。
// 変更(アプリの再確認): 列を消した後の古い保存状態でも出るので(捨てても今の状態と同じなら onStateChange は来ず、保存に
//   残ったまま毎回出る)、保存し直す案内も書きます。
const warnDroppedStateColumns = (keys: string[]): void => {
  if (process.env.NODE_ENV === 'production') {
    return;
  }
  const list = keys.map((key) => `\`${key}\``).join(', ');
  console.warn(
    `[spreadsheet-grid] applyState: 今の列定義(columns)に無い列 ${list} の` +
      '列幅 / フィルター / 並べ替えを捨てました。列定義を読み込む前なら、列定義を渡してから applyState を呼んでください。' +
      '列を消した後の古い保存状態なら、applyState の後の getState() の値を保存し直すと出なくなります。\n' +
      `[spreadsheet-grid] applyState: dropped the widths / filters / sort of ${list}, which are not in the current columns. ` +
      'If the columns are not loaded yet, pass them before calling applyState. ' +
      'If the saved state is from before those columns were removed, save getState() again after applyState to stop this warning.',
  );
};

// 追加(1.8.0 / 変更の追跡): trackChanges が効いていないときに変更の追跡のメソッドを呼んだら、開発時だけグリッドごと・メソッドごとに
//   1 回知らせます(warned はグリッドの記録)。
const warnChangeTrackingInactive = (warned: Set<string>, method: string): void => {
  if (process.env.NODE_ENV === 'production' || warned.has(method)) {
    return;
  }
  warned.add(method);
  console.warn(
    `[spreadsheet-grid] ${method}: trackChanges が効いていないので、何もしません` +
      '(trackChanges と rowKeyGetter を指定し、clientSide の rows + onRowsChange で使ってください。' +
      '/lite では機能セットに changeTracking: changeTrackingFeature も要ります)。\n' +
      `[spreadsheet-grid] ${method}: does nothing because trackChanges is not active ` +
      '(set trackChanges and rowKeyGetter, and use clientSide rows with onRowsChange. ' +
      'With /lite, also add changeTracking: changeTrackingFeature to the features).',
  );
};

// 追加(1.19.0 / 複数の範囲): selectRanges で範囲を外したとき(開発時だけ・理由ごとに 1 回)。
//   'inactive' = multiRangeSelection が効いていない表に 2 つ以上を渡した(最後の範囲だけ選ぶ)。
//   'page' = ページ送りの表で、最後の範囲のページに入らない範囲を渡した(外す)。
const warnSelectRangesDropped = (warned: Set<string>, reason: 'inactive' | 'page'): void => {
  if (process.env.NODE_ENV === 'production' || warned.has(reason)) {
    return;
  }
  warned.add(reason);
  console.warn(
    reason === 'inactive'
      ? '[spreadsheet-grid] selectRanges: multiRangeSelection が効いていないので、最後の範囲だけを選びました' +
          '(/lite では機能セットに multiRangeSelection: multiRangeSelectionFeature も要ります)。\n' +
          '[spreadsheet-grid] selectRanges: selected only the last range because multiRangeSelection is not active ' +
          '(with /lite, also add multiRangeSelection: multiRangeSelectionFeature to the features).'
      : '[spreadsheet-grid] selectRanges: 最後の範囲のページに入らない範囲を外しました(範囲は 1 つのページの中だけです)。\n' +
          '[spreadsheet-grid] selectRanges: dropped ranges outside the page of the last range (ranges stay within one page).',
  );
};

// 追加(1.13.0 / 差分の表示): goToNextChange / goToPrevChange が baseline の無い表で呼ばれたとき(1 回だけ)。
const warnDiffInactive = (warned: Set<string>, method: string): void => {
  if (process.env.NODE_ENV === 'production' || warned.has(method)) {
    return;
  }
  warned.add(method);
  console.warn(
    `[spreadsheet-grid] ${method}: trackChanges の baseline が効いていないので、何もしません` +
      '(trackChanges={{ baseline }} と rowKeyGetter を指定し、clientSide で使ってください。' +
      'createSpreadsheetGrid で組み立てるときは機能セットに changeTracking と diffView: diffViewFeature も要ります)。\n' +
      `[spreadsheet-grid] ${method}: does nothing because trackChanges.baseline is not active ` +
      '(set trackChanges={{ baseline }} and rowKeyGetter on a client-side grid. ' +
      'With createSpreadsheetGrid, also add changeTracking and diffView: diffViewFeature to the features).',
  );
};

export type GridApiArgs<T> = {
  // 追加(1.16.0 / セルの結合): エンジンの結合のコントローラ(エクスポートの cellSpans。機能が無ければ代役)。
  cellSpans?: CellSpanController<T> | undefined;
  // 追加(1.18.0 / 画面で書けるメモ): 書いたメモの表(エクスポートの notes。機能が無い・効いていなければ undefined)と、メモの画面を
  //   開く口(openCellNote。セルはページの中の番号。開いたら true)。
  cellNotes?: CellNoteIndex | undefined;
  openCellNote?: ((cell: CellCoord) => boolean) | undefined;
  // 追加(英語対応): グリッドの文言(getInvalidCells のメッセージ・エクスポートの小計。未指定は日本語の既定)。
  localeTexts?: ResolvedGridLocaleText;
  // 追加(1.19.0 / 複数の範囲): 範囲を足せる表か(multiRangeSelection の prop と機能。selectRanges が 2 つ以上を選ぶ)。
  multiRangeSelection?: boolean | undefined;
  scrollContainerRef: ReadonlyRef<HTMLElement | null>;
  dispatch: (action: GridUiAction) => void;
  rowModel: RowModel<T>;
  viewRowCount: number;
  // グループ行を除くデータ行数(行選択件数用)と、グループツリー(一括開閉 / getGroupRows 用。無効時 null)。
  leafRowCount: number;
  groupTree: GroupTree<T> | null;
  rowMetrics: RowMetrics;
  paneLayout: GridPaneLayout<T>;
  orderedColumns: GridColumn<T>[];
  // getState の列メタ抽出 / applyState の列メタ適用に使う生 columns(consumer 宣言順)と onColumnsChange。
  columns: GridColumn<T>[];
  onColumnsChange: ((nextColumns: GridColumn<T>[]) => void) | undefined;
  // 追加(1.2.0 / H-04): getState に行グルーピングの列と折りたたんだグループを入れるか(includeGroupingInState)。
  includeGroupingInState?: boolean;
  // 追加(1.6.0 / 列見出しの多段化): 列のグループの定義(columnGroups から作った木。無ければ null)。開閉できるグループがあれば
  //   getState に閉じているグループを入れ、setColumnGroupOpen とエクスポートの段(includeColumnGroups)に使います。
  columnGroupTree?: ColumnGroupTree | null | undefined;
  uiState: GridUiState;
  // 追加(dogfood DU-02): focus() / startEditing() の委譲先(グリッドのキーを受ける要素へフォーカス / セルの編集を始めて
  //   始めたら true。編集できないセルは false)。
  focusGrid?: () => void;
  startEditCell?: (cell: CellCoord) => boolean;
  // 追加(1.15.0 / ページ送り): そのセルの編集を始められるか(startEditCell と同じ判断を、渡した行モデルの番号で。始めない)。
  //   ほかのページのセルへの startEditing() で、ページを替える前に見ます。
  canStartEditCell?: ((cell: CellCoord, rowModel: RowModel<T>) => boolean) | undefined;
  // 追加(1.10.0 / 入力行): focusNewRow() が移る最初の編集できる列を決めるのに使います(無ければ false)。
  readOnly?: boolean | undefined;
  // 追加(段階 2 の確かめ直し C-N6): setDetailRowExpanded(key, false) / collapseAllDetailRows() で閉じる直前に、閉じる行の
  //   view index を渡します(カードの中にフォーカスがあれば、その行のセルへ戻すのに使う。カードの DOM がまだあるうちに呼ぶ)。
  beforeDetailRowsCollapse?: (viewRowIndexes: readonly number[]) => void;
  // 追加(dogfood DU-06): store の今の状態(レンダーを待たない)。applyState の「渡さないスライスは今のまま」と、直後の
  //   getState() が今の値を読むのに使います(続けて呼んだときに 1 つ前のレンダーの値で上書きしないため)。無ければ uiState。
  getUiState?: () => GridUiState;
  headerHeight: number;
  verticalScaleFactor: number;
  leftPaneTotalWidth: number;
  rightPaneTotalWidth: number;
  centerLeadingWidth: number;
  windowFirstRow: number;
  windowLastRow: number;
  physicalBodyHeight: number;
  // 追加(合計行 3A): 下端に固定する行(合計行)の高さ。末尾へのスクロール / 行を見せる位置に効きます。既定 0。
  footerHeight?: number;
  // 追加(段階 2 の確かめ直し N4-1): ラベル行の縦スクロール固定の帯。行を上へ見せるときは帯の下に置きます。
  stickyTopInset?: StickyTopInset;
  // 追加(監査 M-05): 行高を実測するモード(auto-height 列 / 展開行)か。scrollToBottom() 直後の計測で総高が
  //   伸びたとき、末尾へ再補正するかの判定に使います(固定行高では総高が計測で変わらないため補正しない)。
  measuredRowHeights?: boolean;
  // 追加(Solid 版 段階 3-2): true のとき、update では末尾へ合わせ直さず(M-05)、settleBottomPin() で合わせ直します。
  //   Solid 版は args を DOM の束縛と同じ回(render effect)に渡すため、本体のスペーサーの高さがまだ前の値のときがあり、
  //   その場で合わせ直すとブラウザが前の高さで止めてしまいます。DOM を書き終えた後に settleBottomPin() を呼びます。
  //   省略 = false(React 版。update の中で合わせ直す = 今までどおり)。
  deferBottomPin?: boolean | undefined;
  // 追加(1.15.0 / ページ送り): ページ送りが効いているとき。rowModel は今のページだけ(番号はページの中)、fullRowModel は区切る前の
  //   行モデル(番号は全ページの通し番号 = ハンドルの行の番号)。hasNewRow は入力行を出しているか(最後のページの後ろ。通し番号は
  //   fullRowModel の行の数)。ハンドルの行の番号を受け取る / 返すメソッドは通し番号で、ほかのページの行を指したらページを替えます。
  //   applyServerSideCellEdits は serverSide の書き込み口の通し番号の版(下の applyServerSideCellEdits はページの中の番号)。
  pagination?:
    | {
        controller: PaginationController<T>;
        fullRowModel: RowModel<T>;
        hasNewRow: boolean;
        applyServerSideCellEdits?: GridApiArgs<T>['applyServerSideCellEdits'] | undefined;
      }
    | null
    | undefined;
  // scope='raw'(フィルター / ソート無視の全ソース行)の直接参照と、serverSide での 'raw' → 'view' フォールバック判定。
  rows: T[];
  isServerSide: boolean;
  // refreshServerSide() の委譲先(SSRM のソフトリフレッシュ)。
  serverSideRefresh: () => void;
  // 追加(監査 C-7): retryServerSideLoads() の委譲先(失敗ブロックだけの再取得)。
  serverSideRetryFailed: () => void;
  // 追加(1.14.0 / エージェントの道具の別視点のレビュー M-4): サーバーから読んでいる間か(getRowCounts の loading)。
  serverSideLoading?: (() => boolean) | undefined;
  // getInvalidCells / エクスポートの rowKey 解決(source index 基準)。
  resolvedRowKeyGetter: (row: T, sourceRowIndex: number) => GridRowKey;
  // exportCsv / getExportData の対象行フィルタ。
  isRowExportable: SpreadsheetGridProps<T>['isRowExportable'];
  // 追加(label-row ④): ラベル行のエクスポート設定(labelRow prop 由来。未指定 = ラベル行なし)。
  //   scope 'raw' でラベル行をデータ行として出さないための述語と、includeLabelRows 時の出力値。
  labelRowExport?:
    | {
        isLabelRow: (row: T, sourceIndex: number) => boolean;
        getLabel: (row: T) => string;
        exportText: ((row: T) => string | LabelExportLine) | undefined;
      }
    | undefined;
  // 追加(段階 2 N-4): 表示しているラベル行の view index(昇順。ラベル行が無ければ undefined)。getRowNumber が
  //   行番号の列と同じ番号(ラベル行を数えない)を返すのに使います。
  labelViewIndexes?: ArrayLike<number> | undefined;
  // 追加(合計行 3A): 合計行のエクスポート(includeTotalRow)の値と見出し(totalRow 無効時は undefined)。
  totalRowExport?: { cells: TotalRowCells; label: string } | undefined;
  // 追加(1.1.0 / 固定行): 固定行のエクスポート(includePinnedRows)の行(固定行が無効なら undefined)。
  //   変更(1.2.0 / RV3-要望): bottomAfterTotal = 下の固定行を合計行の下に置く(pinnedBottomRowsPlacement: 'belowTotal')。
  pinnedRowsExport?: { top: readonly T[]; bottom: readonly T[]; bottomAfterTotal?: boolean | undefined } | undefined;
  // 統合ツールパネル(openFilterManager / closeFilterManager の委譲先)。
  activeToolPanelTab: ToolPanelTab | null;
  openToolPanel: (tab: ToolPanelTab) => void;
  closeToolPanel: () => void;
  // 追加(F-2): セル内検索(openFind / closeFind / findNext / findPrev の委譲先)。
  find: {
    open: (query?: string) => void;
    close: () => void;
    next: () => void;
    prev: () => void;
    // 追加(1.12.0 / 検索と置換): 置換が使えるときだけ(find={{ replace: true }}・機能あり・clientSide・読み取り専用でない)。
    //   無ければ openFind({ replace: true }) は検索だけを開き、replaceNext / replaceAll は何もしない。
    replace?:
      | {
          open: (withReplace: boolean, query?: string) => void;
          replaceCurrent: (text?: string) => GridFindReplaceResult;
          replaceAll: (text?: string) => Promise<GridFindReplaceResult>;
        }
      | undefined;
  };
  // 追加(1.9.0 / ツリーデータ): ツリーデータのときだけ(無ければ木のメソッドは何もしない)。
  treeData?: GridApiTreeData<T> | undefined;
  // 追加(1.8.0 / 変更の追跡): 控え(エンジンの changeTracker)と、効いているか(trackChanges && clientSide && rowKeyGetter
  //   && 機能あり)。省略 = 効いていない。
  changeTracker?: ChangeTracker<T> | undefined;
  changeTrackingActive?: boolean | undefined;
  // 追加(1.13.0 / 差分の表示): baseline と比べているか(goToNextChange / goToPrevChange が動く)と、削除の行に動いたときの
  //   目印(view スライスの changeNavRowKey へ書く。null で消す)。
  diffActive?: boolean | undefined;
  setChangeNavRow?: ((rowKey: GridRowKey | null) => void) | undefined;
  // 追加(1.13.0 の実アプリでの点検 RD4-02): 回った先の読み上げ(シェルが文字にして aria-live へ)。position は 1 から。
  announceChangeNav?: ((target: ChangeTarget, position: number, total: number) => void) | undefined;
  // undo / redo(history controller)。
  undoRows: () => void;
  // 追加(段階 2 DU-21): applyRows の委譲先(履歴に積んでから onRowsChange。onRowsChange 未指定 / serverSide は undefined)。
  //   1.1.0(AP-14)から関数の形と undoable: false(履歴を消さず積みもしない)。
  applyRowsChange?:
    | ((nextRows: T[] | ((prev: T[]) => T[]), options?: GridApplyRowsOptions) => void)
    | undefined;
  // 追加(1.14.0 / setCellValues): 書いてよいセルか(貼り付けと同じ = グリッドの readOnly・列・canEditCell。readOnly は上の
  //   readOnly)と、serverSide の書き込み口(dataSource.updateRows があるときだけ)。
  canEditCell?: SpreadsheetGridProps<T>['canEditCell'] | undefined;
  applyServerSideCellEdits?:
    | ((edits: ServerSideCellEditInput<T>[], onSettled?: (saved: boolean) => void) => number)
    | undefined;
  redoRows: () => void;
  canUndoRows: () => boolean;
  canRedoRows: () => boolean;
  clearUndoHistory: () => void;
  // 展開行 API の有効判定 / 展開可否ガード / rowKey → view index のキャッシュ(SSRM の query 変化で差し替わる)。
  detailRowEnabled: boolean;
  detailIsExpandable: DetailRowOptions<T>['isExpandable'];
  detailIndexCacheRef: ReadonlyRef<DetailIndexCache>;
  // moveRow の委譲先。
  moveRowByKey: (rowKey: GridRowKey, toIndex: number) => void;
  // 行選択のコミット(rowSelectionCommands。controlled では onChange のみ)。
  commitRowSelection: (next: RowSelectionState) => void;
  // 追加(1.0.2 / H-07): onRowSelectionChange を呼んでいる間の新しい選択(rowSelectionCommands)。省略 = 常に store の値。
  pendingRowSelection?: () => RowSelectionState | null;
  // 命令的 API 由来のスクロール(位置が実際に変わるもの)を通知します(scroll イベントの source 判定用)。
  //   変更(1.0.1 の確かめ直し G): 印を前の状態へ戻す関数を返せます(位置が変わらず scroll イベントが来ないとき用)。
  markApiScroll: () => (() => void) | void;
};

// 追加(1.9.0 / ツリーデータ): ハンドルとエクスポートが読むツリーデータの段と操作です(シェルが行パイプラインから渡す)。
export type GridApiTreeData<T> = {
  // 今の段(描画した木)。
  stage: TreeStageResolution<T>;
  // 木の列の key(エクスポートの字下げ)。
  columnKey: string;
  // 今の絞り込みの条件の文字列(開閉の action に入れる)。
  filterSignature: string | null;
  // 閉じている親のキー(getState。store の今の開閉で求める)。
  getClosedRowKeys: (treeOpen: GridTreeOpenState | undefined) => GridRowKey[] | null;
  // 全部開いた表示の順(エクスポート / 検索)。
  getAllOpenDisplay: () => TreeDisplay<T> | null;
  // 開閉の状態から行の開閉を答える関数(store の今の開閉で読む。描いた段の display.open は同じ act の中の開閉の後や、
  //   閉じた親の中の行では今と違うため。TDA-1 / TDA-4)。省略可(無ければ描いた段の display.open)。
  getOpenResolver?: ((treeOpen: GridTreeOpenState | undefined) => ((index: number) => boolean) | null) | undefined;
  // 開閉を知らせる(onTreeRowOpenChange。passive で呼ぶ)。
  notifyOpenChange: (rowKey: GridRowKey, open: boolean) => void;
};

export type GridApi<T> = {
  update: (args: GridApiArgs<T>) => void;
  // 公開ハンドル(参照安定)。
  handle: SpreadsheetGridHandle<T>;
  // 論理 scrollTop を物理へ戻してスクロールコンテナへ適用(横は圧縮対象外で物理 = 論理)。null は現状維持。
  //   align は行を合わせた位置(下端に合わせたときは物理位置を切り上げる。BR-5)。
  applyScroll: (logicalTop: number | null, left: number | null, align?: ScrollAlign) => void;
  verticalTargetFor: (viewRowIndex: number, align: ScrollAlign) => number | null;
  horizontalTargetFor: (colIndex: number, align: ScrollAlign) => number | null;
  scrollToCellInternal: (viewRowIndex: number, colIndex: number, align: ScrollAlign) => void;
  // 追加(Solid 版 段階 3-2): deferBottomPin のときの末尾への合わせ直し(M-05)。最後の update から総高が変わっていて、
  //   末尾固定中なら末尾へ合わせ直します。変わっていなければ何もしません。
  settleBottomPin: () => void;
  // 追加(1.9.0 の点検 T5-04): revealRow で親を開いた後のスクロール / セルの選択(開いた後の行を描いた後)。deferBottomPin のときに
  //   呼び出し側が呼びます(それ以外は update の中)。
  flushPendingReveal: () => void;
  // 追加(1.9.0 / ツリーデータ): 行の親を開き(閉じた中なら)、そのセルを選んで見える所へ(検索の移動)。
  // 変更(1.9.0 の実アプリの点検 T3-02 / T6-09): transient = 打っている途中の検索の移動。前の transient の移動で開いた親を、その後に
  //   開閉が変わっていなければ閉じ直します(新しい行の親は除く)。打ち終わりの結果の親だけが開いて残る。
  revealCell: (rowKey: GridRowKey, colIndex: number, transient?: boolean | undefined) => void;
  // 追加(1.18.0 / 右クリックの「上に / 下に行を挿入」): 足した行のセルを、行が変わった次の描画で選んで見える所へ(ページ送りなら
  //   そのページへ替える)。今の行モデルでは探しません(行のキーが行の番号の表では、足す前の別の行と同じキーになるため)。次の行モデルに
  //   無い(絞り込みで見えない・親が採らなかった)ときや 1 秒たったときは何もしません。
  revealAfterRowsChange: (rowKey: GridRowKey, colIndex: number) => void;
  // 追加(1.9.0): 木の列のセルのキー(Alt+Shift+↓ / ↑)の開閉。木の列のセルなら true(子が無い行でもキーを使う)。
  toggleTreeCell: (cell: { row: number; col: number }, open: boolean) => boolean;
  // 追加(1.3.0 / S4-22): グリッドを外したとき(アンマウント。React は useControllerLifecycle、Solid は connectController が
  //   呼ぶ)。次の update でつなぎ直します(React の StrictMode の二重マウント)。
  dispose: () => void;
};

// 追加(1.3.0 / S4-22): 読むだけのメソッド(外したグリッドのハンドルでも、外したときの値を返す)。ほかは状態を変えるメソッド。
const READ_HANDLE_METHOD = /^(get|is|can|export|download)/;


// 追加(監査 M-05): scrollToBottom() 後に末尾へ再補正し続ける最大時間(ms)。
const BOTTOM_PIN_MS = 1000;

// 変更(差し込み式 段階 2): エクスポート(exportCsv / downloadCsv / getExportData)は機能セットの export から
//   (engine/exportCommands)。無ければ代役(空を返す)。
// 追加(1.16.0 の実アプリの点検 CS2-02): 結合に隠れたセルは結合の左上へ(描いた結合の表で。結合が無ければそのまま)。
const toSpanAnchor = <T,>(s: { cellSpans?: CellSpanController<T> | undefined }, cell: CellCoord): CellCoord => {
  const span = s.cellSpans?.current().getSpan(cell.row, cell.col) ?? null;
  return span === null || (span.top === cell.row && span.left === cell.col) ? cell : { row: span.top, col: span.left };
};

export const createGridApi = <T,>(
  features: Pick<GridCoreFeatures, 'export' | 'grouping' | 'treeData' | 'diffView' | 'multiRangeSelection'> = {},
  // 追加(1.14.0 / 別視点のレビュー M-4): serverSide の条件の変化を debounce で待っている間か(エンジンの serverSideQueryStore)。
  isServerSideQueryPending: () => boolean = () => false,
): GridApi<T> => {
  let args: GridApiArgs<T> | null = null;
  // 追加(1.3.0 / Solid 版の品質の段 2 S4-22): 外したグリッドのハンドルか(dispose の後。React の ref.current は null になるが、
  //   ハンドルを変数に持っていると呼べる。Solid の `let grid!` + `ref={grid}` など)。状態を変えるメソッドは何もせず(開発時に
  //   1 回知らせる)、読むメソッドは外したときの値を返します(onCleanup で getState() を保存する書き方のため)。これまでは外した
  //   グリッドが持っていた古い行で applyRows / undo が親の行を上書きし、startEditing は true を返していた。
  let detached = false;
  // 追加(1.8.0): 変更の追跡のメソッドの警告を出したメソッド(グリッドごとに 1 回)。
  const warnedChangeTrackingMethods = new Set<string>();
  let detachedWarned = false;
  // 追加(別視点のレビュー): applyState で onColumnsChange に渡した列(次のレンダーで columns に入るまでの間、getState() と
  //   続けて呼んだ applyState はこちらを今の列として読む)。update(次のレンダー)で外します。
  let pendingColumns: { base: GridColumn<T>[]; next: GridColumn<T>[] } | null = null;
  const currentColumns = (s: GridApiArgs<T>): GridColumn<T>[] =>
    pendingColumns !== null && pendingColumns.base === s.columns ? pendingColumns.next : s.columns;
  const exportCommands = (features.export?.createExportCommands ?? createInertExportCommands)<T>(
    () => args,
    features.grouping,
    features.multiRangeSelection,
  );
  // 追加(1.9.0 / ツリーデータ): revealRow で開いた後、次の描画でその行までスクロールする(開いた直後は行の数がまだ前のまま)。
  //   colIndex があればそのセルを選ぶ(検索の移動)。
  let pendingReveal: { rowKey: GridRowKey; colIndex: number | null } | null = null;
  // 追加(1.9.0 の実アプリの点検 T6-07): まだ無いキーの revealRow。行が変わった次の描画で 1 度だけやり直します(applyRows や
  //   setRows の直後に同じ処理で呼ぶと、新しい行がまだ描かれておらず何もしなかった)。1 秒たったら捨てます。
  let unknownReveal: { rowKey: GridRowKey; colIndex: number | null; rowModel: RowModel<T>; until: number } | null = null;
  const UNKNOWN_REVEAL_MS = 1000;
  // 追加(1.9.0 の点検 T3-02 / T6-09): 打っている途中の検索の移動で開いた親と、開いた直後の開閉の状態。
  let transientOpened: { keys: GridRowKey[]; state: GridTreeOpenState | undefined } | null = null;
  const warnedTreeMethods = new Set<string>();
  const warnTreeMethod = (name: string) => {
    if (process.env.NODE_ENV === 'production' || warnedTreeMethods.has(name)) {
      return;
    }
    warnedTreeMethods.add(name);
    console.warn(
      `[spreadsheet-grid] ${name}: ツリーデータが効いていません(treeData と rowKeyGetter が要り、clientSide だけです。` +
        '/lite では treeData: treeDataFeature を組み込みます)。\n' +
        `[spreadsheet-grid] ${name}: tree data is not active (it needs treeData and rowKeyGetter, works only on the client side, ` +
        'and needs treeData: treeDataFeature in /lite).',
    );
  };
  // 行の開閉を答える関数(store の今の開閉で。同じ act の中で閉じた直後も今の状態で読む。TDA-1)。
  const resolveTreeOpen = (s: GridApiArgs<T>, tree: GridApiTreeData<T>): ((index: number) => boolean) => {
    const resolver = tree.getOpenResolver?.(currentUi(s).treeOpen);
    if (resolver) {
      return resolver;
    }
    const open = tree.stage.display.open;
    return (index) => open[index] === 1;
  };
  // 子のある行の開閉(行のキーの並び。見せる子が無い行・無いキー・今と同じ開閉の行は外す)。
  const setTreeRowsOpen = (rowKeys: readonly GridRowKey[], open: boolean): GridRowKey[] => {
    const s = args;
    const tree = s?.treeData;
    if (!s || !tree) {
      return [];
    }
    const { structure, layout } = tree.stage;
    // 今の開閉と同じになる行は外します(開いている行をまた開いても知らせない。TDA-4)。
    const isOpen = resolveTreeOpen(s, tree);
    const targets = rowKeys.filter((key) => {
      const index = structure.keyToIndex.get(key);
      return index !== undefined && layout.childStart[index + 1] > layout.childStart[index] && isOpen(index) !== open;
    });
    if (targets.length === 0) {
      return [];
    }
    const before = currentUi(s).treeOpen;
    s.dispatch(gridActions.setTreeRowsOpen(targets, open, tree.filterSignature));
    if (currentUi(s).treeOpen === before) {
      return [];
    }
    return targets;
  };
  const deferUnknownReveal = (rowKey: GridRowKey, colIndex: number | null) => {
    const s = args;
    if (s) {
      unknownReveal = { rowKey, colIndex, rowModel: s.rowModel, until: Date.now() + UNKNOWN_REVEAL_MS };
    }
  };
  // ── 追加(1.15.0 / ページ送り)──
  //   ハンドルの行の番号は全ページの通し番号です(ページの中の番号 + 今のページの先頭の行)。ほかのページの行を指したらページを替え、
  //   スクロールやセルの選択は替えたページを描いた後(次の update)にします。
  const paged = (s: GridApiArgs<T>) =>
    s.pagination && s.pagination.controller.currentWindow() !== null ? s.pagination : null;
  // 区切る前の行モデル(ページ送りが無ければ rowModel)。
  const fullModel = (s: GridApiArgs<T>): RowModel<T> => paged(s)?.fullRowModel ?? s.rowModel;
  // 通し番号で数えた行の数(入力行を含む)。
  const fullRowCount = (s: GridApiArgs<T>): number => {
    const p = paged(s);
    return p ? p.fullRowModel.getRowCount() + (p.hasNewRow ? 1 : 0) : s.viewRowCount;
  };
  // ページの中の番号 → 通し番号。
  const absoluteRow = (s: GridApiArgs<T>, row: number): number => paged(s)?.controller.toAbsolute(row) ?? row;
  // 通し番号 → ページの中の番号(ほかのページならページを替える。switched = 替えた)。
  const localRow = (s: GridApiArgs<T>, row: number): { row: number; switched: boolean } => {
    const p = paged(s);
    if (!p) {
      return { row, switched: false };
    }
    const before = p.controller.currentWindow()?.firstRow;
    const local = p.controller.reveal(row);
    return { row: local, switched: p.controller.currentWindow()?.firstRow !== before };
  };
  // ページを替えた後、そのページを描いてからすること(start = 替えたページの先頭の行)。
  let afterPage: { start: number; run: () => void } | null = null;
  const runAfterPage = (s: GridApiArgs<T>, run: () => void) => {
    afterPage = { start: paged(s)?.controller.currentWindow()?.firstRow ?? 0, run };
  };
  const flushAfterPage = () => {
    const s = args;
    const pending = afterPage;
    if (!s || pending === null) {
      return;
    }
    if ((s.rowModel.pageStart ?? 0) !== pending.start) {
      // 変更(1.15.0 のレビュー): 描く前にほかのページへ替えた(ページ送りのボタン・setPage)なら、やめます(後でそのページへ戻った
      //   ときに、前のスクロールや編集の開始が動いていた)。
      if ((paged(s)?.controller.currentWindow()?.firstRow ?? 0) !== pending.start) {
        afterPage = null;
      }
      return;
    }
    afterPage = null;
    pending.run();
  };
  // 今のページを描いていればすぐ、ページを替えたら描いた後に(新しい命令は待っている前の命令をやめる)。
  const onPage = (s: GridApiArgs<T>, switched: boolean, run: () => void) => {
    if (switched) {
      runAfterPage(s, run);
      return;
    }
    afterPage = null;
    run();
  };

  // ページの中の番号のセルを 1 セル選びます(クリックと同じ)。scroll = 見える所へ。ページを替えた後は描いてから見える所へ(替えた
  //   ページはスクロールの位置が前のページのままなので、頼まれなくても見せる)。
  const selectCellOnPage = (s: GridApiArgs<T>, row: number, col: number, scroll: boolean, switched = false) => {
    const cell = { row, col };
    s.dispatch(gridActions.startSelection(cell));
    s.dispatch(gridActions.endSelection());
    if (scroll || switched) {
      onPage(s, switched, () => scrollToCellInternal(row, col, 'auto'));
    }
  };
  // 通し番号のセル → ページの中の番号(行の数で寄せ、ラベル行は step の向きのデータ行へ。ほかのページならページを替える)。
  const locateCell = (s: GridApiArgs<T>, cell: CellCoord, step: 1 | -1 = 1) => {
    const clamped = clampCellCoord(cell);
    const absolute = toDataRow(s, clamped.row, step, fullModel(s), fullRowCount(s));
    const located = localRow(s, absolute);
    return { row: located.row, col: clamped.col, absolute, switched: located.switched };
  };

  const flushPendingReveal = () => {
    const s = args;
    flushAfterPage();
    const target = pendingReveal;
    if (!s || target === null) {
      return;
    }
    pendingReveal = null;
    const found = findViewRowIndexByKey(fullModel(s), target.rowKey, new Map());
    if (found < 0) {
      deferUnknownReveal(target.rowKey, target.colIndex);
      return;
    }
    // 追加(1.15.0 / ページ送り): ほかのページの行ならページを替え、そのページを描いた後にもう一度。
    const located = localRow(s, found);
    if (located.switched) {
      pendingReveal = target;
      return;
    }
    const viewIndex = located.row;
    // 追加(1.13.0 の実アプリでの点検 RD4-06): 差分の表示の削除の行はセルを選べないので、見える所へ動かして行に目印を付けるだけ
    //   にします(変更を回って着いたときと同じ)。これまでは次の行のセルを選び、そのまま打つと別の行を書き換えていた。
    if (s.rowModel.getRemovedRow?.(viewIndex) !== undefined) {
      applyScroll(verticalTargetFor(viewIndex, 'auto'), null, 'auto');
      s.setChangeNavRow?.(target.rowKey);
      return;
    }
    if (target.colIndex !== null) {
      selectCellOnPage(s, viewIndex, target.colIndex, true);
      return;
    }
    const align = 'auto';
    applyScroll(verticalTargetFor(viewIndex, align), null, align);
  };
  // 行モデルが変わった後に、無かったキーの行をもう一度探して見せる(revealAfterRowsChange・ツリーの revealRow)。
  const retryUnknownReveal = () => {
    const s = args;
    const retry = unknownReveal;
    if (!s || retry === null || retry.rowModel === s.rowModel) {
      return;
    }
    unknownReveal = null;
    if (Date.now() <= retry.until) {
      reveal(retry.rowKey, retry.colIndex);
      // やり直しでも無いキーなら、もう待たない(reveal の中で控え直したもの。TS は reveal の中の代入を追わない)。
      const again = unknownReveal as typeof retry | null;
      if (again !== null && again.rowKey === retry.rowKey && again.rowModel === s.rowModel) {
        unknownReveal = null;
      }
    }
  };
  // 親を開いて(閉じた中なら)その行(colIndex があればそのセルを選ぶ)を見える所へ。開いたときは次の描画で。
  //   ツリーデータでない表でも、見えている行ならスクロールします。絞り込みで外れた行・無いキーでは何もしません。
  const reveal = (rowKey: GridRowKey, colIndex: number | null): GridRowKey[] => {
    const s = args;
    if (!s) {
      return [];
    }
    const tree = s.treeData;
    if (tree && features.treeData) {
      const index = tree.stage.structure.keyToIndex.get(rowKey);
      if (index === undefined) {
        deferUnknownReveal(rowKey, colIndex);
        return [];
      }
      if (tree.stage.visibility.included !== null && tree.stage.visibility.included[index] !== 1) {
        return [];
      }
      // 上の親から順に開きます(知らせる順も上から)。閉じているかは store の今の開閉で決めます(同じ act の中で閉じた
      //   直後でも開く。閉じた親の中の開いている親は開かない = 知らせない。TDA-1 / TDA-4)。
      const isOpen = resolveTreeOpen(s, tree);
      const closedAncestors = features.treeData
        .collectTreeAncestors(tree.stage.structure, index)
        .reverse()
        .filter((ancestor) => !isOpen(ancestor))
        .map((ancestor) => tree.stage.structure.keys[ancestor]);
      const opened = setTreeRowsOpen(closedAncestors, true);
      for (const key of opened) {
        tree.notifyOpenChange(key, true);
      }
      if (opened.length > 0) {
        pendingReveal = { rowKey, colIndex };
        return opened;
      }
    }
    // 追加(1.14.0 / エージェントの道具の別視点のレビュー M-1): 行グルーピングの閉じたグループの中の行は、そのグループ(と上の
    //   グループ)を開いてから見せます(エクスポートと read_rows は閉じたグループの中の行も出すので、そのキーで来る)。
    if (s.groupTree && currentUi(s).collapsedGroupKeys.size > 0 && findViewRowIndexByKey(fullModel(s), rowKey, new Map()) < 0) {
      const sourceIndex = s.rows.findIndex((row, index) => s.resolvedRowKeyGetter(row, index) === rowKey);
      const collapsed = currentUi(s).collapsedGroupKeys;
      const closed = sourceIndex < 0 ? [] : findGroupKeyPath(s.groupTree, sourceIndex).filter((key) => collapsed.has(key));
      if (closed.length > 0) {
        const next = new Set(collapsed);
        for (const key of closed) {
          next.delete(key);
        }
        s.dispatch(gridActions.setCollapsedGroupKeys(next));
        pendingReveal = { rowKey, colIndex };
        return [];
      }
    }
    pendingReveal = { rowKey, colIndex };
    flushPendingReveal();
    return [];
  };
  // 追加(監査 M-05): 行高を実測するモードでは、scrollToBottom() で末尾へ飛んだ直後に新しく描画された行が
  //   計測されて総高が伸び、1 回では末尾に届きませんでした。呼び出し直後の BOTTOM_PIN_MS の間だけ「末尾固定」を
  //   覚えておき、update で総高が変わったら末尾へ合わせ直します。ユーザーが上へスクロールしたら(scrollTop が
  //   固定時より小さくなったら)即座にやめます。
  let bottomPin: { pinnedTop: number; until: number } | null = null;
  // 追加(Solid 版 段階 3-2): 合わせ直していない総高の変化があるか(update で立て、settleBottomPin で下ろす)。
  let bottomPinHeightChanged = false;

  // 命令的 API 由来のスクロール適用。スクロール可能範囲へクランプし、クランプ後の位置が現在と実際に変わるときだけ
  //   markApiScroll を呼びます。
  const applyApiScroll = (
    el: HTMLElement,
    target: { top: number; left: number },
    behavior: 'auto' | 'smooth' = 'auto',
  ) => {
    const maxTop = Math.max(el.scrollHeight - el.clientHeight, 0);
    const maxLeft = Math.max(el.scrollWidth - el.clientWidth, 0);
    const top = Math.min(Math.max(target.top, 0), maxTop);
    const left = Math.min(Math.max(target.left, 0), maxLeft);
    const beforeTop = el.scrollTop;
    const beforeLeft = el.scrollLeft;
    const restoreMark =
      Math.round(top) !== Math.round(beforeTop) || Math.round(left) !== Math.round(beforeLeft)
        ? args?.markApiScroll()
        : undefined;
    el.scrollTo({ top, left, behavior });
    // 追加(1.0.1 の確かめ直し G): ブラウザが範囲へ収めた結果、位置が変わらなかったときは scroll イベントが来ないので
    //   印を戻します(縮めたスクロールの末尾は見える高さの小数で上限が 1px ずれ、末尾にいるときの scrollToBottom() で
    //   印だけが残り、次のホイールが 'api' で届いていた。1.0.0 から)。smooth(引数か CSS)はまだ動いていないだけなので戻しません。
    if (
      restoreMark &&
      behavior === 'auto' &&
      el.scrollTop === beforeTop &&
      el.scrollLeft === beforeLeft &&
      getComputedStyle(el).scrollBehavior !== 'smooth'
    ) {
      restoreMark();
    }
  };

  const applyScroll: GridApi<T>['applyScroll'] = (logicalTop, left, align) => {
    const el = args?.scrollContainerRef.current ?? null;
    const s = args;
    if (!el || !s) {
      return;
    }
    // 変更(BR-5 2026-10-28): 目標が今の論理位置そのもの(見えている行への 'auto' など)なら物理位置をそのまま使います
    //   (物理へ戻した値は浮動小数の誤差で前後にずれることがあり、WebKit は小数を切り捨てるので 1px 上へ動いていた)。
    //   null(現状維持)も今の論理位置として扱います。
    const current = physicalToLogicalScrollTop(el.scrollTop, s.verticalScaleFactor);
    const target = logicalTop ?? current;
    const top = target === current ? el.scrollTop : logicalToPhysicalScrollTop(target, s.verticalScaleFactor);
    applyApiScroll(el, {
      //   行を下端に合わせるとき('end'、または 'auto' で下へ動かすとき)は物理位置を切り上げます。行の位置を縮めて
      //   持つモードでは物理位置が小数になり、WebKit はスクロール位置の小数を切り捨てるため、最後の行が合計行の下に
      //   2px 隠れていました。'auto' の向きは論理位置で比べます。
      top: align === 'end' || (align === 'auto' && target > current) ? Math.ceil(top) : top,
      left: left === null ? el.scrollLeft : left,
    });
  };

  // 縦の scroll target(論理)。範囲外 index はクランプ。
  const verticalTargetFor: GridApi<T>['verticalTargetFor'] = (viewRowIndex, align) => {
    const el = args?.scrollContainerRef.current ?? null;
    const s = args;
    if (!el || !s || s.viewRowCount === 0) {
      return null;
    }
    const clamped = Math.min(Math.max(viewRowIndex, 0), s.viewRowCount - 1);
    return computeVerticalScrollTarget({
      rowTop: s.rowMetrics.rowTop(clamped),
      // 帯を含まないセル行の高さ(展開行なしでは rowsHeight と一致)。
      rowHeight: s.rowMetrics.cellHeight(clamped),
      headerHeight: s.headerHeight,
      // 変更(合計行 3A): 下端の合計行に隠れる分を除いた高さ。
      viewportHeight: el.clientHeight - (s.footerHeight ?? 0),
      currentScrollTop: physicalToLogicalScrollTop(el.scrollTop, s.verticalScaleFactor),
      align,
      stickyTopInset: s.stickyTopInset,
    });
  };

  // 横の scroll target(物理 = 論理)。中央ペインの列のみ対象(固定列は常に可視)。
  const horizontalTargetFor: GridApi<T>['horizontalTargetFor'] = (colIndex, align) => {
    const el = args?.scrollContainerRef.current ?? null;
    const s = args;
    if (!el || !s) {
      return null;
    }
    const single = computeSinglePaneColumnExtent(s.paneLayout, colIndex);
    if (!single || single.pane !== 'center') {
      return null;
    }
    return computeHorizontalScrollTarget({
      cellLeft: s.leftPaneTotalWidth + s.centerLeadingWidth + single.extent.start,
      cellWidth: single.extent.width,
      leftPaneWidth: s.leftPaneTotalWidth,
      rightPaneWidth: s.rightPaneTotalWidth,
      viewportWidth: el.clientWidth,
      currentScrollLeft: el.scrollLeft,
      align,
    });
  };

  const scrollToCellInternal: GridApi<T>['scrollToCellInternal'] = (viewRowIndex, colIndex, align) => {
    applyScroll(verticalTargetFor(viewRowIndex, align), horizontalTargetFor(colIndex, align), align);
  };

  // 追加(audit B-05): 選択 / アクティブセル API の入力をビュー座標内へクランプします(行は viewRowCount、
  //   列は orderedColumns.length 基準。0 行 / 0 列なら 0)。
  // 追加(英語対応の確かめ直し): セルが 1 つも無い(0 行 / 0 列)か。0 行のときに selectRange / selectCell / setActiveCell を
  //   呼ぶと、クランプで無い 1 行目が選ばれ(バーに「F1」「1 セル」)、getSelection() が存在しない行を返していた。
  const hasNoCells = (s: GridApiArgs<T>) => fullRowCount(s) <= 0 || s.orderedColumns.length === 0;

  // 変更(1.15.0 / ページ送り): 行は通し番号の行の数で寄せます(ページ送りが無ければ viewRowCount と同じ)。
  const clampCellCoord = (cell: CellCoord): CellCoord => {
    const s = args;
    if (!s) {
      return cell;
    }
    return {
      row: Math.min(Math.max(cell.row, 0), Math.max(fullRowCount(s) - 1, 0)),
      col: Math.min(Math.max(cell.col, 0), Math.max(s.orderedColumns.length - 1, 0)),
    };
  };

  // 追加(段階 2 の確かめ直し N2-1): 選択 / アクティブセルの API でラベル行(セルを持たない)を指したときの行です。step の向き
  //   (既定は下)のデータ行、無ければ逆の向きのデータ行へ寄せます(すべてラベル行ならそのまま)。これまではアクティブセルの枠が
  //   ラベル行に乗り、バーの番地は次のデータ行の番号で、↓ を押しても同じ番地のままでした。
  // 変更(1.15.0 / ページ送り): model / count を渡すと、その行モデルの番号で寄せます(ハンドルの通し番号は区切る前の行モデルで)。
  const toDataRow = (
    s: GridApiArgs<T>,
    row: number,
    step: 1 | -1 = 1,
    model: RowModel<T> = s.rowModel,
    count: number = s.viewRowCount,
  ): number => {
    const isLabel = (index: number) => model.getLabelRow?.(index) !== undefined;
    if (!isLabel(row)) {
      return row;
    }
    for (const direction of [step, -step]) {
      for (let index = row + direction; index >= 0 && index < count; index += direction) {
        if (!isLabel(index)) {
          return index;
        }
      }
    }
    return row;
  };

  // 追加(作り直しの確認 N-3): store の今の UI 状態(無ければ描画のときの値)。
  const currentUi = (s: GridApiArgs<T>): GridUiState => s.getUiState?.() ?? s.uiState;
  // 追加(1.0.2 / H-07): 行選択の読み取りは、onRowSelectionChange の中なら新しい選択を返します。
  const currentRowSelection = (s: GridApiArgs<T>): RowSelectionState =>
    s.pendingRowSelection?.() ?? currentUi(s).rowSelection;

  // 追加(1.13.0 / 差分の表示): 変更を回る。直前に回った所(行のキーと列のキー。行の所は列が null)と、そのときのアクティブセル
  //   (アクティブセルがそのままなら、次はその所から。動かしていれば今のアクティブセルから)。
  let changeCursor: { rowKey: GridRowKey; columnKey: string | null; active: CellCoord | null } | null = null;
  const warnedDiffMethods = new Set<string>();
  const goToChange = (direction: 1 | -1): boolean => {
    const s = args;
    const collect = features.diffView?.collectChangeTargets;
    if (!s?.diffActive || !s.changeTracker || !collect) {
      warnDiffInactive(warnedDiffMethods, direction === 1 ? 'goToNextChange' : 'goToPrevChange');
      return false;
    }
    if (detached) {
      return false;
    }
    const tracker = s.changeTracker;
    // 変更(1.15.0 / ページ送り): 変更は全ページから探します(番号は通し番号。ほかのページの変更ならページを替える)。
    const model = fullModel(s);
    const targets = collect(model, s.orderedColumns, tracker);
    if (targets.length === 0) {
      return false;
    }
    const localActive = currentUi(s).activeCell;
    const active = localActive === null ? null : { row: absoluteRow(s, localActive.row), col: localActive.col };
    let from: { row: number; col: number } | null = null;
    const cursor = changeCursor;
    const sameActive =
      cursor !== null &&
      (cursor.active === null ? active === null : active !== null && active.row === cursor.active.row && active.col === cursor.active.col);
    if (cursor !== null && sameActive) {
      const row = findViewRowIndexByKey(model, cursor.rowKey, new Map());
      if (row >= 0) {
        from = {
          row,
          col: cursor.columnKey === null ? -1 : s.orderedColumns.findIndex((column) => column.key === cursor.columnKey),
        };
      }
    }
    if (from === null && active !== null) {
      // 追加の行の中のセルにいるときは、その行(列 -1)にいるとみなします(前へで同じ行に戻らない)。
      const key = model.getRow(active.row) != null ? model.getRowKey(active.row) : undefined;
      from = { row: active.row, col: key !== undefined && tracker.isAddedRow(key) ? -1 : active.col };
    }
    const index = resolveChangeTargetIndex(targets, from, direction);
    const target = targets[index];
    if (target === undefined) {
      return false;
    }
    const rowKey = model.getRowKey(target.row);
    const dataCol = resolveFirstDataColIndex(s.orderedColumns);
    const located = localRow(s, target.row);
    if (target.kind === 'removed') {
      // 削除の行にはアクティブセルを置かない(ラベル行と同じく読み飛ばす)。見える所へ動かし、行に目印を付けます。
      onPage(s, located.switched, () => scrollToCellInternal(located.row, active?.col ?? dataCol, 'auto'));
      s.setChangeNavRow?.(rowKey);
      changeCursor = { rowKey, columnKey: null, active: active === null ? null : { ...active } };
      s.announceChangeNav?.(target, index + 1, targets.length);
      return true;
    }
    const activeColIsData = active !== null && active.col >= dataCol && active.col < s.orderedColumns.length;
    const col = target.col >= 0 ? target.col : activeColIsData ? active.col : dataCol;
    s.setChangeNavRow?.(null);
    s.dispatch(gridActions.startSelection({ row: located.row, col }));
    s.dispatch(gridActions.endSelection());
    onPage(s, located.switched, () => scrollToCellInternal(located.row, col, 'auto'));
    changeCursor = {
      rowKey,
      columnKey: target.col >= 0 ? (s.orderedColumns[target.col]?.key ?? null) : null,
      active: { row: target.row, col },
    };
    s.focusGrid?.();
    s.announceChangeNav?.(target, index + 1, targets.length);
    return true;
  };

  // 追加(dogfood DU-03): getViewRowIndex の行キー → view index のキャッシュ(行モデルごと)。
  let rowKeyIndexCache: { model: RowModel<T> | null; map: Map<GridRowKey, number> } = { model: null, map: new Map() };

  // 追加(1.19.0 / 複数の範囲): ページの中の番号の範囲 → 通し番号の範囲(ページ送りが無ければそのまま)。
  const toAbsoluteSelection = (s: GridApiArgs<T>, selection: NonNullable<GridSelection>): NonNullable<GridSelection> => {
    if (!paged(s)) {
      return selection;
    }
    const offset = absoluteRow(s, 0);
    if (selection.type === 'cell') {
      const { start, end } = selection.range;
      return {
        type: 'cell',
        range: { start: { row: start.row + offset, col: start.col }, end: { row: end.row + offset, col: end.col } },
      };
    }
    if (selection.type === 'row') {
      return { ...selection, startRow: selection.startRow + offset, endRow: selection.endRow + offset };
    }
    return selection;
  };
  const warnedSelectRanges = new Set<string>();

  const handle: SpreadsheetGridHandle<T> = {
    // 変更(1.15.0 / ページ送り): 行は通し番号。ほかのページの行ならページを替え、描いてからスクロールします。
    scrollToRow: (viewRowIndex, scrollOptions) => {
      const s = args;
      if (!s) {
        return;
      }
      const align = scrollOptions?.align ?? 'auto';
      const located = localRow(s, viewRowIndex);
      onPage(s, located.switched, () => applyScroll(verticalTargetFor(located.row, align), null, align));
    },

    scrollToCell: (viewRowIndex, colIndex, scrollOptions) => {
      const s = args;
      if (!s) {
        return;
      }
      const align = scrollOptions?.align ?? 'auto';
      const located = localRow(s, viewRowIndex);
      onPage(s, located.switched, () => scrollToCellInternal(located.row, colIndex, align));
    },

    scrollToTop: () => {
      const el = args?.scrollContainerRef.current ?? null;
      if (el) {
        applyApiScroll(el, { top: 0, left: el.scrollLeft });
      }
    },

    scrollToBottom: () => {
      const el = args?.scrollContainerRef.current ?? null;
      const s = args;
      if (!el || !s) {
        return;
      }
      applyApiScroll(el, {
        top: Math.max(s.headerHeight + s.physicalBodyHeight + (s.footerHeight ?? 0) - el.clientHeight, 0),
        left: el.scrollLeft,
      });
      bottomPin = s.measuredRowHeights ? { pinnedTop: el.scrollTop, until: Date.now() + BOTTOM_PIN_MS } : null;
      // 追加(Solid 版 段階 3-2): 合わせ直すのは固定した後の総高の変化だけ(deferBottomPin のとき、固定する前の update で
      //   立てた印を持ち越さない。React 版は update の中で必ず下ろすので、ここではいつも false)。
      bottomPinHeightChanged = false;
    },

    // スクロール位置(px)の取得 / 設定。値は生の scrollTop / scrollLeft(onScroll と同一基準)。
    getScrollPosition: () => {
      const el = args?.scrollContainerRef.current ?? null;
      return el ? { top: el.scrollTop, left: el.scrollLeft } : null;
    },

    // 追加(1.2.0 / G-08 の続き): 縦のスクロールが末尾にあるか(未マウントは false)。
    isAtBottom: () => {
      const el = args?.scrollContainerRef.current ?? null;
      return el ? isScrolledToBottom(el) : false;
    },

    setScrollPosition: (position, scrollOptions) => {
      const el = args?.scrollContainerRef.current ?? null;
      if (!el) {
        return;
      }
      applyApiScroll(
        el,
        { top: position.top ?? el.scrollTop, left: position.left ?? el.scrollLeft },
        scrollOptions?.behavior ?? 'auto',
      );
    },

    getVisibleRowRange: () => {
      const s = args;
      if (!s || s.windowLastRow < s.windowFirstRow) {
        return null;
      }
      // 変更(1.15.0 / ページ送り): 通し番号(描いたページの先頭の行を足す)。
      const offset = s.rowModel.pageStart ?? 0;
      return { startIndex: s.windowFirstRow + offset, endIndex: s.windowLastRow + 1 + offset };
    },

    // 変更(作り直しの確認 N-3): 読み取りは store の今の値から(selectCell / setActiveCell / applyState の直後に
    //   読むと、次の描画まで 1 つ前の値を返していた)。下の選択・行選択・展開行の読み取りも同じです。
    // 変更(1.15.0 / ページ送り): 行は通し番号。
    getActiveCell: () => {
      const s = args;
      const cell = s ? currentUi(s).activeCell : null;
      return s && cell ? { row: absoluteRow(s, cell.row), col: cell.col } : null;
    },

    setActiveCell: (cell, cellOptions) => {
      const s = args;
      if (!s) {
        return;
      }
      // セルが無いときは無視します(クリアの null はそのまま)。
      if (cell && hasNoCells(s)) {
        return;
      }
      if (!cell) {
        s.dispatch(gridActions.activateCell(null));
        return;
      }
      // 変更(audit B-05): 範囲外 index はビュー座標内へクランプする(API_REFERENCE「範囲外 index は内部で
      //   クランプ / 無視する」との整合。旧実装は reducer へそのまま入り getActiveCell が範囲外を返していた)。
      // 変更(N2-1): ラベル行を指したら下のデータ行(無ければ上)へ寄せます。
      // 変更(1.15.0 / ページ送り): 行は通し番号。ほかのページならページを替えます(選択はそのセル 1 つ)。
      const located = locateCell(s, cell);
      const clamped = { row: located.row, col: located.col };
      // 追加(1.10.0 の別視点のレビュー RA-7): 入力行を指したときは選択も 1 セルに置き直します(範囲を選んでいる間は、
      //   アクティブセルだけを入力行へ送ると最後のデータの行へ寄せられていた。focusNewRow と同じ送り方)。
      const isNewRow = paged(s)
        ? paged(s)?.hasNewRow === true && located.absolute === fullModel(s).getRowCount()
        : clamped.row === s.rowModel.newRow?.index;
      if (isNewRow || located.switched) {
        s.dispatch(gridActions.startSelection(clamped));
        s.dispatch(gridActions.endSelection());
      }
      s.dispatch(gridActions.activateCell(clamped));
      if (cellOptions?.scrollIntoView || located.switched) {
        onPage(s, located.switched, () => scrollToCellInternal(clamped.row, clamped.col, 'auto'));
      }
    },

    // 変更(1.15.0 / ページ送り): 行は通し番号(選択は今のページの中だけ)。
    getSelection: () => {
      const s = args;
      const selection = s ? currentUi(s).selection : null;
      return !s || selection === null ? selection : toAbsoluteSelection(s, selection);
    },
    // 追加(1.19.0 / 複数の範囲): すべての範囲(足した順。最後が getSelection())。行は通し番号。
    getSelectionRanges: () => {
      const s = args;
      if (!s) {
        return [];
      }
      const ui = currentUi(s);
      if (ui.selection === null) {
        return [];
      }
      return [...(ui.extraSelections ?? []), ui.selection].map((range) => toAbsoluteSelection(s, range));
    },

    // ── フォーカス / 編集の開始(dogfood DU-02)──
    focus: () => {
      args?.focusGrid?.();
    },
    // 追加(1.18.0 / 画面で書けるメモ): アクティブセル(か渡したセル)のメモの画面を開きます(Shift+F2 と同じ)。開いたら true。
    //   メモを書ける表か、そのセルにメモがあるときだけ。編集中は開きません。ほかのページのセルはページを替えて描いてから開きます
    //   (そのときは true)。
    openCellNote: (viewRowIndex?: number, colIndex?: number) => {
      const s = args;
      if (!s || !s.openCellNote) {
        return false;
      }
      if ((viewRowIndex === undefined) !== (colIndex === undefined)) {
        return false;
      }
      const ui = currentUi(s);
      if (ui.editingCell !== null) {
        return false;
      }
      const target =
        viewRowIndex === undefined || colIndex === undefined
          ? ui.activeCell && { row: absoluteRow(s, ui.activeCell.row), col: ui.activeCell.col }
          : { row: viewRowIndex, col: colIndex };
      if (
        !target ||
        !Number.isInteger(target.row) ||
        !Number.isInteger(target.col) ||
        target.row < 0 ||
        target.row >= fullRowCount(s) ||
        target.col < 0 ||
        target.col >= s.orderedColumns.length
      ) {
        return false;
      }
      const located = localRow(s, target.row);
      const local = { row: located.row, col: target.col };
      // 追加(1.18.0 の点検 MN5-05 / MN4-08): 渡したセルがアクティブセルでなければ、開いたらアクティブセルをそのセルへ移します
      //   (遠くの行で開くと、閉じた後の表は前のアクティブセルの所へ戻り、キーもそこで効いていた。startEditing と同じ)。
      const moveActive = (latest: GridApiArgs<T>, cell: CellCoord) => {
        const active = currentUi(latest).activeCell;
        if (active !== null && active.row === cell.row && active.col === cell.col) {
          return;
        }
        latest.dispatch(gridActions.startSelection(cell));
        latest.dispatch(gridActions.endSelection());
      };
      if (located.switched) {
        runAfterPage(s, () => {
          const latest = args;
          if (!latest) {
            return;
          }
          const cell = toSpanAnchor(latest, local);
          if (latest.openCellNote?.(cell)) {
            moveActive(latest, cell);
          }
        });
        return true;
      }
      const cell = toSpanAnchor(s, local);
      if (!s.openCellNote(cell)) {
        return false;
      }
      moveActive(s, cell);
      return true;
    },
    startEditing: (viewRowIndex?: number, colIndex?: number) => {
      const s = args;
      if (!s || !s.startEditCell) {
        return false;
      }
      // 変更(別視点のレビュー): 片方だけ渡されたとき(型を外した呼び出し)は、アクティブセルを編集せずに false です。
      if ((viewRowIndex === undefined) !== (colIndex === undefined)) {
        return false;
      }
      const ui = currentUi(s);
      // 編集中は始めません(今の編集を確定も取消もせずに別のセルへ移らないため)。
      if (ui.editingCell !== null) {
        return false;
      }
      // 変更(1.15.0 / ページ送り): 行は通し番号。
      const target =
        viewRowIndex === undefined || colIndex === undefined
          ? ui.activeCell && { row: absoluteRow(s, ui.activeCell.row), col: ui.activeCell.col }
          : { row: viewRowIndex, col: colIndex };
      if (
        !target ||
        !Number.isInteger(target.row) ||
        !Number.isInteger(target.col) ||
        target.row < 0 ||
        target.row >= fullRowCount(s) ||
        target.col < 0 ||
        target.col >= s.orderedColumns.length
      ) {
        return false;
      }
      const p = paged(s);
      if (p) {
        // ほかのページのセルは、区切る前の行モデルで編集できるかを見てからページを替え、描いてから始めます。
        const start = s.startEditCell;
        const current = p.controller.currentWindow();
        const onOtherPage =
          current !== null && (target.row < current.firstRow || target.row >= current.firstRow + current.count);
        if (onOtherPage) {
          // 入力行(区切る前の行モデルの後ろ)は描いたページで見ます。
          const isNewRow = p.hasNewRow && target.row >= p.fullRowModel.getRowCount();
          if (!isNewRow && !(s.canStartEditCell?.(target, p.fullRowModel) ?? false)) {
            return false;
          }
          const located = localRow(s, target.row);
          const local = { row: located.row, col: target.col };
          selectCellOnPage(s, local.row, local.col, false);
          runAfterPage(s, () => {
            const latest = args;
            const cell = latest ? toSpanAnchor(latest, local) : local;
            if (latest?.startEditCell?.(cell)) {
              scrollToCellInternal(cell.row, cell.col, 'auto');
              latest.focusGrid?.();
            }
          });
          return true;
        }
        const local = toSpanAnchor(s, { row: target.row - (current?.firstRow ?? 0), col: target.col });
        if (!start(local)) {
          return false;
        }
        s.dispatch(gridActions.startSelection(local));
        s.dispatch(gridActions.endSelection());
        scrollToCellInternal(local.row, local.col, 'auto');
        s.focusGrid?.();
        return true;
      }
      // 変更(1.16.0 の実アプリの点検 CS2-02): 結合に隠れたセルは結合の左上を編集します(隠れたセルの値・編集できるかで始めて
      //   いた。横の結合では隠れた列の値が左上へ書かれた)。
      const cell = toSpanAnchor(s, target);
      if (!s.startEditCell(cell)) {
        return false;
      }
      // 始めたら、そのセルを単一選択にして見える位置へ(selectCell と同じ)、フォーカスもグリッドへ(エディタが受け取る)。
      s.dispatch(gridActions.startSelection(cell));
      s.dispatch(gridActions.endSelection());
      scrollToCellInternal(cell.row, cell.col, 'auto');
      s.focusGrid?.();
      return true;
    },

    // 追加(1.10.0 / 入力行): 入力行の最初の編集できるセルへ移り、見える位置へスクロールします(フォーカスもグリッドへ)。
    focusNewRow: () => {
      const s = args;
      const p = s ? paged(s) : null;
      // 追加(1.15.0 / ページ送り): 入力行は最後のページだけ。ほかのページにいたら最後のページへ替え、描いてから移ります。
      if (s && p && p.hasNewRow && s.rowModel.newRow === undefined) {
        const col = resolveFirstEditableColIndex(s.orderedColumns, s.readOnly);
        if (col < 0) {
          return false;
        }
        localRow(s, p.fullRowModel.getRowCount());
        runAfterPage(s, () => {
          handle.focusNewRow();
        });
        return true;
      }
      const entry = s?.rowModel.newRow;
      if (!s || !entry) {
        return false;
      }
      const col = resolveFirstEditableColIndex(s.orderedColumns, s.readOnly);
      if (col < 0) {
        return false;
      }
      const cell = { row: entry.index, col };
      s.dispatch(gridActions.startSelection(cell));
      s.dispatch(gridActions.endSelection());
      s.dispatch(gridActions.activateCell(cell));
      scrollToCellInternal(cell.row, cell.col, 'auto');
      s.focusGrid?.();
      return true;
    },

    // 追加(1.10.0 の実アプリの点検 E1-03): 入力行の下書きを今すぐ行にします(rows の末尾へ足して onRowsChange 1 回)。入力行を
    //   編集中なら、先にフォーカスをグリッドへ戻してエディタを確定させます(blur の確定が下書きへ書く)。
    commitNewRow: () => {
      const s = args;
      const entry = s?.rowModel.newRow;
      if (!s || !entry) {
        return false;
      }
      const editing = currentUi(s).editingCell;
      if (editing !== null && editing.row === entry.index) {
        s.focusGrid?.();
      }
      return entry.hasDraft() ? entry.commit() : false;
    },

    // ── 行キー / 列キーから位置(dogfood DU-03)──
    getViewRowIndex: (rowKey) => {
      const s = args;
      if (!s) {
        return -1;
      }
      // 行モデルが変わったら(並び / 絞り込み / データの変化)キャッシュを捨てます。
      // 変更(1.15.0 / ページ送り): 区切る前の行モデルで探します(通し番号)。
      const model = fullModel(s);
      if (rowKeyIndexCache.model !== model) {
        rowKeyIndexCache = { model, map: new Map() };
      }
      return findViewRowIndexByKey(model, rowKey, rowKeyIndexCache.map);
    },
    getColIndex: (columnKey) => args?.orderedColumns.findIndex((column) => column.key === columnKey) ?? -1,
    // 追加(段階 2 N-4): 行番号の列と同じ式(GridBodyLayer の rowNumber)。ラベル行のキーと表示に無い行は null。
    getRowNumber: (rowKey) => {
      const s = args;
      const viewIndex = handle.getViewRowIndex(rowKey);
      if (!s || viewIndex < 0 || fullModel(s).getLabelRow?.(viewIndex) !== undefined) {
        return null;
      }
      return s.labelViewIndexes ? resolveDataRowNumber(s.labelViewIndexes, viewIndex) : viewIndex + 1;
    },
    // 追加(1.14.0 / エージェントの道具): 表示位置 → 行キー(getViewRowIndex の逆)。グループ行・入力行・serverSide の読み込んで
    //   いない行・範囲外は null
    //   (別視点のレビュー L-2: グループ行と入力行は内部のキーを返していた)。
    // 変更(1.15.0 / ページ送り): 行は通し番号(区切る前の行モデルで)。
    getRowKey: (viewRowIndex) => {
      const s = args;
      if (!s || !Number.isInteger(viewRowIndex) || viewRowIndex < 0 || viewRowIndex >= fullRowCount(s)) {
        return null;
      }
      const model = fullModel(s);
      if (viewRowIndex >= model.getRowCount()) {
        return null;
      }
      if (model.newRow?.index === viewRowIndex || (!s.isServerSide && model.getSourceIndex(viewRowIndex) === undefined)) {
        return null;
      }
      // 追加(実アプリの点検 AT2-03): serverSide の読み込んでいない行は null(行のキーの代わりに位置の数を返していた)。
      if (s.isServerSide && model.getRow(viewRowIndex) == null && model.getLabelRow?.(viewRowIndex) === undefined) {
        return null;
      }
      return model.getRowKey(viewRowIndex) ?? null;
    },
    // 追加(1.14.0): 下部バーの「行 3 / 12」と同じ数(シェルの slotContext の件数と同じ式)。
    getRowCounts: () => {
      const s = args;
      if (!s) {
        return { shown: 0, total: 0, loading: false };
      }
      if (s.isServerSide) {
        // 追加(別視点のレビュー M-4): 条件を変えた後の取り直しを待つ間(debounce)とブロックの読み込み中は loading。
        const loading = isServerSideQueryPending() || (s.serverSideLoading?.() ?? false);
        // 変更(1.15.0 の実アプリの点検 PG6-01): ページ送りの表もサーバーの件数(今のページの行の数を返していた)。
        const count = paged(s)?.fullRowModel.getRowCount() ?? s.viewRowCount;
        return { shown: count, total: count, loading };
      }
      const labels = s.labelRowExport;
      let total = s.rows.length;
      if (labels) {
        for (let index = 0; index < s.rows.length; index += 1) {
          if (labels.isLabelRow(s.rows[index], index)) {
            total -= 1;
          }
        }
      }
      return { shown: s.leafRowCount, total, loading: false };
    },

    // ── 追加(1.15.0 / ページ送り)──
    //   ページ送りが無い(pagination を渡していない・機能が無い)ときは何もしません(getPageInfo は null)。
    //   編集中なら、先にフォーカスをグリッドへ戻してエディタを確定させます(ページを替えると編集を終えるので、打った値を残す)。
    setPage: (page) => {
      const s = args;
      if (!s?.pagination) {
        return;
      }
      if (currentUi(s).editingCell !== null) {
        s.focusGrid?.();
      }
      s.pagination.controller.setPage(page);
    },
    setPageSize: (pageSize) => {
      const s = args;
      if (!s?.pagination) {
        return;
      }
      if (currentUi(s).editingCell !== null) {
        s.focusGrid?.();
      }
      s.pagination.controller.setPageSize(pageSize);
    },
    getPageInfo: () => args?.pagination?.controller.getPageInfo() ?? null,

    selectCell: (viewRowIndex, colIndex, cellOptions) => {
      const s = args;
      if (!s || hasNoCells(s)) {
        return;
      }
      // 変更(N2-1): ラベル行を指したら下のデータ行(無ければ上)へ寄せます。
      // 変更(1.15.0 / ページ送り): 行は通し番号。ほかのページならページを替えます。
      const located = locateCell(s, { row: viewRowIndex, col: colIndex });
      // クリック相当: pointerdown(start)→ pointerup(end)。activeCell=cell / 単一セル選択 / dragState クリア。
      selectCellOnPage(s, located.row, located.col, cellOptions?.scrollIntoView ?? false, located.switched);
    },

    selectRange: (range, rangeOptions) => {
      const s = args;
      if (!s || hasNoCells(s)) {
        return;
      }
      let start = clampCellCoord(range.start);
      let end = clampCellCoord(range.end);
      // 追加(1.15.0 / ページ送り): 行は通し番号。範囲は起点のページの中だけです(ほかのページへはみ出した分は端へ寄せる)。
      //   起点がほかのページならページを替えます。
      let switched = false;
      let pageModel = s.rowModel;
      let pageRows = s.viewRowCount;
      const p = paged(s);
      if (p) {
        const startAbs = toDataRow(s, start.row, end.row < start.row ? -1 : 1, p.fullRowModel, fullRowCount(s));
        const located = localRow(s, startAbs);
        switched = located.switched;
        const firstRow = startAbs - located.row;
        const window = p.controller.currentWindow();
        pageModel = window === null ? s.rowModel : wrapRowModelForPage(p.fullRowModel, window);
        pageRows = window === null ? 1 : window.count + (p.hasNewRow && window.page === window.pageCount - 1 ? 1 : 0);
        const toLocal = (row: number) => Math.min(Math.max(row - firstRow, 0), Math.max(pageRows - 1, 0));
        start = { row: toLocal(start.row), col: start.col };
        end = { row: toLocal(end.row), col: end.col };
      }
      // 変更(N2-1): 範囲はそのまま、起点がラベル行ならアクティブセルだけを範囲の向き(無ければ逆)のデータ行へ寄せます
      //   (全選択の後と同じ考え方)。
      const activeRow = toDataRow(s, start.row, end.row < start.row ? -1 : 1, pageModel, pageRows);
      // 変更(N3-1): ラベル行だけの範囲(寄せた先が範囲の外)は、寄せたデータ行の同じ列の範囲にします。これまでは 0 セルの範囲が
      //   残り、アクティブセルは範囲の外、バーの番地は逆向き(「A11:B10」)、そこから Shift+↓ でラベル行に乗っていました。
      if (activeRow < Math.min(start.row, end.row) || activeRow > Math.max(start.row, end.row)) {
        start = { row: activeRow, col: start.col };
        end = { row: activeRow, col: end.col };
      }
      // ドラッグ選択相当: start(anchor)→ update(focus)→ end。
      s.dispatch(gridActions.startSelection(start));
      s.dispatch(gridActions.updateSelection(end));
      s.dispatch(gridActions.endSelection());
      if (activeRow !== start.row) {
        s.dispatch(gridActions.activateCell({ row: activeRow, col: start.col }));
      }
      if (rangeOptions?.scrollIntoView || switched) {
        const endCell = end;
        onPage(s, switched, () => scrollToCellInternal(endCell.row, endCell.col, 'auto'));
      }
    },

    // 追加(1.19.0 / 複数の範囲): 範囲をまとめて選びます(足した順。最後の範囲の始まりにアクティブセル)。[] は選択を外す
    //   (アクティブセルは残す)。はみ出しは詰め、重なりはそのまま。multiRangeSelection が効いていなければ最後の範囲だけ(開発時に
    //   警告)。ページ送りの表は最後の範囲のページへ替え、そのページに入らない範囲は外します(開発時に警告)。
    selectRanges: (ranges, rangeOptions) => {
      const s = args;
      if (!s || hasNoCells(s)) {
        return;
      }
      if (ranges.length === 0) {
        s.dispatch(gridActions.setSelectionRanges([]));
        return;
      }
      if (!s.multiRangeSelection && ranges.length > 1) {
        warnSelectRangesDropped(warnedSelectRanges, 'inactive');
      }
      const list = s.multiRangeSelection ? ranges.slice(-MAX_SELECTION_RANGES) : ranges.slice(-1);
      const last = list[list.length - 1];
      if (list.length === 1 && last.type === 'cell') {
        handle.selectRange(last.range, rangeOptions);
        return;
      }
      const rowMax = Math.max(fullRowCount(s) - 1, 0);
      const colMax = Math.max(s.orderedColumns.length - 1, 0);
      const clampRow = (row: number) => Math.min(Math.max(row, 0), rowMax);
      const clampCol = (col: number) => Math.min(Math.max(col, 0), colMax);
      // 通し番号で詰めた範囲(行の区間 r0..r1 は通し番号)。
      const clamped = list.map((range): NonNullable<GridSelection> =>
        range.type === 'cell'
          ? { type: 'cell', range: { start: clampCellCoord(range.range.start), end: clampCellCoord(range.range.end) } }
          : range.type === 'row'
            ? { type: 'row', startRow: clampRow(range.startRow), endRow: clampRow(range.endRow) }
            : { type: 'col', startCol: clampCol(range.startCol), endCol: clampCol(range.endCol) },
      );
      const lastClamped = clamped[clamped.length - 1];
      // ページ送り: 最後の範囲の始まりの行のページへ替え、ページの中の番号へ直します(入らない範囲は外す)。
      let firstRow = 0;
      let pageRows = s.viewRowCount;
      let pageModel = s.rowModel;
      let switched = false;
      const p = paged(s);
      if (p) {
        const anchor =
          lastClamped.type === 'cell'
            ? lastClamped.range.start.row
            : lastClamped.type === 'row'
              ? lastClamped.startRow
              : absoluteRow(s, 0);
        const located = localRow(s, toDataRow(s, anchor, 1, p.fullRowModel, fullRowCount(s)));
        switched = located.switched;
        const window = p.controller.currentWindow();
        firstRow = window === null ? 0 : window.firstRow;
        // ページを替えたら s.rowModel は前のページのままなので、アクティブセルを寄せる先は新しいページの行モデルで決めます
        //   (selectRange と同じ)。
        pageModel = window === null ? s.rowModel : wrapRowModelForPage(p.fullRowModel, window);
        pageRows = window === null ? 1 : window.count + (p.hasNewRow && window.page === window.pageCount - 1 ? 1 : 0);
      }
      const pageLast = firstRow + Math.max(pageRows, 1) - 1;
      const toLocal = (row: number) => Math.min(Math.max(row, firstRow), pageLast) - firstRow;
      const inPage = (a: number, b: number) => Math.max(a, b) >= firstRow && Math.min(a, b) <= pageLast;
      const local: NonNullable<GridSelection>[] = [];
      let dropped = false;
      clamped.forEach((range, index) => {
        const isLast = index === clamped.length - 1;
        if (range.type === 'col') {
          local.push(range);
        } else if (range.type === 'row') {
          if (isLast || inPage(range.startRow, range.endRow)) {
            local.push({ type: 'row', startRow: toLocal(range.startRow), endRow: toLocal(range.endRow) });
          } else {
            dropped = true;
          }
        } else if (isLast || inPage(range.range.start.row, range.range.end.row)) {
          local.push({
            type: 'cell',
            range: {
              start: { row: toLocal(range.range.start.row), col: range.range.start.col },
              end: { row: toLocal(range.range.end.row), col: range.range.end.col },
            },
          });
        } else {
          dropped = true;
        }
      });
      if (dropped) {
        warnSelectRangesDropped(warnedSelectRanges, 'page');
      }
      // アクティブセルは最後の範囲の始まり(ラベル行なら範囲の向きのデータ行へ寄せる = selectRange と同じ)。ラベル行だけの
      //   セルの範囲(寄せた先が範囲の外)は、寄せたデータ行の同じ列の範囲にします(selectRange の N3-1 と同じ)。
      let lastLocal = local[local.length - 1];
      let active: CellCoord | undefined;
      if (lastLocal.type === 'cell') {
        const { start, end } = lastLocal.range;
        const row = toDataRow(s, start.row, end.row < start.row ? -1 : 1, pageModel, pageRows);
        active = { row, col: start.col };
        if (row < Math.min(start.row, end.row) || row > Math.max(start.row, end.row)) {
          lastLocal = { type: 'cell', range: { start: active, end: { row, col: end.col } } };
          local[local.length - 1] = lastLocal;
        }
      } else if (lastLocal.type === 'row') {
        const ui = currentUi(s);
        active = {
          row: toDataRow(s, lastLocal.startRow, lastLocal.endRow < lastLocal.startRow ? -1 : 1, pageModel, pageRows),
          col: ui.activeCell?.col ?? 0,
        };
      }
      s.dispatch(gridActions.setSelectionRanges(local, active));
      if (rangeOptions?.scrollIntoView || switched) {
        const target =
          lastLocal.type === 'cell'
            ? lastLocal.range.end
            : lastLocal.type === 'row'
              ? { row: lastLocal.endRow, col: active?.col ?? 0 }
              : { row: currentUi(s).activeCell?.row ?? 0, col: lastLocal.endCol };
        onPage(s, switched, () => scrollToCellInternal(target.row, target.col, 'auto'));
      }
    },

    clearSelection: () => {
      args?.dispatch(gridActions.clearSelection());
    },

    getSelectedRows: () => {
      const s = args;
      if (!s) {
        return [];
      }
      const ui = currentUi(s);
      const sel = ui.selection;
      if (!sel) {
        return [];
      }
      const result: T[] = [];
      const pushRow = (index: number) => {
        const row = s.rowModel.getRow(index);
        // SSRM 未ロード行(undefined)はスキップ。
        if (row) {
          result.push(row);
        }
      };
      // 変更(1.19.0 / 複数の範囲): すべての範囲に交差する行(重なりは 1 回、表の並び順)。行の区間をつないでから読みます。
      const runs: [number, number][] = [];
      for (const range of [...(ui.extraSelections ?? []), sel]) {
        if (range.type === 'cell') {
          const r = normalizeCellRange(range.range);
          runs.push([r.start.row, r.end.row]);
        } else if (range.type === 'row') {
          const r = normalizeRowRange(range.startRow, range.endRow);
          runs.push([r.startRow, r.endRow]);
        } else {
          // 列選択は全ビュー行が対象(コピーと同義)。
          runs.push([0, s.viewRowCount - 1]);
        }
      }
      runs.sort((a, b) => a[0] - b[0]);
      let next = 0;
      for (const [start, end] of runs) {
        for (let i = Math.max(start, next); i <= Math.min(end, s.viewRowCount - 1); i += 1) {
          pushRow(i);
        }
        next = Math.max(next, end + 1);
      }
      return result;
    },

    exportCsv: (options) => exportCommands.exportCsv(options),

    downloadCsv: (filename, options) => exportCommands.downloadCsv(filename, options),

    getExportData: (options) => exportCommands.getExportData(options),

    // ── 状態の保存 / 復元 ──
    getState: () => {
      const s = args;
      if (!s) {
        // 未確定時(通常起こりません)は現行スキーマの空状態(列メタは空配列)。
        return buildGridState({}, { globalText: '', columnFilters: {} }, [], []);
      }
      // 永続スライス(手動リサイズ幅 / フィルター / ソート)+ 列メタ(可視 / 順序 / ピン)を純粋にスナップショット。
      // 変更(dogfood DU-06): store の今の状態を読みます(applyState の直後でも渡した値が返る)。
      const ui = currentUi(s);
      // 変更(1.2.0 / H-04): includeGroupingInState なら列の rowGroup と折りたたんだグループのキーも入れます。
      const includeGrouping = s.includeGroupingInState === true;
      return buildGridState(
        ui.columnWidths,
        ui.filters,
        ui.sort,
        extractColumnState(currentColumns(s), includeGrouping),
        undefined,
        includeGrouping ? ui.collapsedGroupKeys : undefined,
        resolveClosedColumnGroupsForState(s.columnGroupTree, ui.closedColumnGroupKeys),
        // 追加(1.9.0 / ツリーデータ): 閉じている親の行(ツリーデータのときだけ)。
        s.treeData?.getClosedRowKeys(ui.treeOpen) ?? undefined,
        // 追加(1.15.0 / ページ送り): 今のページと 1 ページの行の数(ページ送りが効いているときだけ)。
        //   変更(1.15.0 の実アプリの点検): 行が 0 の間(読み込み前)は store に残しているページ(initialState のページ)。
        statePageOf(paged(s)?.controller.currentWindow() ?? null),
      );
    },

    applyState: (state) => {
      const s = args;
      if (!s) {
        return;
      }
      // 外部入力(deserialize 結果)を現行スキーマへ防御的に正規化してから反映します。
      // 変更(dogfood DU-06): 渡されたスライスだけを変えます(渡さないスライスは今のまま。これまでは `{ sort }` だけ渡すと
      //   列幅とフィルターが既定へ戻っていた)。
      // 変更(dogfood DF-04): 今の列定義に無い列の幅 / フィルター / ソートは捨てます(開発時に警告)。
      const { patch, dropped } = dropUnknownColumnKeys(
        migrateGridStatePatch(state),
        new Set(s.columns.map((column) => column.key)),
      );
      if (dropped.length > 0) {
        warnDroppedStateColumns(dropped);
      }
      const ui = currentUi(s);
      // 列メタ(v2): onColumnsChange があり、かつ正規化後に columns があるときだけ反映(手動リサイズ幅の
      //   column.width 焼き込み込み。幅を渡さないときは今の幅で焼き込み、今の幅を保ちます)。
      // 変更(1.3.0 / S10-01): 並び・表示・固定・幅・グループ化が今と同じなら呼びません(applyState(getState()) でも呼んでいて、
      //   2 つの表の列を互いの onColumnsChange でそろえると呼び合いが止まらなかった)。
      if (s.onColumnsChange && patch.columns) {
        const baseColumns = currentColumns(s);
        const nextColumns = applyColumnState(baseColumns, patch.columns, patch.columnWidths ?? ui.columnWidths);
        if (!isSameColumnLayout(baseColumns, nextColumns)) {
          pendingColumns = { base: s.columns, next: nextColumns };
          s.onColumnsChange(nextColumns);
        }
      }
      // 幅 reset / フィルター一括 / ソート set を、渡されたものだけ dispatch(同一イベント内で自動バッチ)。
      if (patch.columnWidths) {
        s.dispatch(gridActions.resetColumnWidths(patch.columnWidths));
      }
      if (patch.filters) {
        const filters = {
          globalText: patch.filters.globalText ?? ui.filters.globalText,
          columnFilters: patch.filters.columnFilters ?? ui.filters.columnFilters,
        };
        // 追加(dogfood DF-18): このフィルターは遅らせずに評価させます(並べ替えだけの画面を挟まない)。
        markUrgentFilters(filters);
        s.dispatch(gridActions.setAllFilters(filters));
      }
      if (patch.sort) {
        s.dispatch(gridActions.setSort(patch.sort));
      }
      // 追加(1.2.0 / H-04): 折りたたんだグループ(渡したときだけ。includeGroupingInState に関わらず戻す)。
      if (patch.collapsedGroups) {
        s.dispatch(gridActions.setCollapsedGroupKeys(new Set(patch.collapsedGroups)));
      }
      // 追加(1.6.0 / 列見出しの多段化): 閉じている列のグループ(渡したときだけ)。
      if (patch.closedColumnGroups) {
        s.dispatch(gridActions.setClosedColumnGroupKeys(new Set(patch.closedColumnGroups)));
      }
      // 追加(1.9.0 / ツリーデータ): 閉じている親の行(渡したときだけ。ほかの行は開く)。
      if (patch.closedTreeRows) {
        s.dispatch(gridActions.setClosedTreeRowKeys(patch.closedTreeRows));
      }
      // 追加(1.15.0 / ページ送り): ページと 1 ページの行の数(渡したときだけ。絞り込み・並べ替えの後に = それで 1 ページ目へ
      //   戻した後に入れる)。範囲の外のページは描くときに端へ寄せます。
      //   変更(1.15.0 のレビュー): pageSize だけなら今のページの先頭の行が入るページへ。編集は終えません(ほかのページへ出たら
      //   打ちかけを確定する = 絞り込みと同じ)。
      if (patch.page !== undefined || patch.pageSize !== undefined) {
        const p = paged(s);
        if (p) {
          p.controller.applyState(patch.page, patch.pageSize);
        } else {
          const latest = currentUi(s);
          s.dispatch(gridActions.setPage(patch.page ?? latest.page ?? 0, patch.pageSize ?? latest.pageSize, undefined, true));
        }
      }
    },

    // ── 列のグループ ── 追加(1.6.0 / 列見出しの多段化)
    setColumnGroupOpen: (groupKey, open) => {
      const s = args;
      if (!s) {
        return;
      }
      const group = s.columnGroupTree?.groups.get(groupKey);
      if (!group?.collapsible) {
        // 修正(1.6.0 の実アプリの点検 G4-03): グループの段が無いとき(columnGroups が無い / /lite で部品が無い)は、そう知らせます
        //   (「開閉できるグループがありません」だと原因がずれていた)。
        if (process.env.NODE_ENV !== 'production' && !s.columnGroupTree) {
          console.warn(
            `[spreadsheet-grid] setColumnGroupOpen: 列のグループがありません(columnGroups を渡していないか、/lite で columnGroups: columnGroupsFeature を組み込んでいません)。\n` +
              `[spreadsheet-grid] setColumnGroupOpen: there are no column groups (columnGroups is not passed, or columnGroups: columnGroupsFeature is not registered in /lite).`,
          );
        } else if (process.env.NODE_ENV !== 'production') {
          console.warn(
            `[spreadsheet-grid] setColumnGroupOpen: 開閉できる列のグループ \`${groupKey}\` がありません(columnGroups の collapsible)。\n` +
              `[spreadsheet-grid] setColumnGroupOpen: there is no collapsible column group \`${groupKey}\` (collapsible in columnGroups).`,
          );
        }
        return;
      }
      s.dispatch(gridActions.setColumnGroupOpen(groupKey, open));
    },

    // ── ツリーデータ ── 追加(1.9.0)
    setTreeRowOpen: (rowKey, open) => {
      const s = args;
      if (!s?.treeData) {
        warnTreeMethod('setTreeRowOpen');
        return;
      }
      for (const key of setTreeRowsOpen([rowKey], open)) {
        s.treeData.notifyOpenChange(key, open);
      }
    },
    expandAllTreeRows: () => {
      const s = args;
      if (!s?.treeData) {
        warnTreeMethod('expandAllTreeRows');
        return;
      }
      s.dispatch(gridActions.setAllTreeRowsOpen(true, s.treeData.filterSignature));
    },
    collapseAllTreeRows: () => {
      const s = args;
      if (!s?.treeData) {
        warnTreeMethod('collapseAllTreeRows');
        return;
      }
      s.dispatch(gridActions.setAllTreeRowsOpen(false, s.treeData.filterSignature));
    },
    // 親を開いてその行までスクロールします(ツリーデータでない表でも、見えている行ならスクロールする)。絞り込みで外れた行・
    //   無いキーでは何もしません。
    revealRow: (rowKey, options) => {
      // 追加(1.9.0 の点検 T1-01 / T4-07): columnKey があれば見せた後にそのセルを選ぶ(開閉は次の描画で並びに入るので、
      //   利用側が続けて getViewRowIndex / selectCell を呼ぶと前の並びで答えていた)。
      const colIndex = options?.columnKey === undefined ? -1 : handle.getColIndex(options.columnKey);
      reveal(rowKey, colIndex >= 0 ? colIndex : null);
    },

    // ── 行選択(チェックボックス選択)──
    getRowSelection: () => {
      const s = args;
      return s ? rowSelectionToModel(currentRowSelection(s)) : { type: 'include', rowKeys: [] };
    },
    setRowSelection: (model) => {
      args?.commitRowSelection(rowSelectionFromModel(model));
    },
    getSelectedRowKeys: () => {
      const s = args;
      if (!s) {
        return [];
      }
      const sel = currentRowSelection(s);
      // include はキーをそのまま返します(exclude のみ全行を走査)。
      if (sel.mode === 'include') {
        return Array.from(sel.keys);
      }
      const keys: GridRowKey[] = [];
      // 変更(1.15.0 / ページ送り): 全ページの行から。
      const model = fullModel(s);
      const count = model.getRowCount();
      for (let i = 0; i < count; i += 1) {
        const row = model.getRow(i);
        if (!row) {
          continue;
        }
        const key = model.getRowKey(i) ?? i;
        if (!sel.keys.has(key)) {
          keys.push(key);
        }
      }
      return keys;
    },
    getSelectedRowData: () => {
      const s = args;
      if (!s) {
        return [];
      }
      const sel = currentRowSelection(s);
      const result: T[] = [];
      // 変更(1.15.0 / ページ送り): 全ページの行から。
      const model = fullModel(s);
      const count = model.getRowCount();
      for (let i = 0; i < count; i += 1) {
        const row = model.getRow(i);
        if (!row) {
          continue;
        }
        const key = model.getRowKey(i) ?? i;
        if (resolveIsRowSelected(sel, key)) {
          result.push(row);
        }
      }
      return result;
    },
    getSelectedRowCount: () => {
      const s = args;
      return s ? countSelectedRows(currentRowSelection(s), s.leafRowCount) : 0;
    },
    isRowSelected: (rowKey) => {
      const s = args;
      return s ? resolveIsRowSelected(currentRowSelection(s), rowKey) : false;
    },
    selectAllRows: () => {
      args?.commitRowSelection(selectAllRows());
    },
    clearRowSelection: () => {
      args?.commitRowSelection(clearRowSelection());
    },

    // ── undo / redo(編集履歴)──
    undo: () => {
      args?.undoRows();
    },
    redo: () => {
      args?.redoRows();
    },
    canUndo: () => args?.canUndoRows() ?? false,
    canRedo: () => args?.canRedoRows() ?? false,
    clearUndoHistory: () => {
      args?.clearUndoHistory();
    },
    applyRows: (nextRows, options) => {
      const s = args;
      if (!s) {
        return;
      }
      if (!s.applyRowsChange || s.isServerSide) {
        if (process.env.NODE_ENV !== 'production') {
          console.warn(
            '[spreadsheet-grid] applyRows: onRowsChange が無いか serverSide なので、何もしません' +
              '(serverSide の行はサーバーで変えて refreshServerSide() で取り直してください)。\n' +
              '[spreadsheet-grid] applyRows: does nothing without onRowsChange or with serverSide ' +
              '(change serverSide rows on the server and reload them with refreshServerSide()).',
          );
        }
        return;
      }
      // 追加(1.8.0): asSaved は届いた行を保存済みの値として取り込む(未保存のセルは今の値を重ねる)。履歴には積まない。
      if (options?.asSaved) {
        const tracker = s.changeTrackingActive ? s.changeTracker : undefined;
        s.applyRowsChange(
          tracker
            ? (prev) => tracker.absorbSavedRows(prev, Array.isArray(nextRows) ? nextRows : nextRows(prev))
            : nextRows,
          { undoable: false },
        );
        return;
      }
      s.applyRowsChange(nextRows, options);
    },
    // 追加(1.14.0 / エージェントの道具): 行のキー × 列のキーでセルの値をまとめて書きます。書けるのは今の表示にある行と列だけで、
    //   規則は貼り付けと同じ(logic/cellValueWrites)。clientSide は 1 回の applyRows(履歴は 1 回・変更の追跡の印も付く)、
    //   serverSide は書き戻し(dataSource.updateRows)。
    setCellValues: (edits, options) => {
      const s = args;
      // 追加(1.14.0 の実アプリの点検 AT1-08 / AT3-07 / AT4-04): 書かずに、書くセル・理由・印だけを返します(確認の前に)。
      const dryRun = options?.dryRun === true;
      const skipped: GridCellValueSkip[] = [];
      // 追加(別視点のレビュー M-5): 書いたが入力の検査('mark')に掛かったセル。
      const marked: GridCellValueMarked[] = [];
      if (!s || !Array.isArray(edits) || edits.length === 0) {
        return { written: 0, skipped, marked };
      }
      // 変更(1.15.0 / ページ送り): 行は全ページから(番号は通し番号。serverSide の書き込みも通し番号の口で)。
      const model = fullModel(s);
      const serverWrite = s.isServerSide
        ? paged(s)
          ? paged(s)?.applyServerSideCellEdits
          : s.applyServerSideCellEdits
        : undefined;
      const clientWrite = s.isServerSide ? undefined : s.applyRowsChange;
      const canWrite = serverWrite !== undefined || clientWrite !== undefined;
      const permissions = { readOnly: s.readOnly, canEditCell: s.canEditCell };
      const columnIndexByKey = new Map<string, number>();
      s.orderedColumns.forEach((column, index) => {
        if (!columnIndexByKey.has(column.key)) {
          columnIndexByKey.set(column.key, index);
        }
      });
      // 書くセル(行の表示位置ごと)。同じセルへの 2 回目は後の値。
      type PendingWrite = { viewIndex: number; colIndex: number; edit: (typeof edits)[number] };
      const pending: PendingWrite[] = [];
      const seen = new Map<string, number>();
      const skip = (write: PendingWrite, reason: GridCellValueSkip['reason'], message?: string | undefined) => {
        skipped.push({ rowKey: write.edit.rowKey, columnKey: write.edit.columnKey, reason, message });
      };
      for (const edit of edits) {
        const rowKey = edit?.rowKey;
        const columnKey = typeof edit?.columnKey === 'string' ? edit.columnKey : String(edit?.columnKey);
        const viewIndex = rowKey === undefined || rowKey === null ? -1 : handle.getViewRowIndex(rowKey);
        const row = viewIndex >= 0 ? model.getRow(viewIndex) : undefined;
        const isDataRow =
          row !== undefined &&
          model.getLabelRow?.(viewIndex) === undefined &&
          model.newRow?.index !== viewIndex &&
          (s.isServerSide || model.getSourceIndex(viewIndex) !== undefined);
        if (!isDataRow) {
          skipped.push({ rowKey, columnKey, reason: 'notShown' });
          continue;
        }
        const colIndex = columnIndexByKey.get(columnKey);
        if (colIndex === undefined) {
          skipped.push({ rowKey, columnKey, reason: 'noColumn' });
          continue;
        }
        const id = `${viewIndex}\u0000${colIndex}`;
        const previous = seen.get(id);
        if (previous !== undefined) {
          pending[previous] = { viewIndex, colIndex, edit };
          continue;
        }
        seen.set(id, pending.length);
        pending.push({ viewIndex, colIndex, edit });
      }
      const decide = (row: T, write: PendingWrite) => {
        const column = s.orderedColumns[write.colIndex];
        return resolveCellValueWrite({
          column,
          row,
          value: write.edit.value,
          editable:
            canWrite && isViewCellEditable(permissions, model, write.viewIndex, write.colIndex, row, column),
          validationTexts: s.localeTexts,
        });
      };
      if (serverWrite) {
        const serverEdits: ServerSideCellEditInput<T>[] = [];
        const accepted: PendingWrite[] = [];
        for (const write of pending) {
          const row = model.getRow(write.viewIndex) as T;
          const decision = decide(row, write);
          if (decision.action === 'skip') {
            skip(write, decision.reason, decision.message);
          } else {
            serverEdits.push({ viewIndex: write.viewIndex, column: s.orderedColumns[write.colIndex], value: decision.value });
            accepted.push(write);
            if (decision.invalidMessage !== undefined) {
              marked.push({ rowKey: write.edit.rowKey, columnKey: write.edit.columnKey, message: decision.invalidMessage });
            }
          }
        }
        if (serverEdits.length === 0 || dryRun) {
          return { written: serverEdits.length, skipped, marked };
        }
        // 追加(1.14.0 の実アプリの点検 AT2-04): 書き戻しの決着を saved で返します(失敗すると表は元の値へ戻る)。
        let settle: (saved: boolean) => void = () => {};
        const saved = new Promise<boolean>((resolve) => {
          settle = resolve;
        });
        // 書き戻しが受け付けなかった(取り直しの間など)ときは書けなかったセルにします。
        if (serverWrite(serverEdits, (ok) => settle(ok)) === 0) {
          accepted.forEach((write) => skip(write, 'readOnly'));
          return { written: 0, skipped, marked: [] };
        }
        return { written: serverEdits.length, skipped, marked, saved };
      }
      if (!clientWrite) {
        pending.forEach((write) => skip(write, 'readOnly'));
        return { written: 0, skipped, marked };
      }
      let written = 0;
      const applyEdits = (prev: readonly T[]): readonly T[] => {
        const drafts = new Map<number, CellWriteDraft<T>>();
        const sourceIndexOf = (write: PendingWrite): number | undefined => {
          const index = model.getSourceIndex(write.viewIndex);
          if (index === undefined) {
            return undefined;
          }
          if (prev === s.rows) {
            return index;
          }
          // 描く前の行(続けて呼んだとき)は行キーで探し直します。
          const key = write.edit.rowKey;
          if (prev[index] !== undefined && s.resolvedRowKeyGetter(prev[index], index) === key) {
            return index;
          }
          const found = prev.findIndex((row, i) => s.resolvedRowKeyGetter(row, i) === key);
          return found < 0 ? undefined : found;
        };
        for (const write of pending) {
          const sourceIndex = sourceIndexOf(write);
          const base = sourceIndex === undefined ? undefined : prev[sourceIndex];
          if (sourceIndex === undefined || base === undefined) {
            skip(write, 'notShown');
            continue;
          }
          let draft = drafts.get(sourceIndex);
          const decision = decide(draft ? draft.row : base, write);
          if (decision.action === 'skip') {
            skip(write, decision.reason, decision.message);
            continue;
          }
          if (!draft) {
            draft = createCellWriteDraft(base);
            drafts.set(sourceIndex, draft);
          }
          writeCellValue(draft, s.orderedColumns[write.colIndex], decision.value);
          written += 1;
          if (decision.invalidMessage !== undefined) {
            marked.push({ rowKey: write.edit.rowKey, columnKey: write.edit.columnKey, message: decision.invalidMessage });
          }
        }
        if (drafts.size === 0) {
          return prev;
        }
        const next = [...prev];
        for (const [index, draft] of drafts) {
          next[index] = draft.row;
        }
        return next;
      };
      if (dryRun) {
        applyEdits(s.rows);
        return { written, skipped, marked };
      }
      let called = false;
      // 関数の形: 前の applyRows がまだ描かれていなくても、最後に渡した行へ重ねます(行は行キーで引き直す)。1 つも書かなければ
      //   同じ配列を返し、履歴は積みません(core controllers/historyController の applyRows)。
      clientWrite((prev) => {
        called = true;
        return applyEdits(prev) as T[];
      });
      // onRowsChange が無い(履歴が関数を呼ばなかった)ときは書けません。
      if (!called) {
        pending.forEach((write) => skip(write, 'readOnly'));
        return { written: 0, skipped, marked: [] };
      }
      return { written, skipped, marked };
    },

    // ── 行グルーピング ──
    setGroupCollapsed: (groupKey, collapsed) => {
      args?.dispatch(gridActions.setGroupCollapsed(groupKey, collapsed));
    },
    expandAllGroups: () => {
      args?.dispatch(gridActions.setCollapsedGroupKeys(new Set()));
    },
    collapseAllGroups: () => {
      const s = args;
      if (!s || !s.groupTree) {
        return;
      }
      s.dispatch(gridActions.setCollapsedGroupKeys(new Set(collectAllGroupKeys(s.groupTree))));
    },
    getGroupRows: () => {
      const s = args;
      if (!s?.groupTree) {
        return [];
      }
      // 変更(1.2.0 / H-04): 折りたたんでいるか(collapsed)を付けた複製を返します(木の記述子は書き換えない)。
      const collapsedKeys = currentUi(s).collapsedGroupKeys;
      return collectAllGroupRows(s.groupTree).map((groupRow) => ({
        ...groupRow,
        collapsed: collapsedKeys.has(groupRow.groupKey),
      }));
    },

    // ── 展開行(detail)──
    //   展開時は行を引いて isExpandable を確認し、false なら no-op。行が引けないとき(serverSide の未ロード行 /
    //   フィルター除外中)はキーだけ保持し、描画側(resolveDetailRowExtras)が可否を判定します。
    setDetailRowExpanded: (rowKey, expanded) => {
      const s = args;
      if (!s || !s.detailRowEnabled) {
        return;
      }
      if (expanded && s.detailIsExpandable) {
        const index = findDetailRowIndex(s.rowModel, rowKey, s.detailIndexCacheRef.current, !s.isServerSide);
        if (index >= 0) {
          const row = s.rowModel.getRow(index);
          if (
            row != null &&
            !s.detailIsExpandable(row, { rowKey, sourceRowIndex: s.rowModel.getSourceIndex(index) })
          ) {
            return;
          }
        }
      }
      if (!expanded && s.beforeDetailRowsCollapse && currentUi(s).expandedDetailRowKeys.has(rowKey)) {
        const index = findDetailRowIndex(s.rowModel, rowKey, s.detailIndexCacheRef.current, !s.isServerSide);
        if (index >= 0) {
          s.beforeDetailRowsCollapse([index]);
        }
      }
      s.dispatch(gridActions.setDetailRowExpanded(rowKey, expanded));
    },
    getExpandedDetailRowKeys: () => {
      const s = args;
      return s && s.detailRowEnabled ? Array.from(currentUi(s).expandedDetailRowKeys) : [];
    },
    collapseAllDetailRows: () => {
      const s = args;
      if (!s || !s.detailRowEnabled) {
        return;
      }
      if (s.beforeDetailRowsCollapse) {
        const indexes = Array.from(currentUi(s).expandedDetailRowKeys, (rowKey) =>
          findDetailRowIndex(s.rowModel, rowKey, s.detailIndexCacheRef.current, !s.isServerSide),
        ).filter((index) => index >= 0);
        if (indexes.length > 0) {
          s.beforeDetailRowsCollapse(indexes);
        }
      }
      s.dispatch(gridActions.setExpandedDetailRowKeys(new Set()));
    },

    // ── 行ドラッグ並び替え ──
    moveRow: (rowKey, toIndex) => {
      args?.moveRowByKey(rowKey, toIndex);
    },

    // ── バリデーション(clientSide 専用)──
    // ── 追加(1.8.0): 変更の追跡(trackChanges)──
    // ── 追加(1.13.0): 差分の表示(trackChanges の baseline)──
    goToNextChange: () => goToChange(1),
    goToPrevChange: () => goToChange(-1),
    getChanges: () => {
      const s = args;
      if (!s?.changeTrackingActive || !s.changeTracker) {
        warnChangeTrackingInactive(warnedChangeTrackingMethods, 'getChanges');
        return { rows: [], rowCount: 0, cellCount: 0 };
      }
      return s.changeTracker.getChanges();
    },
    markChangesSaved: (target) => {
      const s = args;
      if (!s?.changeTrackingActive || !s.changeTracker) {
        warnChangeTrackingInactive(warnedChangeTrackingMethods, 'markChangesSaved');
        return;
      }
      s.changeTracker.markChangesSaved(target);
    },
    revertChanges: (rowKeys) => {
      const s = args;
      if (!s?.changeTrackingActive || !s.changeTracker) {
        warnChangeTrackingInactive(warnedChangeTrackingMethods, 'revertChanges');
        return;
      }
      s.changeTracker.revertChanges(rowKeys);
    },

    getInvalidCells: () => {
      const s = args;
      if (!s) {
        return [];
      }
      if (s.isServerSide) {
        // 変更(英語対応): 開発時だけ警告します(本番の JS から文を除く)。
        if (process.env.NODE_ENV !== 'production') {
          console.warn(
            '[SpreadsheetGrid] getInvalidCells は serverSide モードでは利用できません(空配列を返します)。\n' +
              '[SpreadsheetGrid] getInvalidCells is not available with serverSide (returns an empty array).',
          );
        }
        return [];
      }
      // 変更(dogfood DF-03): ラベル行は検査しません。
      // 追加(1.9.0 / ツリーデータ。TDA-2): 子を持つ行の集計のセル(画面は集計値。読み取り専用)も検査しません。
      const tree = s.treeData;
      const childCount = tree?.stage.structure.childCount;
      const treeColumnKey = tree?.columnKey;
      return scanInvalidCells(
        s.rows,
        s.columns,
        s.resolvedRowKeyGetter,
        s.labelRowExport?.isLabelRow,
        s.localeTexts,
        childCount
          ? (sourceRowIndex, column) =>
              column.aggFunc != null && column.key !== treeColumnKey && (childCount[sourceRowIndex] ?? 0) > 0
          : undefined,
      );
    },

    // ── serverSide(SSRM)──
    refreshServerSide: () => {
      const s = args;
      if (!s) {
        return;
      }
      if (!s.isServerSide) {
        // 変更(英語対応): 開発時だけ警告します(本番の JS から文を除く)。
        if (process.env.NODE_ENV !== 'production') {
          console.warn(
            // 変更(1.0 前の最終チェック FC-33): /lite で serverSide の機能が無いと dataSource を渡しても clientSide になるので、
            //   その場合も分かる文にします。
            // 変更(1.3.0 / R4-4): 入口の名前(React 版の /lite)は出しません(Solid 版は本体の入口に createSpreadsheetGrid がある)。
            '[SpreadsheetGrid] refreshServerSide は clientSide(rows)モードでは何もしません。dataSource を渡したときだけ有効です(createSpreadsheetGrid では features に serverSide: serverSideFeature も要ります)。\n' +
              '[SpreadsheetGrid] refreshServerSide does nothing with clientSide rows. It works only when dataSource is passed (with createSpreadsheetGrid, features also needs serverSide: serverSideFeature).',
          );
        }
        return;
      }
      s.serverSideRefresh();
    },
    retryServerSideLoads: () => {
      const s = args;
      if (!s) {
        return;
      }
      if (!s.isServerSide) {
        // 変更(英語対応): 開発時だけ警告します(本番の JS から文を除く)。
        if (process.env.NODE_ENV !== 'production') {
          console.warn(
            // 変更(1.0 前の最終チェック FC-33): /lite で serverSide の機能が無いと dataSource を渡しても clientSide になるので、
            //   その場合も分かる文にします。
            // 変更(1.3.0 / R4-4): 入口の名前(React 版の /lite)は出しません(Solid 版は本体の入口に createSpreadsheetGrid がある)。
            '[SpreadsheetGrid] retryServerSideLoads は clientSide(rows)モードでは何もしません。dataSource を渡したときだけ有効です(createSpreadsheetGrid では features に serverSide: serverSideFeature も要ります)。\n' +
              '[SpreadsheetGrid] retryServerSideLoads does nothing with clientSide rows. It works only when dataSource is passed (with createSpreadsheetGrid, features also needs serverSide: serverSideFeature).',
          );
        }
        return;
      }
      s.serverSideRetryFailed();
    },

    // ── UI パネル ──
    //   openFilterManager / closeFilterManager は統合ツールパネルのフィルタータブへ委譲。close は「フィルタータブ表示中」
    //   のときだけ閉じます(別タブ表示中の統合パネルを巻き込まない)。
    openFilterManager: () => {
      args?.openToolPanel('filter');
    },
    closeFilterManager: () => {
      const s = args;
      if (s && s.activeToolPanelTab === 'filter') {
        s.closeToolPanel();
      }
    },

    // ── 追加(F-2): セル内検索 ──
    // 変更(1.12.0 / 検索と置換): オプションの形 { query, replace } も受けます(文字列は 1.11 までと同じ = query)。
    openFind: (queryOrOptions) => {
      const find = args?.find;
      if (!find) {
        return;
      }
      const options = typeof queryOrOptions === 'object' && queryOrOptions !== null ? queryOrOptions : null;
      const query = options ? options.query : queryOrOptions;
      if (find.replace) {
        find.replace.open(options?.replace === true, typeof query === 'string' ? query : undefined);
        return;
      }
      find.open(typeof query === 'string' ? query : undefined);
    },
    replaceNext: (text) => args?.find.replace?.replaceCurrent(text) ?? { replaced: 0, skipped: 0 },
    replaceAll: (text) => args?.find.replace?.replaceAll(text) ?? Promise.resolve({ replaced: 0, skipped: 0 }),
    closeFind: () => {
      args?.find.close();
    },
    findNext: () => {
      args?.find.next();
    },
    findPrev: () => {
      args?.find.prev();
    },
  };

  // 追加(監査 M-05): 末尾固定中に総高が変わったら末尾へ合わせ直します。
  //   変更(Solid 版 段階 3-2): update から切り出し(deferBottomPin のときは利用側が DOM を書き終えた後に呼ぶ)。
  const settleBottomPin = () => {
    if (!bottomPinHeightChanged) {
      return;
    }
    bottomPinHeightChanged = false;
    const next = args;
    if (bottomPin === null || next === null) {
      return;
    }
    const el = next.scrollContainerRef.current;
    if (!el || !next.measuredRowHeights || Date.now() > bottomPin.until || el.scrollTop < bottomPin.pinnedTop - 1) {
      bottomPin = null;
      return;
    }
    applyApiScroll(el, {
      top: Math.max(next.headerHeight + next.physicalBodyHeight + (next.footerHeight ?? 0) - el.clientHeight, 0),
      left: el.scrollLeft,
    });
    bottomPin = { ...bottomPin, pinnedTop: el.scrollTop };
  };

  for (const name of Object.keys(handle) as (keyof SpreadsheetGridHandle<T>)[]) {
    const method = handle[name] as unknown;
    if (typeof method !== 'function' || READ_HANDLE_METHOD.test(name)) {
      continue;
    }
    (handle as Record<string, unknown>)[name] = (...callArgs: unknown[]) => {
      if (!detached) {
        return (method as (...a: unknown[]) => unknown)(...callArgs);
      }
      if (process.env.NODE_ENV !== 'production' && !detachedWarned) {
        detachedWarned = true;
        console.warn(
          // 変更(1.9.0 の実アプリの点検 T5-13): 日本語の行の途中に入っていた空白を除く(文字列を 2 つに分けた継ぎ目)。
          `[spreadsheet-grid] 外したグリッドのハンドルの ${name}() は何もしません(ハンドルを変数に持ったまま、グリッドを` +
            '条件付きの描画などで外した後に呼んだ)。読むメソッド(getState() など)は外したときの値を返します。\n' +
            `[spreadsheet-grid] ${name}() on the handle of an unmounted grid does nothing (the handle was kept in a ` +
            'variable and called after the grid was removed, e.g. by conditional rendering). Reading methods ' +
            '(getState() and so on) return the values from when it was removed.',
        );
      }
      // 変更(1.12.0 の実アプリの点検 RC5-01): 値を返すメソッドは何もしなかったときの値を返します(置換は 0 件。replaceAll は
      //   Promise で。今までは undefined で、`const { replaced } = await grid.replaceAll(...)` が例外になっていた。commitNewRow も
      //   false = 1.10.0 から)。変更(1.13.0 の実アプリでの点検 RD5-04): goToNextChange / goToPrevChange も false。
      if (
        name === 'startEditing' ||
        name === 'focusNewRow' ||
        name === 'commitNewRow' ||
        name === 'goToNextChange' ||
        name === 'goToPrevChange' ||
        name === 'openCellNote'
      ) {
        return false;
      }
      if (name === 'replaceNext') {
        return { replaced: 0, skipped: 0 };
      }
      // 追加(1.14.0): setCellValues は 0 件(書かなかったセルの理由は並べない)。
      if (name === 'setCellValues') {
        return { written: 0, skipped: [], marked: [] };
      }
      if (name === 'replaceAll') {
        return Promise.resolve({ replaced: 0, skipped: 0 });
      }
      return undefined;
    };
  }

  return {
    update: (next) => {
      const previousHeight = args?.physicalBodyHeight;
      detached = false;
      args = next;
      pendingColumns = null;
      if (previousHeight !== next.physicalBodyHeight) {
        bottomPinHeightChanged = true;
      }
      // 変更(1.18.0 の点検 MN5-01): 行が変わった後の選び直し(revealAfterRowsChange)も、deferBottomPin のとき(Solid 版)は
      //   effect の外(次のマイクロタスクか、呼び出し側の flushPendingReveal)で(update は effect の中で呼ばれ、選択の書き込みで
      //   開発ビルドに EFFECT_WRITES_OWN_SOURCE が出ていた。右クリックの行の挿入の後)。
      if (!next.deferBottomPin) {
        retryUnknownReveal();
      } else if (unknownReveal !== null && unknownReveal.rowModel !== next.rowModel) {
        queueMicrotask(retryUnknownReveal);
      }
      if (!next.deferBottomPin) {
        // 追加(1.9.0 / ツリーデータ): revealRow で親を開いた後のスクロール(開いた後の行の数で描いた後)。deferBottomPin の
        //   とき(Solid 版)は呼び出し側が行モデルの変わった後に flushPendingReveal を呼ぶ(末尾の合わせ直しの effect の中で
        //   セルを選ぶと、選択の書き込みでその effect が走り直していた。点検 T5-04)。
        flushPendingReveal();
        settleBottomPin();
      }
    },
    handle,
    applyScroll,
    verticalTargetFor,
    horizontalTargetFor,
    scrollToCellInternal,
    settleBottomPin,
    flushPendingReveal: () => {
      retryUnknownReveal();
      flushPendingReveal();
    },
    revealAfterRowsChange: (rowKey, colIndex) => {
      deferUnknownReveal(rowKey, colIndex);
    },
    revealCell: (rowKey, colIndex, transient) => {
      const s = args;
      const previous = transientOpened;
      transientOpened = null;
      const tree = s?.treeData;
      if (transient === true && s && tree && features.treeData && previous && currentUi(s).treeOpen === previous.state) {
        const index = tree.stage.structure.keyToIndex.get(rowKey);
        const keep = new Set<GridRowKey>(
          index === undefined
            ? []
            : features.treeData.collectTreeAncestors(tree.stage.structure, index).map((a) => tree.stage.structure.keys[a]),
        );
        // 下の親から閉じます(知らせる順も)。
        const closing = previous.keys.filter((key) => !keep.has(key)).reverse();
        for (const key of setTreeRowsOpen(closing, false)) {
          tree.notifyOpenChange(key, false);
        }
      }
      const opened = reveal(rowKey, colIndex);
      if (transient === true && s && opened.length > 0) {
        transientOpened = { keys: opened, state: currentUi(s).treeOpen };
      }
    },
    toggleTreeCell: (cell, open) => {
      const s = args;
      const tree = s?.treeData;
      if (!s || !tree || s.orderedColumns[cell.col]?.key !== tree.columnKey) {
        return false;
      }
      const rowKey = s.rowModel.getRowKey(cell.row);
      if (rowKey !== undefined) {
        for (const key of setTreeRowsOpen([rowKey], open)) {
          tree.notifyOpenChange(key, open);
        }
      }
      return true;
    },
    dispose: () => {
      detached = true;
      bottomPin = null;
    },
  };
};