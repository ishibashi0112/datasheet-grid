// 追加(差し込み式 段階 2): 機能セットに入っていない機能の prop が使われていたら、開発時に 1 回だけ警告します
//   (core logic/featureWarnings)。createSpreadsheetGrid が作るコンポーネントの先頭で呼びます(全部入りの
//   SpreadsheetGrid は全機能がそろっているので呼ばない)。本番では何もしない hook に差し替わり、利用側のバンドラが
//   警告の処理と prop の判定表ごと取り除きます(process.env.NODE_ENV の置き換え)。
import { useEffect } from 'react';
import { warnUnregisteredFeatureProps } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/featureWarnings';
import { isSearchSelectEditor } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/selectEditorState';
import { isMultiSelectEditor } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/multiSelect';
import {
  resolveExcelShortcuts,
  usesExcelShortcutCommands,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/excelShortcuts';
import type { ReactGridFeatures } from '../features/types';
import type { SpreadsheetGridProps } from '../model/gridTypes';
import { isDateTimeEditor, resolveStaticColumnEditor } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/columnEditor';

// 型だけの宣言です(利用側のバンドラが process.env.NODE_ENV を文字列へ置き換える)。typeof で守らないのは、守ると
//   本番でも開発用の分岐が消えなくなるためです(置き換えは React 自身(react パッケージ)も前提にしているので、
//   React の入ったバンドルでは必ず行われています)。
declare const process: { env: { NODE_ENV?: string } };

type FeatureName = keyof ReactGridFeatures;

type FeaturePropCheck = {
  prop: string;
  // features: 機能セット(ほかの機能がその prop を使うときに警告しないため)。
  isUsed: <T extends object>(props: SpreadsheetGridProps<T>, features: ReactGridFeatures) => boolean;
};

// 機能ごとの「その機能の prop が使われているか」(1 つの機能に prop が複数あれば並べる)。機能を足すと型がここへの
//   追加を求めます。
const FEATURE_PROPS: { [K in FeatureName]-?: readonly FeaturePropCheck[] } = {
  find: [{ prop: 'find', isUsed: (props) => props.find !== undefined && props.find !== false }],
  // 追加(1.12.0 / 検索と置換): find={{ replace: true }}(機能が無いと検索だけ)。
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
  // 追加(1.7.0 / 検索できる選択エディタ): 列の select エディタの search(loadOptions / allowFreeText は search の既定を true にする)。
  //   どれか 1 列でも検索できる選択エディタなら警告する(機能が無いと今までの選択エディタで開く)。
  selectSearch: [
    {
      prop: 'columns[].editor.search / loadOptions / allowFreeText',
      isUsed: (props) => props.columns.some((column) => isSearchSelectEditor(resolveStaticColumnEditor(column))),
    },
  ],
  // 追加(1.11.0 / 時刻・日時・カレンダーの日付のエディタ): どれか 1 列でも time / datetime / picker: 'calendar' の date なら警告する
  //   (機能が無いと time / datetime は文字の入力欄、calendar の date はブラウザの日付の入力欄で開く)。
  dateTimeEditors: [
    {
      prop: "columns[].editor.type 'time' / 'datetime' / picker: 'calendar'",
      isUsed: (props) => props.columns.some((column) => isDateTimeEditor(resolveStaticColumnEditor(column))),
    },
  ],
  // 追加(1.11.0 / 複数選択): どれか 1 列でも multiple: true の select なら警告する(機能が無いと文字の入力欄で開き、セルは文字)。
  multiSelect: [
    {
      prop: 'columns[].editor.multiple',
      isUsed: (props) => props.columns.some((column) => isMultiSelectEditor(resolveStaticColumnEditor(column))),
    },
  ],
  // 追加(1.8.0 / 変更の追跡)
  changeTracking: [
    {
      prop: 'trackChanges',
      // 変更(1.10.0): オブジェクトの形({ rows: true } / {})も指定したことになります。
      isUsed: (props) => props.trackChanges === true || (typeof props.trackChanges === 'object' && props.trackChanges !== null),
    },
    { prop: 'onChangesChange', isUsed: (props) => props.onChangesChange !== undefined },
  ],
  // 追加(1.13.0 / 差分の表示): trackChanges の baseline(機能が無いと 1.8.0 の変更の追跡 = グリッドで直した所だけ)。
  diffView: [
    {
      prop: 'trackChanges.baseline',
      isUsed: (props) =>
        typeof props.trackChanges === 'object' && props.trackChanges !== null && props.trackChanges.baseline !== undefined,
    },
  ],
  // 追加(1.13.0 / 範囲の飾り)
  rangeDecorations: [{ prop: 'rangeDecorations', isUsed: (props) => (props.rangeDecorations?.length ?? 0) > 0 }],
  // 追加(1.10.0 / Excel のキー): 切り取り以外のキーを効かせたとき(切り取りは本体なので、既定の省略では警告しない)。
  excelShortcuts: [
    {
      prop: 'excelShortcuts',
      isUsed: (props) => usesExcelShortcutCommands(resolveExcelShortcuts(props.excelShortcuts)),
    },
  ],
  // 追加(1.10.0 / 入力行)
  newRow: [{ prop: 'newRow', isUsed: (props) => props.newRow !== undefined && props.newRow !== false }],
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
  totalRow: [{ prop: 'totalRow', isUsed: (props) => props.totalRow !== undefined && props.totalRow !== false }],
  pinnedRows: [
    { prop: 'pinnedTopRows', isUsed: (props) => (props.pinnedTopRows?.length ?? 0) > 0 },
    { prop: 'pinnedBottomRows', isUsed: (props) => (props.pinnedBottomRows?.length ?? 0) > 0 },
  ],
  // 追加(1.6.0 / 列見出しの多段化)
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
  //   関数の戻り値は描く前に分からないので、名前を返す表は開いたときに項目が出ないことで分かる = ガイドに書く)。
  standardContextMenu: [
    // 変更(1.18.0 の点検 MN2-05): 名前を分けて、contextMenu の警告と一緒に出す(同じ prop の名前だと 1 回目しか出なかった)。
    { prop: 'enableContextMenu="standard"', isUsed: (props) => props.enableContextMenu === 'standard' },
  ],
  // 追加(1.18.0 / 画面で書けるメモ)
  cellNotes: [
    { prop: 'cellNotes', isUsed: (props) => props.cellNotes !== undefined },
    { prop: 'onCellNotesChange', isUsed: (props) => props.onCellNotesChange !== undefined },
  ],
  // 列メニューは既定で有効(enableColumnMenu 省略 = true)なので、明示した true だけ警告する。ツールパネルがあれば
  //   enableColumnMenu はその「列」タブの有無に効くので警告しない。
  columnMenu: [
    {
      prop: 'enableColumnMenu',
      isUsed: (props, features) => props.enableColumnMenu === true && features.toolPanel === undefined,
    },
  ],
  // ツールパネルは専用の prop を持たない(タブはフィルター / 列 / 並び替えの各 prop で決まる)。ハンドルの
  //   openFilterManager は呼ばれた時点で警告する(features/resolve.ts)。
  toolPanel: [],
  // 列の指定(GridColumn.conditionalFormat)。どれか 1 列でも指定していれば警告する。
  conditionalFormat: [
    {
      prop: 'columns[].conditionalFormat',
      isUsed: (props) => props.columns.some((column) => column.conditionalFormat !== undefined),
    },
  ],
  // 既定 true の prop なので、明示して true を渡したときだけ警告する(省略しただけでは警告しない)。
  selectionAggregates: [
    {
      prop: 'showSelectionAggregates',
      isUsed: (props) => props.showSelectionAggregates === true,
    },
  ],
  // showCopyRange も既定 true なので明示したときだけ。hoverHighlight は既定の 'row' 以外のとき。
  motionExtras: [
    { prop: 'highlightChanges', isUsed: (props) => props.highlightChanges === true },
    { prop: 'showCopyRange', isUsed: (props) => props.showCopyRange === true },
    { prop: 'hoverHighlight', isUsed: (props) => props.hoverHighlight === 'cross' },
  ],
  // エクスポートは prop ではなくメソッドなので、呼ばれた時点で警告する(features/resolve.ts の代役)。
  export: [],
  // フィルターの 2 つのスイッチは既定 true なので、明示して true を渡したときだけ。列の filterType はどれか 1 列でも
  //   指定していれば警告する。onFiltersChange は機能が無くても applyState でフィルターの状態が変われば呼ばれる
  //   (「何もしない」ではない)ので警告しない。
  filtering: [
    { prop: 'enableColumnFilter', isUsed: (props) => props.enableColumnFilter === true },
    { prop: 'enableGlobalFilter', isUsed: (props) => props.enableGlobalFilter === true },
    // 変更(段階 2 DU-25): enableColumnFilter={false} を明示したら警告しません(列定義を機能違いのグリッドで共有するとき、
    //   filtering の無い方で消せなかった)。
    {
      prop: 'columns[].filterType',
      isUsed: (props) => props.enableColumnFilter !== false && props.columns.some((column) => column.filterType !== undefined),
    },
    // 追加(1.17.0): 2 つの条件(グリッドか列のどれかで 2 を書いたら)。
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
    // 上部バーの検索欄の表示と見た目(showTopBarFilter は既定 true なので明示した true だけ)。
    { prop: 'showTopBarFilter', isUsed: (props) => props.showTopBarFilter === true },
    { prop: 'globalFilterPlaceholder', isUsed: (props) => props.globalFilterPlaceholder !== undefined },
    { prop: 'globalFilterIcon', isUsed: (props) => props.globalFilterIcon !== undefined },
  ],
  // showSaveStatus は既定 true なので、明示して true を渡したときだけ。
  serverSide: [
    { prop: 'dataSource', isUsed: (props) => props.dataSource !== undefined },
    { prop: 'serverSideRefreshToken', isUsed: (props) => props.serverSideRefreshToken !== undefined },
    { prop: 'serverSideRefetch', isUsed: (props) => props.serverSideRefetch !== undefined },
    { prop: 'onServerSideLoadError', isUsed: (props) => props.onServerSideLoadError !== undefined },
    { prop: 'onServerSideWriteError', isUsed: (props) => props.onServerSideWriteError !== undefined },
    { prop: 'showSaveStatus', isUsed: (props) => props.showSaveStatus === true },
  ],
  // 列の autoHeight はグリッドの autoHeight で有効になるので、グリッドの prop だけ見る。
  autoHeight: [{ prop: 'autoHeight', isUsed: (props) => props.autoHeight === true }],
  labelRow: [{ prop: 'labelRow', isUsed: (props) => props.labelRow !== undefined }],
  // 追加(1.9.0 / ツリーデータ)
  treeData: [
    { prop: 'treeData', isUsed: (props) => props.treeData !== undefined },
    { prop: 'onTreeRowOpenChange', isUsed: (props) => props.onTreeRowOpenChange !== undefined },
  ],
  // 列の指定(GridColumn.rowGroup)。aggFunc は合計行でも使うので警告しない。serverSide で動くとき(dataSource と
  //   serverSide の機能がある)は grouping を入れても rowGroup は効かない(serverSide は未対応で、別に警告が出る)ので
  //   勧めない。serverSide の機能が無ければ dataSource は外されて clientSide になるので警告する。
  grouping: [
    {
      prop: 'columns[].rowGroup',
      isUsed: (props, features) =>
        props.columns.some((column) => column.rowGroup === true) &&
        (props.dataSource === undefined || features.serverSide === undefined),
    },
  ],
};

function useUnregisteredFeatureWarningsInDev<T extends object>(
  props: SpreadsheetGridProps<T>,
  features: ReactGridFeatures,
): void {
  // 警告の対象を「機能:prop」の文字列のキーへ畳みます(中身が変わったときだけ effect を走らせる)。
  const missingKey = (Object.keys(FEATURE_PROPS) as FeatureName[])
    .filter((name) => features[name] === undefined)
    .flatMap((name) =>
      FEATURE_PROPS[name].filter((check) => check.isUsed(props, features)).map((check) => `${name}:${check.prop}`),
    )
    .join(',');
  useEffect(() => {
    if (missingKey === '') {
      return;
    }
    for (const entry of missingKey.split(',')) {
      const separator = entry.indexOf(':');
      warnUnregisteredFeatureProps([entry.slice(separator + 1)], entry.slice(0, separator));
    }
  }, [missingKey]);
}

const useUnregisteredFeatureWarningsInProduction: typeof useUnregisteredFeatureWarningsInDev = () => {};

export const useUnregisteredFeatureWarnings =
  process.env.NODE_ENV === 'production'
    ? useUnregisteredFeatureWarningsInProduction
    : useUnregisteredFeatureWarningsInDev;