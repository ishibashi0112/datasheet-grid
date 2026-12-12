// 追加(差し込み式 段階 2): 機能を後から差し込むための「機能セット」の型と、機能が無いときの代役です(React 非依存)。
//   - 機能セットは「機能名 → その機能の部品(コントローラの生成関数 / 純関数 / 描画部品)」の表です。エンジンと
//     シェルは、今まで静的 import していた機能の部品をこの表から取り出して、今までと同じ位置で呼びます(呼ぶ順番は
//     シェルの呼び出し位置のまま = 差し込み式にしても処理の順番は変わらない)。
//   - 全部入りの入口は全機能を入れた表を渡すので、挙動は従来と同じです。機能を外した構成では、その機能のモジュールを
//     import しないので束ねた JS から消えます。
//   - 表に無い機能は「何もしない代役」が受けます。代役はその機能のモジュールを import しない(型だけ)ので、外した
//     構成に機能の本体を持ち込みません。
//   - 描画側(React / 将来の Solid)の機能セットは、この型を広げて描画の部品(検索バー等)を足します。
import type { FindController, FindSnapshot } from '../controllers/findController';
import type { FindReplaceController, FindReplaceSnapshot } from '../controllers/findReplaceController';
import type { FindIndex } from '../logic/find';
import type { TotalRowCells, TotalRowCellsResolver } from '../logic/totalRow';
import type { ImeInputController } from '../controllers/imeInputController';
import type { canStartImeEdit, resolveImeEditText } from '../logic/imeInput';
import type { ConditionalFormatStatsMap, ConditionalFormatStatsResolver } from '../logic/conditionalFormat';
import type { ChangeHighlightController } from '../controllers/changeHighlightController';
import type { AutoHeightMeasurer, AutoHeightMeasureSnapshot } from '../controllers/autoHeightMeasurer';
import type { buildRowHeightStore, createAutoHeightRowMetrics } from '../logic/rowHeightStore';
import type { ColumnFilterStage } from './columnFilterStage';
import type { DateRolloverStore } from '../controllers/dateRolloverStore';
import type { resolveRelativeDateFilterKey } from '../logic/filtering';
import type { SaveStatusController } from '../controllers/saveStatusController';
import type { ChangeTracker, ChangeTrackerSnapshot } from '../controllers/changeTracker';
import type { RowDiffer } from '../controllers/rowDiffer';
import type { DiffStage } from './diffStage';
import type { collectChangeTargets } from '../logic/changeNavigation';
import type { GridChanges } from '../model/gridTypes.unbound';
import type { buildGroupTree, flattenGroupTree } from '../logic/grouping';
import type {
  collectTreeAncestors,
  followTreeRowsAfterToggle,
  resolveTreeDataProblems,
  describeTreeDataProblem,
  describeTreeStructureProblems,
} from '../logic/treeData';
import type { TreeStage } from './treeStage';
import type {
  buildLabelDisplay,
  createLabelFreeOrder,
  createLabelRowModel,
  resolveLabelRowLayout,
  resolveStickyLabel,
  wrapRowModelWithLabelRows,
} from '../logic/labelRows';
import type { ExportCommands } from './exportCommands';
import type { ExcelShortcutCommands } from './excelShortcutCommands';
import type { NewRowController } from './newRowController';
import type { PaginationController } from './paginationController';
import type { CellSpanController } from './cellSpanController';
import type { MultiRangeSelectionController, MultiRangeSelectionCore } from './multiRangeSelection';
import type { CellSpanIndex } from '../logic/cellSpans';
import type { GridApiArgs } from './gridApi';

export type GridCoreFeatures = {
  // セル内検索(F-2)。
  find?: {
    createFindController: <T>() => FindController<T>;
  };
  // 追加(1.12.0 / 検索と置換 find.replace): 検索バーの置換の段(置換後の文字・選んだ範囲だけ・置換 / すべて置換)。find も要る。
  //   無ければ置換は出さない(find={{ replace: true }} でも検索だけ。ハンドルの replaceNext / replaceAll は何もしない)。
  findReplace?: {
    createFindReplaceController: <T>() => FindReplaceController<T>;
  };
  // 合計行(合計行 3A): 列の aggFunc でフィルター後のデータ行を集計するリゾルバ。
  totalRow?: {
    createTotalRowCellsResolver: <T>() => TotalRowCellsResolver<T>;
  };
  // IME オンのままの直接入力(G-2): 透明な入力受けのコントローラ + 入力してよいセルの判定 + 編集の初期値の決定。
  imeDirectInput?: {
    createImeInputController: () => ImeInputController;
    canStartImeEdit: typeof canStartImeEdit;
    resolveImeEditText: typeof resolveImeEditText;
  };
  // 条件付き書式(F-3): データバー / カラースケールの列ごとの min / max をビュー行から集計するリゾルバ。
  conditionalFormat?: {
    createConditionalFormatStatsResolver: <T>() => ConditionalFormatStatsResolver<T>;
  };
  // 動きの追加分(M-2 / M-3 / M-6)のうちエンジン側: 変更セルのフラッシュ + 数値トゥイーン(highlightChanges)。
  motionExtras?: {
    createChangeHighlightController: <T>() => ChangeHighlightController<T>;
  };
  // エクスポート(命令的 API の exportCsv / downloadCsv / getExportData)。
  //   第 2 引数は機能セットの行グルーピング(小計の行を出力する行だけで組み直すときに使う。無ければ組み直さない)。
  export?: {
    createExportCommands: <T>(
      getArgs: () => GridApiArgs<T> | null,
      grouping?: GroupingFeature,
      // 追加(1.19.0 / 複数の範囲): 範囲のつなぎ方(scope 'selection' で範囲が 2 つ以上のとき。機能 multiRangeSelection)。
      multiRange?: Pick<MultiRangeSelectionCore, 'planRangeJoin'>,
    ) => ExportCommands<T>;
  };
  // 行の高さの実測(autoHeight): 描画済みセルの実測 + ResizeObserver のコントローラと、実測高さの行高ストア
  //   (縦レイアウトが prefix-sum の行メトリクスを作る)。
  autoHeight?: AutoHeightFeature;
  // フィルター: 行パイプラインの列フィルターの段と、相対日付プリセットの日付の変わり目の見張り(グローバルフィルターの
  //   適用は描画側の機能の hook が担う)。
  //   resolveRelativeDateFilterKey は serverSide の最初の query のキーに相対日付プリセットの範囲を入れるため(initialState で
  //   「今月」などを入れたときに、最初のブロックを取り直さない。無ければ入れない)。
  filtering?: ColumnFilteringFeature & {
    createDateRolloverStore: () => DateRolloverStore;
    resolveRelativeDateFilterKey?: typeof resolveRelativeDateFilterKey;
  };
  // ラベル行(labelRow): 行パイプラインの配置 / 表示順 / 行モデル(clientSide)+ serverSide の行モデルのラッパ +
  //   縦スクロール固定の解決(描画側が使う)。
  labelRow?: LabelRowFeature;
  // 行グルーピング(rowGroup / aggFunc): グループツリーの構築(集計込み)と開閉の適用。無ければ列の解決が行グルーピングを
  //   無効にする(自動グループ列を作らず、rowGroup 列もそのまま表示)。
  grouping?: GroupingFeature;
  // 追加(1.9.0 / ツリーデータ treeData): 木の形・見せる行・親の集計・きょうだいの並び・開閉の適用と、開閉の後の付け替え・
  //   閉じた行のキー・祖先。無ければツリーデータは無効(treeData を渡しても平らな表)。
  treeData?: TreeDataFeature;
  // サーバーサイド行モデル(SSRM): エンジンが持つのは書き戻しのセル単位の保存状態の表示だけ(行モデル本体
  //   controllers/serverSideRowModel は描画側の機能が作る)。
  serverSide?: {
    createSaveStatusController: () => SaveStatusController;
  };
  // 追加(1.8.0 / 変更の追跡 trackChanges): 保存済みの値の控え・未保存の印と一覧・保存済みにする・元に戻す。
  //   無ければ控えない(trackChanges は効かず、getChanges() は空)。
  changeTracking?: {
    createChangeTracker: <T>() => ChangeTracker<T>;
  };
  // 追加(1.13.0 / 差分の表示 trackChanges の baseline): baseline との突き合わせ(時間分割)・行パイプラインの差分の段(changedOnly /
  //   showRemoved)・変更を回る所。無ければ baseline は効かない(1.8.0 の追跡のまま。changeTracking も要る)。
  diffView?: {
    createRowDiffer: <T>() => RowDiffer<T>;
    createDiffStage: <T>(createColumnFilterStage?: () => ColumnFilterStage<T>) => DiffStage<T>;
    collectChangeTargets: typeof collectChangeTargets;
  };
  // 追加(1.10.0 / Excel のキー excelShortcuts): 切り取り以外の 6 つのキー(下へコピー・右へコピー・一括入力・今日の日付・
  //   行を選ぶ・列を選ぶ)のコマンド。無ければ 6 つは効かない(切り取りは本体)。
  excelShortcuts?: {
    createExcelShortcutCommands: <T>() => ExcelShortcutCommands<T>;
  };
  // 追加(1.10.0 / 入力行 newRow): 表の最後の入力行(行モデルに足す 1 行・下書き・行にする時)。無ければ入力行を出さない。
  newRow?: {
    createNewRowController: <T>() => NewRowController<T>;
  };
  // 追加(1.15.0 / ページ送り pagination): 見た目の行を pageSize ごとに区切り、今のページだけを描く(行モデルの包み・ページの状態・
  //   ページを替える)。無ければページを区切らない(pagination を書いても全部の行)。
  pagination?: {
    createPaginationController: <T>() => PaginationController<T>;
  };
  // 追加(1.16.0 / セルの結合 cellSpan): 列の spanRows / colSpan の結合の表・選択の広げ方・結合への書き込み。無ければ結ばない。
  cellSpan?: {
    createCellSpanController: <T>() => CellSpanController<T>;
  };
  // 追加(1.19.0 / 複数の範囲 multiRangeSelection): 範囲を Ctrl / ⌘ で足す表の部品(足した範囲の見張り・つなぎ方・帯・下部バーの数)。
  //   無ければ範囲は 1 つ(multiRangeSelection を書いても足せない)。
  multiRangeSelection?: MultiRangeSelectionCore;
};

export type GroupingFeature = {
  buildGroupTree: typeof buildGroupTree;
  flattenGroupTree: typeof flattenGroupTree;
};

export type TreeDataFeature = {
  // 行パイプラインのツリーデータの段(engine/treeStage。木の形・見せる行・親の集計・きょうだいの並び・開閉の適用)。
  createTreeStage: <T>() => TreeStage<T>;
  collectTreeAncestors: typeof collectTreeAncestors;
  followTreeRowsAfterToggle: typeof followTreeRowsAfterToggle;
  resolveTreeDataProblems: typeof resolveTreeDataProblems;
  describeTreeDataProblem: typeof describeTreeDataProblem;
  describeTreeStructureProblems: typeof describeTreeStructureProblems;
};

export type LabelRowFeature = {
  resolveLabelRowLayout: typeof resolveLabelRowLayout;
  createLabelFreeOrder: typeof createLabelFreeOrder;
  buildLabelDisplay: typeof buildLabelDisplay;
  createLabelRowModel: typeof createLabelRowModel;
  wrapRowModelWithLabelRows: typeof wrapRowModelWithLabelRows;
  resolveStickyLabel: typeof resolveStickyLabel;
};

export type ColumnFilteringFeature = {
  createColumnFilterStage: <T>() => ColumnFilterStage<T>;
};

export type AutoHeightFeature = {
  createAutoHeightMeasurer: <T>() => AutoHeightMeasurer<T>;
  buildRowHeightStore: typeof buildRowHeightStore;
  createAutoHeightRowMetrics: typeof createAutoHeightRowMetrics;
};

const EMPTY_FIND_INDEX: FindIndex = new Map();
const CLOSED_FIND_SNAPSHOT: FindSnapshot = {
  open: false,
  query: '',
  matches: [],
  index: EMPTY_FIND_INDEX,
  currentIndex: null,
  scanning: false,
  truncated: false,
  focusRequest: 0,
};
const noop = () => {};
const unsubscribeNoop = () => noop;

// find が無いときの代役: 常に閉じたまま(開く操作は何もしない)。
export const createInertFindController = <T,>(): FindController<T> => ({
  update: noop,
  open: noop,
  close: noop,
  setQuery: noop,
  next: noop,
  prev: noop,
  continueAfter: noop,
  navigateAfterRescan: noop,
  subscribe: unsubscribeNoop,
  getSnapshot: () => CLOSED_FIND_SNAPSHOT,
  dispose: noop,
});

// 追加(1.12.0): findReplace が無いときの代役: 置換の段を出さず、置換は何もしない。
const INERT_FIND_REPLACE_SNAPSHOT: FindReplaceSnapshot = {
  expanded: false,
  replacement: '',
  scope: null,
  running: false,
  notice: null,
  noticeId: 0,
};
const NO_REPLACE_RESULT = { replaced: 0, skipped: 0 };
export const createInertFindReplaceController = <T,>(): FindReplaceController<T> => ({
  update: noop,
  open: noop,
  setExpanded: noop,
  setReplacement: noop,
  setScopeEnabled: () => false,
  replaceCurrent: () => NO_REPLACE_RESULT,
  replaceAll: () => Promise.resolve(NO_REPLACE_RESULT),
  subscribe: unsubscribeNoop,
  getSnapshot: () => INERT_FIND_REPLACE_SNAPSHOT,
  dispose: noop,
});

// totalRow が無いときの代役: 常に空(シェルは合計行が無効なら呼ばない)。
const EMPTY_TOTAL_ROW_CELLS: TotalRowCells = new Map();
export const createInertTotalRowCellsResolver =
  <T,>(): TotalRowCellsResolver<T> =>
  () =>
    EMPTY_TOTAL_ROW_CELLS;

// imeDirectInput が無いときの代役: 何もしない(入力受けも描画されない)。
export const createInertImeInputController = (): ImeInputController => ({
  update: noop,
  attach: noop,
  dispose: noop,
});

// conditionalFormat が無いときの代役: 常に空(条件付き書式は描かれないので集計しない)。
const EMPTY_CONDITIONAL_FORMAT_STATS: ConditionalFormatStatsMap = new Map();
export const createInertConditionalFormatStatsResolver =
  <T,>(): ConditionalFormatStatsResolver<T> =>
  () =>
    EMPTY_CONDITIONAL_FORMAT_STATS;

// motionExtras が無いときの代役: 変更セルを強調しない。
export const createInertChangeHighlightController = <T,>(): ChangeHighlightController<T> => ({
  update: noop,
  dispose: noop,
});

// export が無いときの代役: 何も出力しない(exportCsv は空文字(bom 指定時は BOM だけ)、getExportData は空、
//   downloadCsv は何もしない)。
export const createInertExportCommands = <T,>(): ExportCommands<T> => ({
  exportCsv: (options) => (options?.bom ? '\uFEFF' : ''),
  downloadCsv: noop,
  getExportData: () => ({ columns: [], rows: [] }),
});

// autoHeight が無いときの代役: 測らない(縦レイアウトも行の高さを固定のまま扱う)。
const ZERO_AUTO_HEIGHT_SNAPSHOT: AutoHeightMeasureSnapshot = { version: 0, nonce: 0 };
export const createInertAutoHeightMeasurer = <T,>(): AutoHeightMeasurer<T> => ({
  update: noop,
  getSnapshot: () => ZERO_AUTO_HEIGHT_SNAPSHOT,
  subscribe: unsubscribeNoop,
  measuredHeights: new Map(),
  dispose: noop,
});

// filtering が無いときの代役: 日付の変わり目を見張らない(相対日付プリセットは使われない)。
export const createInertDateRolloverStore = (): DateRolloverStore => ({
  update: noop,
  getSnapshot: () => '',
  subscribe: unsubscribeNoop,
  dispose: noop,
});

// serverSide が無いときの代役: 保存状態を表示しない(書き戻しが起きない)。
export const createInertSaveStatusController = (): SaveStatusController => ({
  update: noop,
  handle: noop,
  dispose: noop,
});

// 追加(1.8.0 / 変更の追跡): changeTracking が無いときの代役: 何も控えない(印も一覧も無い)。
const INERT_CHANGE_TRACKER_SNAPSHOT: ChangeTrackerSnapshot = {
  version: 0,
  rowCount: 0,
  cellCount: 0,
  addedCount: 0,
  removedCount: 0,
};
export const createInertChangeTracker = <T,>(): ChangeTracker<T> => ({
  update: noop,
  noteGridRowsChange: noop,
  getUnsavedCells: () => undefined,
  getUnsavedRowKeys: () => [],
  isAddedRow: () => false,
  getSummary: () => ({ rowCount: 0, cellCount: 0 }),
  getSavedValue: () => undefined,
  getChanges: (): GridChanges<T> => ({ rows: [], rowCount: 0, cellCount: 0 }),
  markChangesSaved: noop,
  revertChanges: noop,
  revert: noop,
  absorbSavedRows: (_current, saved) => saved,
  notifyChanges: noop,
  getTrackedColumns: () => new Map(),
  getSnapshot: () => INERT_CHANGE_TRACKER_SNAPSHOT,
  subscribe: unsubscribeNoop,
  dispose: noop,
});

// 追加(1.10.0 / Excel のキー): excelShortcuts が無いときの代役: キーを使わない(一括入力はシェルがエディタへ渡さない)。
export const createInertExcelShortcutCommands = <T,>(): ExcelShortcutCommands<T> => ({
  update: noop,
  handleKeyDown: () => false,
  commitToSelection: () => ({ status: 'noop' }),
});

// 追加(1.15.0 / ページ送り): pagination が無いときの代役: ページを区切らない(今のページは null)。
export const createInertPaginationController = <T,>(): PaginationController<T> => ({
  resolveWindow: () => null,
  wrapRowModel: (base) => base,
  update: noop,
  notify: noop,
  setPage: noop,
  setPageSize: noop,
  applyState: noop,
  getPageInfo: () => null,
  currentWindow: () => null,
  reveal: (row) => row,
  toAbsolute: (row) => row,
  dispose: noop,
});

// 追加(1.10.0 / 入力行): newRow が無いときの代役: 入力行を足さない。
export const createInertNewRowController = <T,>(): NewRowController<T> => ({
  update: noop,
  wrapRowModel: (base) => base,
  confineSelection: (state) => state,
  discardAt: () => false,
  commitDraft: () => false,
  commitFromLastColumn: () => false,
  notifyDraft: () => {},
  dispose: noop,
});

// 追加(1.16.0 / セルの結合): cellSpan が無いときの代役: 結ばない(logic/cellSpans を import しない)。
export const INERT_CELL_SPAN_INDEX: CellSpanIndex = {
  active: false,
  getSpan: () => null,
  isCovered: () => false,
  expandRect: (rect) => rect,
  forEachSpan: noop,
  spansIn: () => [],
};
export const createInertCellSpanController = <T,>(): CellSpanController<T> => ({
  resolve: () => INERT_CELL_SPAN_INDEX,
  resolveFull: () => INERT_CELL_SPAN_INDEX,
  update: noop,
  current: () => INERT_CELL_SPAN_INDEX,
  followState: (_previous, next) => next,
  refollow: (state) => state,
  entryFor: () => null,
  reconcileWrites: (_prevRows, nextRows) => nextRows,
  scopeWrites: (_area, run) => run(),
  rawStart: (start) => start,
  rawEnd: (end) => end,
  warnings: () => [],
  dispose: noop,
});

// 追加(1.19.0 / 複数の範囲): multiRangeSelection が無いときの代役: 何も見張らない(足した範囲は作られない)。
export const createInertMultiRangeSelectionController = <T,>(): MultiRangeSelectionController<T> => ({
  update: noop,
  dispose: noop,
});