// 開発時の警告(段階 3-1)。React 版と同じ条件・同じ文言・同じ回数で console.warn します。
//   - 機能セットに無い機能の prop(React 版の hooks/useUnregisteredFeatureWarnings.ts の表と同じ)。1 つの prop につき 1 回。
//   - 機能セットに無い機能のメソッド(exportCsv / downloadCsv / getExportData / openFilterManager。React 版の
//     features/resolve.ts の代役)と、フィルターの機能が無いのに入ったフィルターの状態。それぞれ 1 回。
//   - シェルの警告(React 版の GridShell.tsx): サーバーサイドで rowGroup / 行のグループ化とラベル行の併用 /
//     auto-height が使えない(サーバーサイド・行数の上限)/ 展開行が描けない高さ / サーバーサイドの moveRow()。
//   判定は利用側のバンドラが置き換える process.env.NODE_ENV で行い、本番では何もしない関数に差し替わります(警告の処理と
//   prop の判定表ごと消える)。React 版と core と同じ(import.meta.env.DEV はライブラリのビルド時に固定されるので使わない)。
//   React 版の「コンポーネントの中で createSpreadsheetGrid を呼んで描くたびに作り直している」の警告は入れません(Solid の
//   部品の関数は 1 回しか呼ばれないので、部品の中で呼んでも描き直しのたびに作り直すことは無い)。
import { createEffect, createMemo } from 'solid-js';
import { AUTO_HEIGHT_MAX_ROWS } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/verticalGeometry';
import { isSearchSelectEditor } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/selectEditorState';
import { isMultiSelectEditor } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/multiSelect';
import { isDateTimeEditor } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/columnEditor';
import { resolveStaticColumnEditor } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/columnEditor';
import {
  resolveExcelShortcuts,
  usesExcelShortcutCommands,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/excelShortcuts';
import { createInertExportCommands } from '@ishibashi0112/spreadsheet-grid-core/internal/engine/features';
import {
  warnUnregisteredFeatureMethod,
  warnUnregisteredFeatureProps,
  warnUnregisteredFeatureState,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/featureWarnings';
import type { GridFeatureName, SolidGridFeatures } from './features/types';
import type { SpreadsheetGridProps } from './model/gridTypes';

// 型だけの宣言です(利用側のバンドラが process.env.NODE_ENV を文字列へ置き換える)。
declare const process: { env: { NODE_ENV?: string } };

const noop = () => {};

// 値が変わったときだけ effect を走らせる(React 版の useEffect の deps と同じ)。Solid 2.0 の createEffect は compute の値を
//   比べない(compute が読む memo が新しいオブジェクトを返すたびに、値が同じでも effect が走る)ので、compute を memo
//   (=== で比べる)に通してからつなぐ。
const createChangeEffect = <V>(compute: () => V, effect: (value: V) => void): void => {
  createEffect(createMemo(compute), effect, { name: 'devWarning' });
};

type FeaturePropCheck = {
  prop: string;
  // features: 機能セット(ほかの機能がその prop を使うときに警告しないため)。
  isUsed: <T extends object>(props: SpreadsheetGridProps<T>, features: SolidGridFeatures) => boolean;
};

// 機能ごとの「その機能の prop が使われているか」(React 版の FEATURE_PROPS と同じ。機能を足すと型がここへの追加を求めます)。
const FEATURE_PROPS: { [K in GridFeatureName]-?: readonly FeaturePropCheck[] } = {
  find: [{ prop: 'find', isUsed: (props) => props.find !== undefined && props.find !== false }],
  // 追加(1.12.0 / 検索と置換): find={{ replace: true }}(機能が無いと検索だけ。React 版と同じ)。
  findReplace: [
    {
      prop: 'find.replace',
      isUsed: (props) => typeof props.find === 'object' && props.find !== null && props.find.replace === true,
    },
  ],
  // 追加(1.12.0 / 書式つきのコピー): copyFormat="rich"(機能が無いと TSV だけ)。
  richCopy: [{ prop: 'copyFormat', isUsed: (props) => props.copyFormat === 'rich' }],
  fillHandle: [{ prop: 'fillHandle', isUsed: (props) => Boolean(props.fillHandle) }],
  // 列の並べ替えは onColumnsChange で有効になる(リサイズ等と共通の prop なので、それでは警告しない)。
  columnReorder: [{ prop: 'columnDragMotion', isUsed: (props) => props.columnDragMotion !== undefined }],
  rowDrag: [{ prop: 'enableRowDrag', isUsed: (props) => props.enableRowDrag === true }],
  scrollHint: [{ prop: 'scrollHint', isUsed: (props) => props.scrollHint !== undefined && props.scrollHint !== false }],
  imeDirectInput: [{ prop: 'imeDirectInput', isUsed: (props) => props.imeDirectInput === true }],
  // 列の select エディタの search(loadOptions / allowFreeText は search の既定を true にする)。どれか 1 列でも検索できる選択
  //   エディタなら警告する(React 版と同じ)。
  selectSearch: [
    {
      prop: 'columns[].editor.search / loadOptions / allowFreeText',
      isUsed: (props) => props.columns.some((column) => isSearchSelectEditor(resolveStaticColumnEditor(column))),
    },
  ],
  // 追加(1.11.0): time / datetime / date の picker: 'calendar' のエディタ(React 版と同じ)。
  dateTimeEditors: [
    {
      prop: "columns[].editor.type 'time' / 'datetime' / picker: 'calendar'",
      isUsed: (props) => props.columns.some((column) => isDateTimeEditor(resolveStaticColumnEditor(column))),
    },
  ],
  // 追加(1.11.0 / 複数選択): multiple: true の select(React 版と同じ)。
  multiSelect: [
    {
      prop: 'columns[].editor.multiple',
      isUsed: (props) => props.columns.some((column) => isMultiSelectEditor(resolveStaticColumnEditor(column))),
    },
  ],
  // 変更の追跡(React 版と同じ)。
  changeTracking: [
    {
      prop: 'trackChanges',
      // 変更(1.10.0): オブジェクトの形({ rows: true } / {})も指定したことになります。
      isUsed: (props) => props.trackChanges === true || (typeof props.trackChanges === 'object' && props.trackChanges !== null),
    },
    { prop: 'onChangesChange', isUsed: (props) => props.onChangesChange !== undefined },
  ],
  // 追加(1.13.0 / 差分の表示): trackChanges の baseline(機能が無いと 1.8.0 の変更の追跡。React 版と同じ)。
  diffView: [
    {
      prop: 'trackChanges.baseline',
      isUsed: (props) =>
        typeof props.trackChanges === 'object' && props.trackChanges !== null && props.trackChanges.baseline !== undefined,
    },
  ],
  // 追加(1.13.0 / 範囲の飾り)
  rangeDecorations: [{ prop: 'rangeDecorations', isUsed: (props) => (props.rangeDecorations?.length ?? 0) > 0 }],
  // 追加(1.15.0 / ページ送り)
  pagination: [{ prop: 'pagination', isUsed: (props) => props.pagination !== undefined && props.pagination !== false }],
  // 追加(1.16.0 / セルの結合): どれか 1 列でも spanRows / colSpan を書いたら(機能が無いとふつうのセルで描く)。
  cellSpan: [
    {
      prop: 'columns[].spanRows / colSpan',
      isUsed: (props) =>
        props.columns.some(
          (column) => (column.spanRows !== undefined && column.spanRows !== false) || typeof column.colSpan === 'function',
        ),
    },
  ],
  // 追加(1.19.0 / 複数の範囲)
  multiRangeSelection: [{ prop: 'multiRangeSelection', isUsed: (props) => props.multiRangeSelection === true }],
  // 追加(1.10.0 / Excel のキー): 切り取り以外のキーを効かせたとき(切り取りは本体なので、既定の省略では警告しない)。
  excelShortcuts: [
    {
      prop: 'excelShortcuts',
      isUsed: (props) => usesExcelShortcutCommands(resolveExcelShortcuts(props.excelShortcuts)),
    },
  ],
  // 追加(1.10.0 / 入力行)。
  newRow: [{ prop: 'newRow', isUsed: (props) => props.newRow !== undefined && props.newRow !== false }],
  totalRow: [{ prop: 'totalRow', isUsed: (props) => props.totalRow !== undefined && props.totalRow !== false }],
  pinnedRows: [
    { prop: 'pinnedTopRows', isUsed: (props) => (props.pinnedTopRows?.length ?? 0) > 0 },
    { prop: 'pinnedBottomRows', isUsed: (props) => (props.pinnedBottomRows?.length ?? 0) > 0 },
  ],
  columnGroups: [{ prop: 'columnGroups', isUsed: (props) => (props.columnGroups?.length ?? 0) > 0 }],
  // 追加(1.17.0 / 見出しのフィルター欄)
  headerFilters: [
    { prop: 'headerFilters', isUsed: (props) => props.headerFilters !== undefined && props.headerFilters !== false },
    { prop: 'headerFilterHeight', isUsed: (props) => props.headerFilterHeight !== undefined },
  ],
  columnAutosize: [
    {
      prop: 'autoSizeColumns',
      isUsed: (props) => props.autoSizeColumns !== undefined && props.autoSizeColumns !== false,
    },
  ],
  // 変更(1.18.0): 'standard' も右クリックメニューの窓を使う。
  contextMenu: [
    {
      prop: 'enableContextMenu',
      isUsed: (props) => props.enableContextMenu === true || props.enableContextMenu === 'standard',
    },
  ],
  // 追加(1.18.0 / 右クリックの標準の項目): 'standard' は標準の項目の機能も要る(getContextMenuItems が名前を返すときも要るが、
  //   関数の戻り値は描く前に分からないので、名前を返す表は開いたときに項目が出ないことで分かる = ガイドに書く。React 版と同じ)。
  standardContextMenu: [
    // 変更(1.18.0 の点検 MN2-05): 名前を分けて、contextMenu の警告と一緒に出す(同じ prop の名前だと 1 回目しか出なかった)。
    { prop: 'enableContextMenu="standard"', isUsed: (props) => props.enableContextMenu === 'standard' },
  ],
  // 追加(1.18.0 / 画面で書けるメモ)
  cellNotes: [
    { prop: 'cellNotes', isUsed: (props) => props.cellNotes !== undefined },
    { prop: 'onCellNotesChange', isUsed: (props) => props.onCellNotesChange !== undefined },
  ],
  // 列メニューは既定で有効なので、明示した true だけ警告する。ツールパネルがあれば enableColumnMenu はその「列」タブの
  //   有無に効くので警告しない。
  columnMenu: [
    {
      prop: 'enableColumnMenu',
      isUsed: (props, features) => props.enableColumnMenu === true && features.toolPanel === undefined,
    },
  ],
  // ツールパネルは専用の prop を持たない。ハンドルの openFilterManager は呼ばれた時点で警告する(下の withOpenToolPanelWarnings)。
  toolPanel: [],
  conditionalFormat: [
    {
      prop: 'columns[].conditionalFormat',
      isUsed: (props) => props.columns.some((column) => column.conditionalFormat !== undefined),
    },
  ],
  // 既定 true の prop なので、明示して true を渡したときだけ警告する。
  selectionAggregates: [{ prop: 'showSelectionAggregates', isUsed: (props) => props.showSelectionAggregates === true }],
  motionExtras: [
    { prop: 'highlightChanges', isUsed: (props) => props.highlightChanges === true },
    { prop: 'showCopyRange', isUsed: (props) => props.showCopyRange === true },
    { prop: 'hoverHighlight', isUsed: (props) => props.hoverHighlight === 'cross' },
  ],
  // エクスポートは prop ではなくメソッドなので、呼ばれた時点で警告する(下の inertExportFeature)。
  export: [],
  filtering: [
    { prop: 'enableColumnFilter', isUsed: (props) => props.enableColumnFilter === true },
    { prop: 'enableGlobalFilter', isUsed: (props) => props.enableGlobalFilter === true },
    {
      prop: 'columns[].filterType',
      isUsed: (props) => props.enableColumnFilter !== false && props.columns.some((column) => column.filterType !== undefined),
    },
    // 追加(1.17.0 / 2 つの条件)
    {
      prop: 'filterConditions',
      isUsed: (props) => props.filterConditions === 2 || props.columns.some((column) => column.filterConditions === 2),
    },
    // 見出しのフィルター欄も列フィルターの機能が要る(無いと欄の段を描かない。1.17.0 の実アプリの点検 HF2-10 = 警告が
    //   headerFilters に触れず、何を足せばよいか分からなかった)。
    { prop: 'headerFilters', isUsed: (props) => props.headerFilters !== undefined && props.headerFilters !== false },
    { prop: 'manualFiltering', isUsed: (props) => props.manualFiltering === true },
    { prop: 'getFilterOptions', isUsed: (props) => props.getFilterOptions !== undefined },
    { prop: 'showFilterChipBar', isUsed: (props) => props.showFilterChipBar === true },
    { prop: 'renderFilterDateInput', isUsed: (props) => props.renderFilterDateInput !== undefined },
    { prop: 'showTopBarFilter', isUsed: (props) => props.showTopBarFilter === true },
    { prop: 'globalFilterPlaceholder', isUsed: (props) => props.globalFilterPlaceholder !== undefined },
    { prop: 'globalFilterIcon', isUsed: (props) => props.globalFilterIcon !== undefined },
  ],
  serverSide: [
    { prop: 'dataSource', isUsed: (props) => props.dataSource !== undefined },
    { prop: 'serverSideRefreshToken', isUsed: (props) => props.serverSideRefreshToken !== undefined },
    { prop: 'serverSideRefetch', isUsed: (props) => props.serverSideRefetch !== undefined },
    { prop: 'onServerSideLoadError', isUsed: (props) => props.onServerSideLoadError !== undefined },
    { prop: 'onServerSideWriteError', isUsed: (props) => props.onServerSideWriteError !== undefined },
    { prop: 'showSaveStatus', isUsed: (props) => props.showSaveStatus === true },
  ],
  autoHeight: [{ prop: 'autoHeight', isUsed: (props) => props.autoHeight === true }],
  labelRow: [{ prop: 'labelRow', isUsed: (props) => props.labelRow !== undefined }],
  // ツリーデータ(React 版と同じ)。
  treeData: [
    { prop: 'treeData', isUsed: (props) => props.treeData !== undefined },
    { prop: 'onTreeRowOpenChange', isUsed: (props) => props.onTreeRowOpenChange !== undefined },
  ],
  // 列の rowGroup。サーバーサイドで動くとき(dataSource と serverSide の機能がある)は grouping を入れても効かない(別に
  //   警告が出る)ので勧めない。serverSide の機能が無ければ dataSource は外されて clientSide になるので警告する。
  grouping: [
    {
      prop: 'columns[].rowGroup',
      isUsed: (props, features) =>
        props.columns.some((column) => column.rowGroup === true) &&
        (props.dataSource === undefined || features.serverSide === undefined),
    },
  ],
};

// 機能セットに無い機能の prop の警告(createSpreadsheetGrid が作る部品の先頭で呼ぶ。props は機能が無いときの置き換えの前)。
//   警告の対象を「機能:prop」の文字列のキーへ畳み、中身が変わったときだけ警告する(React 版と同じ)。
function createUnregisteredFeatureWarningsInDev<T extends object>(
  props: SpreadsheetGridProps<T>,
  features: SolidGridFeatures,
): void {
  createChangeEffect(
    () =>
      (Object.keys(FEATURE_PROPS) as GridFeatureName[])
        .filter((name) => features[name] === undefined)
        .flatMap((name) =>
          FEATURE_PROPS[name].filter((check) => check.isUsed(props, features)).map((check) => `${name}:${check.prop}`),
        )
        .join(','),
    (missingKey) => {
      if (missingKey === '') {
        return;
      }
      for (const entry of missingKey.split(',')) {
        const separator = entry.indexOf(':');
        warnUnregisteredFeatureProps([entry.slice(separator + 1)], entry.slice(0, separator));
      }
    },
  );
}

export const createUnregisteredFeatureWarnings: typeof createUnregisteredFeatureWarningsInDev =
  process.env.NODE_ENV === 'production' ? noop : createUnregisteredFeatureWarningsInDev;

// エクスポートが無い構成の代役: 何も出力しない(エンジンの代役と同じ)うえで、呼ばれたら 1 回だけ警告する(React 版の
//   features/resolve.ts の inertExportFeature と同じ)。
const inertExportFeature: NonNullable<SolidGridFeatures['export']> = {
  createExportCommands: <T>() => {
    const inert = createInertExportCommands<T>();
    return {
      exportCsv: (options) => {
        warnUnregisteredFeatureMethod('exportCsv', 'export');
        return inert.exportCsv(options);
      },
      downloadCsv: (filename, options) => {
        warnUnregisteredFeatureMethod('downloadCsv', 'export');
        inert.downloadCsv(filename, options);
      },
      getExportData: (options) => {
        warnUnregisteredFeatureMethod('getExportData', 'export');
        return inert.getExportData(options);
      },
    };
  },
};

// 開発時だけ、エクスポートの無い機能セットへ警告する代役を入れます(本番は機能セットのまま = エンジンの代役)。
export const withMethodWarningFeatures = (features: SolidGridFeatures): SolidGridFeatures =>
  process.env.NODE_ENV !== 'production' && features.export === undefined
    ? { ...features, export: inertExportFeature }
    : features;

type OpenToolPanel = (tab: 'filter' | 'columns' | 'sort') => void;

// ハンドルの openFilterManager などがツールパネルを開く関数に、足りない機能の警告を足します(React 版の features/resolve.ts の
//   createInertToolPanelFeature / withFilterManagerWarning と同じ)。
//   - パネルを作っていない(ツールパネルが無い / 列メニューもフィルターも無く入口が無い): 呼ばれたら警告して何もしない。
//     足すべき機能はツールパネルが無ければ toolPanel、あればフィルターのタブに要る filtering。
//   - パネルはあるがフィルターが無い(列メニューはある): フィルターのタブを開こうとしたら filtering を警告して、そのまま渡す。
function withOpenToolPanelWarningsInDev(open: OpenToolPanel | undefined, features: SolidGridFeatures): OpenToolPanel {
  if (open === undefined) {
    const missing = features.toolPanel === undefined ? 'toolPanel' : 'filtering';
    return () => {
      warnUnregisteredFeatureMethod('openFilterManager', missing);
    };
  }
  if (features.filtering !== undefined) {
    return open;
  }
  return (tab) => {
    if (tab === 'filter') {
      warnUnregisteredFeatureMethod('openFilterManager', 'filtering');
    }
    open(tab);
  };
}

export const withOpenToolPanelWarnings: typeof withOpenToolPanelWarningsInDev =
  process.env.NODE_ENV === 'production' ? (open) => open ?? noop : withOpenToolPanelWarningsInDev;

// グリッド 1 つにつき種類(id)ごとに 1 回だけ出します(React 版の warnOncePerGrid)。
const warnOncePerGrid = (warned: Set<string>, id: string, message: string) => {
  if (warned.has(id)) {
    return;
  }
  warned.add(id);
  console.warn(message);
};

export type ShellDevWarningArgs = {
  // 機能セットにフィルターがあるか(無いのにフィルターの状態が入ったら警告する)。
  filteringAvailable: boolean;
  isServerSide: () => boolean;
  groupColumnCount: () => number;
  rowGroupingActive: () => boolean;
  labelRowEnabled: () => boolean;
  autoHeight: () => boolean;
  hasAutoHeightColumn: () => boolean;
  viewRowCount: () => number;
  detailRowEnabled: () => boolean;
  detailExtraCount: () => number;
  detailActive: () => boolean;
  // 物理ボディ高さの上限(Firefox だけ下げる。警告の文に出す)。
  maxBodyPx: () => number;
  globalFilterText: () => string;
  columnFilterCount: () => number;
  // 追加(1.8.0): trackChanges が効かない理由(機能があり trackChanges を指定したときだけ。効くなら null)。
  trackChangesUnavailable: () => 'serverSide' | 'rowKeyGetter' | 'onRowsChange' | null;
  // 追加(1.10.0 / 入力行): 入力行が出ない理由(機能があり newRow を指定したときだけ。出るなら null)。
  newRowUnavailable: () => 'serverSide' | 'rowGroup' | { missing: string } | null;
  // 追加(1.12.0 / 検索と置換): find={{ replace: true }} を serverSide で使った(機能があるときだけ)。
  findReplaceOnServerSide: () => boolean;
  // 追加(1.18.0 / 画面で書けるメモ): cellNotes / onCellNotesChange を渡したのに rowKeyGetter が無い(機能があるときだけ)。
  cellNotesWithoutRowKeyGetter: () => boolean;
  // 追加(1.9.0 / ツリーデータ): ツリーデータの警告(一緒に使えないもの・効かない理由・木の形の問題)。id ごとに 1 回。
  treeDataWarnings: () => readonly { id: string; message: string }[];
  // 追加(1.16.0 / セルの結合): 結合の警告(serverSide では結ばない)。id ごとに 1 回。
  cellSpanWarnings: () => readonly { id: string; message: string }[];
  // 追加(1.11.0 / 複数選択): 複数選択の列の警告(allowFreeText / fillRow / rowGroup)。id ごとに 1 回。
  multiSelectWarnings: () => readonly { id: string; message: string }[];
  // 追加(1.13.0 / 差分の表示): showRemoved を行のグループ化・ラベル行・ツリーデータと一緒に使った(削除の行を表に出さない)。
  diffShowRemovedBlocked: () => boolean;
  // 追加(1.13.0 / 範囲の飾り): 飾りの数(機能があるときだけ。多すぎると 1 回警告する)と、警告する数。
  rangeDecorationCount: () => number;
  rangeDecorationWarnCount: number;
  // 追加(1.13.0 のレビュー DA-6): rowKeyGetter が無いときの警告の文(機能が無ければ undefined)と、rowKeyGetter があるか。
  rangeDecorationWithoutRowKeysWarning: string | undefined;
  hasRowKeyGetter: () => boolean;
  // 追加(1.15.0 / ページ送り): autoPageSize を autoHeight の表で使った(pageSize で区切る)。
  autoPageSizeWithAutoHeight: () => boolean;
};

// シェルの警告(React 版の GridShell.tsx の useEffect と同じ条件と回数)。
function createShellDevWarningsInDev(args: ShellDevWarningArgs): void {
  // サーバーサイドで rowGroup の列があるとき(例外は投げず、グループ化を無視して表示する)。React 版は [isServerSide,
  //   groupColumns.length] が変わるたびに出す。
  createChangeEffect(
    () => (args.isServerSide() ? args.groupColumnCount() : 0),
    (count) => {
      if (count > 0) {
        console.warn(
          '[SpreadsheetGrid] serverSide(dataSource)では行グルーピング(rowGroup)は未対応です。rowGroup 指定を無視して通常表示します。\n' +
            '[SpreadsheetGrid] Row grouping (rowGroup) is not supported with serverSide (dataSource). rowGroup is ignored and rows are shown ungrouped.',
        );
      }
    },
  );
  // 行のグループ化とラベル行の併用(グループ化している間はラベル行を出さない)。
  createChangeEffect(
    () => args.rowGroupingActive() && args.labelRowEnabled(),
    (both) => {
      if (both) {
        console.warn(
          '[SpreadsheetGrid] 行グルーピング(rowGroup)とラベル行(labelRow)は併用できません。rowGroup 有効中はラベル行を表示しません。\n' +
            '[SpreadsheetGrid] Row grouping (rowGroup) cannot be combined with label rows (labelRow). Label rows are hidden while rows are grouped.',
        );
      }
    },
  );
  const warned = new Set<string>();
  // auto-height が使えないとき(サーバーサイド / 行数の上限。uniform の行の高さにする)。
  createChangeEffect(
    () =>
      args.autoHeight() && args.hasAutoHeightColumn()
        ? args.isServerSide()
          ? 'serverSide'
          : args.viewRowCount() > AUTO_HEIGHT_MAX_ROWS
            ? args.viewRowCount()
            : null
        : null,
    (reason) => {
      if (reason === 'serverSide') {
        warnOncePerGrid(
          warned,
          'autoHeightServerSide',
          '[SpreadsheetGrid] serverSide(dataSource)では auto-height は未対応です(未ロード行の高さが不明なため)。uniform 行高にフォールバックします。\n' +
            '[SpreadsheetGrid] auto-height is not supported with serverSide (dataSource) because rows that are not loaded have no height. Falling back to a uniform row height.',
        );
      } else if (typeof reason === 'number') {
        warnOncePerGrid(
          warned,
          'autoHeightMaxRows',
          `[SpreadsheetGrid] auto-height は ${AUTO_HEIGHT_MAX_ROWS} 行までです(現在 ${reason} 行)。uniform 行高にフォールバックします。\n` +
            `[SpreadsheetGrid] auto-height supports up to ${AUTO_HEIGHT_MAX_ROWS} rows (currently ${reason}). Falling back to a uniform row height.`,
        );
      }
    },
  );
  // 追加(1.15.0 / ページ送り): autoPageSize は行の高さが変わる表では使えない(pageSize で区切る)。
  createChangeEffect(args.autoPageSizeWithAutoHeight, (conflict) => {
    if (conflict) {
      warnOncePerGrid(
        warned,
        'autoPageSizeAutoHeight',
        '[SpreadsheetGrid] pagination の autoPageSize は autoHeight(行の高さが変わる表)では使えません。pageSize で区切ります。\n' +
          '[SpreadsheetGrid] pagination.autoPageSize does not work with autoHeight (rows of varying height). The grid uses pageSize instead.',
      );
    }
  });
  // 展開行が描けない高さ(行の高さの合計 + 帯の高さが上限を超える。開いた状態は保つ)。
  createChangeEffect(
    () => args.detailRowEnabled() && args.detailExtraCount() > 0 && !args.detailActive(),
    (overflow) => {
      if (overflow) {
        warnOncePerGrid(
          warned,
          'detailMaxBody',
          `[SpreadsheetGrid] 展開行は論理全高(行高合計 + 帯高)が ${args.maxBodyPx()}px 以内のときだけ描画します(行数上限超過)。展開状態は保持されますが帯は描かれません。\n` +
            `[SpreadsheetGrid] Detail rows are drawn only while the total height (rows + details) is at most ${args.maxBodyPx()}px (too many rows). The expanded state is kept, but the details are not drawn.`,
        );
      }
    },
  );
  // 追加(1.8.0): trackChanges が効かないとき(サーバーサイド / rowKeyGetter・onRowsChange が無い。React 版と同じ条件と文言)。
  //   変更(1.8.0 の実アプリでの点検 C1-06): 種類ごとにグリッド 1 つで 1 回だけ(React 版と同じ)。
  const trackChangesWarned = new Set<string>();
  createChangeEffect(args.trackChangesUnavailable, (reason) => {
    if (reason === null || trackChangesWarned.has(reason)) {
      return;
    }
    trackChangesWarned.add(reason);
    if (reason === 'serverSide') {
      console.warn(
        '[SpreadsheetGrid] trackChanges は serverSide(dataSource)では使えません(印も getChanges() も出ません)。\n' +
          '[SpreadsheetGrid] trackChanges does not work with serverSide (dataSource). No marks are shown and getChanges() is empty.',
      );
    } else if (reason === 'rowKeyGetter') {
      console.warn(
        '[SpreadsheetGrid] trackChanges には rowKeyGetter が要ります(行のキーで変更を追うため。指定するまで何もしません)。\n' +
          '[SpreadsheetGrid] trackChanges needs rowKeyGetter (changes are tracked by row key). It does nothing until you set it.',
      );
    } else if (reason === 'onRowsChange') {
      console.warn(
        '[SpreadsheetGrid] trackChanges には onRowsChange が要ります(グリッドで直した行を受け取るため。指定するまで何もしません)。\n' +
          '[SpreadsheetGrid] trackChanges needs onRowsChange (to receive the rows edited in the grid). It does nothing until you set it.',
      );
    }
  });
  // 追加(1.12.0): 置換を serverSide で使ったとき(React 版の GridShell.tsx と同じ id・文言で、グリッド 1 つにつき 1 回)。
  const findReplaceWarned = new Set<string>();
  createChangeEffect(args.findReplaceOnServerSide, (onServerSide) => {
    if (onServerSide) {
      warnOncePerGrid(
        findReplaceWarned,
        'findReplaceServerSide',
        '[SpreadsheetGrid] find の replace は serverSide(dataSource)では使えません(検索だけを出します)。\n' +
          '[SpreadsheetGrid] find.replace does not work with serverSide (dataSource). Only find is shown.',
      );
    }
  });
  // 追加(1.18.0): メモに rowKeyGetter が無いとき(React 版の GridShell.tsx と同じ id・文言で、グリッド 1 つにつき 1 回)。
  const cellNotesWarned = new Set<string>();
  createChangeEffect(args.cellNotesWithoutRowKeyGetter, (missing) => {
    if (missing) {
      warnOncePerGrid(
        cellNotesWarned,
        'cellNotesRowKeyGetter',
        '[SpreadsheetGrid] cellNotes には rowKeyGetter が要ります(メモを行のキーで持つため。指定するまでメモは出ません)。\n' +
          '[SpreadsheetGrid] cellNotes needs rowKeyGetter (notes are kept by row key). No notes are shown until you set it.',
      );
    }
  });
  // 追加(1.10.0): 入力行が出ないとき(React 版の GridShell.tsx と同じ id・文言で、グリッド 1 つにつき 1 回ずつ)。
  const newRowWarned = new Set<string>();
  createChangeEffect(
    () => {
      const reason = args.newRowUnavailable();
      return reason === null || typeof reason === 'string' ? reason : `missing:${reason.missing}`;
    },
    (reason) => {
      if (reason === 'serverSide') {
        warnOncePerGrid(
          newRowWarned,
          'newRowServerSide',
          '[SpreadsheetGrid] newRow は serverSide(dataSource)では使えません(入力行は出ません。行はサーバーに足してから取り直します)。\n' +
            '[SpreadsheetGrid] newRow does not work with serverSide (dataSource). No entry row is shown; add rows on the server and refetch.',
        );
      } else if (reason === 'rowGroup') {
        warnOncePerGrid(
          newRowWarned,
          'newRowRowGroup',
          '[SpreadsheetGrid] newRow は行のグループ化(rowGroup)と一緒には使えません(入力行は出ません)。\n' +
            '[SpreadsheetGrid] newRow does not work together with row grouping (rowGroup). No entry row is shown.',
        );
      } else if (reason !== null) {
        const missing = reason.slice('missing:'.length);
        warnOncePerGrid(
          newRowWarned,
          'newRowMissing',
          `[SpreadsheetGrid] newRow には ${missing} が要ります(指定するまで入力行は出ません)。\n` +
            `[SpreadsheetGrid] newRow needs ${missing}. No entry row is shown until you set it.`,
        );
      }
    },
  );
  // ツリーデータの警告(React 版の GridShell.tsx と同じ id で、グリッド 1 つにつき 1 回ずつ)。
  const treeDataWarned = new Set<string>();
  createChangeEffect(args.treeDataWarnings, (warnings) => {
    for (const warning of warnings) {
      warnOncePerGrid(treeDataWarned, warning.id, warning.message);
    }
  });
  // 追加(1.16.0 / セルの結合): 結合の警告(React 版の GridShell.tsx と同じ id で、グリッド 1 つにつき 1 回ずつ)。
  const cellSpanWarned = new Set<string>();
  createChangeEffect(args.cellSpanWarnings, (warnings) => {
    for (const warning of warnings) {
      warnOncePerGrid(cellSpanWarned, warning.id, warning.message);
    }
  });
  // 複数選択の列の警告(React 版の GridShell.tsx と同じ id で、グリッド 1 つにつき 1 回ずつ)。
  const multiSelectWarned = new Set<string>();
  createChangeEffect(args.multiSelectWarnings, (warnings) => {
    for (const warning of warnings) {
      warnOncePerGrid(multiSelectWarned, warning.id, warning.message);
    }
  });
  // 追加(1.13.0 / 範囲の飾り): 飾りが多すぎる(React 版と同じ文言。グリッドごとに 1 回)。
  const rangeDecorationsWarned = new Set<string>();
  createChangeEffect(
    () => (args.rangeDecorationCount() > args.rangeDecorationWarnCount ? args.rangeDecorationCount() : 0),
    (count) => {
      if (count > 0) {
        warnOncePerGrid(
          rangeDecorationsWarned,
          'rangeDecorationsCount',
          `[SpreadsheetGrid] rangeDecorations が ${count} 個あります(${args.rangeDecorationWarnCount} 個を超えると描くのが遅くなります。範囲をまとめてください)。\n` +
            `[SpreadsheetGrid] rangeDecorations has ${count} entries (more than ${args.rangeDecorationWarnCount} slows down drawing; merge the ranges).`,
        );
      }
    },
  );
  // 追加(1.13.0 のレビュー DA-6): rowKeyGetter が無い(React 版と同じ文言。グリッドごとに 1 回)。
  createChangeEffect(
    () => args.rangeDecorationWithoutRowKeysWarning !== undefined && args.rangeDecorationCount() > 0 && !args.hasRowKeyGetter(),
    (missing) => {
      if (missing && args.rangeDecorationWithoutRowKeysWarning !== undefined) {
        warnOncePerGrid(rangeDecorationsWarned, 'rangeDecorationsRowKeyGetter', args.rangeDecorationWithoutRowKeysWarning);
      }
    },
  );
  // 追加(1.13.0 / 差分の表示): showRemoved が効かない組み合わせ(React 版と同じ文言。グリッドごとに 1 回)。
  const diffWarned = new Set<string>();
  createChangeEffect(args.diffShowRemovedBlocked, (blocked) => {
    if (blocked) {
      warnOncePerGrid(
        diffWarned,
        'diffShowRemovedBlocked',
        '[SpreadsheetGrid] trackChanges の showRemoved は行のグループ化(rowGroup)・ラベル行(labelRow)・ツリーデータ(treeData)と一緒のときは削除の行を表に出しません(件数と getChanges() には入ります)。\n' +
          '[SpreadsheetGrid] trackChanges showRemoved does not show removed rows in the grid together with row grouping (rowGroup), label rows (labelRow) or tree data (treeData). They are still counted and returned by getChanges().',
      );
    }
  });
  // 削除(段 3-2 / S1-01): rows に store を渡したときの警告。store の rows は中身を読むようにした(primitives/storeRows)。
  // フィルターの機能が無いのにフィルターの状態(applyState / setGlobalFilterText)が入ったとき(効かないことに気づけるように)。
  if (!args.filteringAvailable) {
    createChangeEffect(
      () => args.globalFilterText().trim() !== '' || args.columnFilterCount() > 0,
      (hasFilterState) => {
        if (hasFilterState) {
          warnUnregisteredFeatureState(
            'フィルターの状態(applyState / setGlobalFilterText)',
            'The filter state (applyState / setGlobalFilterText)',
            'filtering',
          );
        }
      },
    );
  }
}

export const createShellDevWarnings: typeof createShellDevWarningsInDev =
  process.env.NODE_ENV === 'production' ? noop : createShellDevWarningsInDev;

// サーバーサイドで moveRow() が呼ばれたとき(clientSide 専用。何もしない)。
export const warnMoveRowOnServerSide = (): void => {
  if (process.env.NODE_ENV !== 'production') {
    console.warn(
      '[SpreadsheetGrid] moveRow() は clientSide(rows + onRowsChange)専用です。serverSide では無効です。\n' +
        '[SpreadsheetGrid] moveRow() works only with clientSide rows (rows + onRowsChange). It does nothing with serverSide.',
    );
  }
};

// 追加(段階 4 の測り直し S4-23): 描く前のグリッド(<Loading> の中で最初の行を待っている間など)のハンドルで、状態を変える
//   メソッドが呼ばれたとき。描く前はグリッドの最初の処理(コントローラの update)の前なので、そのメソッドは何もしない(列を
//   まだ知らないので applyState の並び替えは捨てられる、applyRows は空の行から作る)。React 版では Suspense の中で待っている
//   間は ref が null なので気づける。読むだけのメソッド(get / is / can / export で始まるもの)では出さない。グリッド 1 つに
//   つき 1 回。
const READ_ONLY_HANDLE_METHOD = /^(get|is|can|export)/;
export const warnHandleCallBeforeMount = (warned: { current: boolean }, method: string): void => {
  if (process.env.NODE_ENV !== 'production') {
    if (warned.current || READ_ONLY_HANDLE_METHOD.test(method)) {
      return;
    }
    warned.current = true;
    console.warn(
      `[SpreadsheetGrid] グリッドを描く前(<Loading> の中で行を待っている間など)に ${method}() が呼ばれたため、何もしません。` +
        '最初の状態は initialState で渡すか、行を読む effect(createEffect(() => rows(), …))から呼んでください。\n' +
        `[SpreadsheetGrid] ${method}() was called before the grid was drawn (for example while <Loading> waits for the rows), ` +
        'so it does nothing. Pass the first state with initialState, or call it from an effect that reads the rows ' +
        '(createEffect(() => rows(), …)).',
    );
  }
};