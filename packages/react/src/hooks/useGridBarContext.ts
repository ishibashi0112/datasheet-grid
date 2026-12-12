import { useMemo } from 'react';
import { selectGlobalFilter } from '@ishibashi0112/spreadsheet-grid-core/internal/model/gridSelectors';
import type {
  GlobalFilterStatus,
  GridChangesSummary,
  GridColumn,
  GridPaginationContext,
  GridSelection,
  GridSelectionAggregates,
  GridUiState,
  SpreadsheetGridSlotContext,
} from '../model/gridTypes';
import type { FeatureLocaleText, ResolvedGridLocaleText } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeText';
import type { DEFAULT_MULTI_RANGE_SELECTION_LOCALE_TEXT } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeTextFeatures';
import { buildGridDerivedSummary, createDataColumnNamer, createDataRowNumberer } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/gridBarSummary';
import type { MultiRangeSelectionCore } from '@ishibashi0112/spreadsheet-grid-core/internal/engine/multiRangeSelection';
import { toExcelColumnName } from '@ishibashi0112/spreadsheet-grid-core/internal/utils/excelColumnName';

// 追加: derivedSummary / setGlobalFilterText を載せる前の中間 slot context 型です。
// 変更(DS-3-7): base から filteredRows(配列)を外します。サマリは件数のみ使用し、公開
//   slotContext.filteredRows は最終 object で遅延 getter として付与します。
type GridSlotContextBase<T> = Omit<
  SpreadsheetGridSlotContext<T>,
  // 変更(F-async): globalFilterStatus / Progress も base から外します。これらは進捗 tick ごとに
  //   変わるため、安定させたい slotContextBase(→ derivedSummary)には含めず、最終 object でのみ付与します。
  | 'setGlobalFilterText'
  | 'derivedSummary'
  | 'filteredRows'
  | 'globalFilterStatus'
  | 'globalFilterProgress'
  // 追加(選択範囲の集計): 大きな選択では時間分割の進捗で変わるため、最終 object でのみ付与します。
  | 'selectionAggregates'
  // 追加(1.8.0): 変更の追跡の件数も最終 object でのみ付与します(要約は作り直さない)。
  | 'unsavedChanges'
  // 追加(1.15.0): ページ送りと読み込み中も最終 object でのみ付与します。
  | 'pagination'
  | 'loading'
>;

type UseGridBarContextArgs<T> = {
  rows: T[];
  // 追加(段階 2 DU-18): 文言(既定と合わせたもの。中身が同じ間は同じ参照)。
  localeTexts: ResolvedGridLocaleText;
  // 変更(DS-3-7): filteredRows(配列)→ 件数(viewRowCount)+ 遅延 factory(getFilteredRows)。
  //   サマリは viewRowCount を使い、公開 slotContext.filteredRows は getFilteredRows() を
  //   遅延 getter で返します(外部スロットが読んだ時だけ materialize)。
  viewRowCount: number;
  // 追加(label-row ③): サマリ「Rows: X / Y」の分母(総データ行数)。未指定は rows.length(従来どおり)。
  //   ラベル行有効時はラベル行を除いた行数を渡します(公開 slotContext.rows は rows prop のまま)。
  totalRowCount?: number;
  getFilteredRows: () => T[];
  columns: GridColumn<T>[];
  visibleColumns: GridColumn<T>[];
  // 追加(audit V-12): 画面の並び(合成列込み)。A1 ラベルの列名から合成列を除くのに使います(未指定は従来どおり)。
  orderedColumns?: GridColumn<T>[];
  // 追加(dogfood DF-10): ラベル行の view index(昇順)。番地と行数をラベル行を飛ばして数えます(未指定は従来どおり)。
  labelViewIndexes?: ArrayLike<number>;
  uiState: GridUiState;
  setGlobalFilterText: (value: string) => void;
  // 追加(F-async): グローバルフィルタの適用状態と進捗です(useGlobalFilteredOrder の戻り値)。
  globalFilterStatus: GlobalFilterStatus;
  globalFilterProgress: number;
  // 追加(選択範囲の集計): useSelectionAggregates の戻り値(未指定は null)。
  selectionAggregates?: GridSelectionAggregates | null;
  // 追加(1.8.0 / 変更の追跡): 未保存の変更の件数(trackChanges が効いていなければ null)。
  unsavedChanges?: GridChangesSummary | null;
  // 追加(1.15.0 / ページ送り): 今のページと操作(効いていなければ null)。
  pagination?: GridPaginationContext | null;
  // 追加(1.15.0): loading prop の値。
  loading?: boolean;
  // 追加(dogfood DF-20): フィルターが行に効くか(フィルターの機能が無い構成では false)。false のときは要約の
  //   「Filter: …」に状態のフィルターを数えません(slotContext の globalFilterText / columnFilterValues は状態のまま)。
  filtersApplied?: boolean;
  // 追加(1.6.0 の実アプリの点検 G2-03): 同じ名前の列を見分ける名前(列の key → 名前。列のグループの機能が作る)。要約の並べ替えの
  //   文だけに使います(slotContext.columns は columns のまま)。
  columnTitles?: ReadonlyMap<string, string> | null;
  // 追加(1.19.0 / 複数の範囲): 足した範囲(最後の範囲 = selection より前。範囲を足せない表は undefined)と、範囲が 2 つ以上の
  //   ときの下部バーの文字と数(機能 multiRangeSelection の summarizeSelectionRangesForBar)。
  extraSelections?: readonly NonNullable<GridSelection>[] | undefined;
  summarizeRanges?: MultiRangeSelectionCore['summarizeSelectionRangesForBar'] | undefined;
  // 範囲の端を詰める行の数(通し番号の範囲なので、ページの先頭の番号 + ページの中の表示行の数。グループ行・ラベル行も数える)と、
  //   列の範囲の最初の行(ページの先頭の番号。列の範囲はそのページの行だけを数える = 集計・コピーと同じ)。
  rangeRowCount?: number | undefined;
  rangeRowStart?: number | undefined;
};

const NO_COLUMN_FILTERS: Record<string, never> = {};

// 追加: topBar / bottomBar へ渡す slot context と derived summary をまとめて構築します。
export const useGridBarContext = <T,>({
  rows,
  localeTexts,
  viewRowCount,
  totalRowCount,
  getFilteredRows,
  columns,
  visibleColumns,
  orderedColumns,
  labelViewIndexes,
  uiState,
  setGlobalFilterText,
  globalFilterStatus,
  globalFilterProgress,
  selectionAggregates = null,
  unsavedChanges = null,
  pagination = null,
  loading = false,
  filtersApplied = true,
  columnTitles = null,
  extraSelections,
  summarizeRanges,
  rangeRowCount,
  rangeRowStart,
}: UseGridBarContextArgs<T>) => {
  // 変更(11-B3): slotContextBase の依存を uiState 丸ごとから、bar が実際に参照する
  //   5 フィールドへ分解します。
  // 変更理由: uiState は columnWidths(ライブリサイズ中は毎 pointermove)、
  //   editingCell、dragState など bar 表示と無関係な更新でも参照が変わります。
  //   丸ごと依存のままだと slotContextBase → derivedSummary → slotContext が
  //   その度に連鎖再生成され、topBar / bottomBar スロットの再レンダーを誘発します。
  //   reducer は無関係フィールド更新時に filters / sort / activeCell / selection の
  //   参照を温存する(スプレッドで該当キーのみ差し替える)ため、ここで個別に
  //   取り出した参照は安定し、useMemo が正しくスキップされます。
  const globalFilterText = selectGlobalFilter(uiState);
  const columnFilterValues = uiState.filters.columnFilters;
  const sortState = uiState.sort;
  const activeCell = uiState.activeCell;
  const selection = uiState.selection;

  const slotContextBase = useMemo<GridSlotContextBase<T>>(
    () => ({
      rows,
      columns,
      visibleColumns,
      globalFilterText,
      columnFilterValues,
      sortState,
      activeCell,
      selection,
    }),
    [
      rows,
      columns,
      visibleColumns,
      globalFilterText,
      columnFilterValues,
      sortState,
      activeCell,
      selection,
    ],
  );

  // 変更(英語対応 L-N1): 合成列のセルの番地に文言の表の名前を使います。
  const detailColumnName = localeTexts.detailColumnName;
  const rowDragColumnName = localeTexts.rowDragColumnName;
  const columnNamer = useMemo(
    () =>
      orderedColumns
        ? createDataColumnNamer(orderedColumns, { detail: detailColumnName, rowDrag: rowDragColumnName })
        : undefined,
    [orderedColumns, detailColumnName, rowDragColumnName],
  );
  const rowNumberer = useMemo(() => createDataRowNumberer(labelViewIndexes), [labelViewIndexes]);
  // 追加(1.19.0 / 複数の範囲): すべての範囲(足した順。最後が selection。範囲が 1 つなら [selection]、無ければ [])。
  const selectionRanges = useMemo<readonly NonNullable<GridSelection>[]>(
    () =>
      extraSelections === undefined
        ? selection === null
          ? []
          : [selection]
        : selection === null
          ? extraSelections
          : [...extraSelections, selection],
    [extraSelections, selection],
  );
  // 追加(1.19.0 / 複数の範囲): 範囲が 2 つ以上のときの下部バーの範囲の文字(3 つ + 「ほか N」)と数(すべての範囲の和)。
  const rangesSummary = useMemo(
    () =>
      summarizeRanges !== undefined && selectionRanges.length > 1
        ? summarizeRanges(
            selectionRanges,
            orderedColumns ?? visibleColumns,
            rangeRowCount ?? viewRowCount,
            columnNamer ?? toExcelColumnName,
            rowNumberer,
            // 機能の文言(selectionMore)は機能があるときだけ localeTexts に入る(summarizeRanges も機能から来る)。
            localeTexts as FeatureLocaleText<typeof DEFAULT_MULTI_RANGE_SELECTION_LOCALE_TEXT>,
            rangeRowStart,
          )
        : null,
    [
      summarizeRanges,
      selectionRanges,
      orderedColumns,
      visibleColumns,
      rangeRowCount,
      rangeRowStart,
      viewRowCount,
      columnNamer,
      rowNumberer,
      localeTexts,
    ],
  );
  const derivedSummary = useMemo(
    // 変更(DS-3-7): 件数 viewRowCount を明示引数で渡します(filteredRows 配列は使いません)。
    // 変更(label-row ③): 分母 totalRowCount(未指定は rows.length)。
    // 変更(dogfood DF-20): フィルターが効かない構成では、要約をフィルターなしで作ります。
    () => {
      const base = columnTitles
        ? {
            ...slotContextBase,
            columns: slotContextBase.columns.map((column) => {
              const title = columnTitles.get(column.key);
              return title === undefined ? column : { ...column, title };
            }),
          }
        : slotContextBase;
      return buildGridDerivedSummary(
        filtersApplied ? base : { ...base, globalFilterText: '', columnFilterValues: NO_COLUMN_FILTERS },
        viewRowCount,
        totalRowCount,
        columnNamer,
        rowNumberer,
        localeTexts,
        rangesSummary,
      );
    },
    [slotContextBase, filtersApplied, viewRowCount, totalRowCount, columnNamer, rowNumberer, localeTexts, columnTitles, rangesSummary],
  );

  const slotContext = useMemo<SpreadsheetGridSlotContext<T>>(
    () => ({
      ...slotContextBase,
      // 追加(DS-3-7): 公開 filteredRows は遅延 getter。外部スロットが読んだ時だけ materialize し、
      //   getFilteredRows() 内部キャッシュで同一世代([order,rows])は参照も安定します。
      //   base には filteredRows が無いため、上の spread では materialize されません。
      get filteredRows() {
        return getFilteredRows();
      },
      setGlobalFilterText,
      derivedSummary,
      // 追加(F-async): 進捗 tick ごとに本 object のみ再生成されます(slotContextBase /
      //   derivedSummary は不変＝サマリ chips は再計算されず、トップバーの進捗表示だけ更新)。
      globalFilterStatus,
      globalFilterProgress,
      selectionAggregates,
      unsavedChanges,
      pagination,
      loading,
      // 追加(1.19.0 / 複数の範囲): すべての範囲(足した順。最後が selection)。
      selectionRanges,
    }),
    [
      derivedSummary,
      getFilteredRows,
      setGlobalFilterText,
      slotContextBase,
      globalFilterStatus,
      globalFilterProgress,
      selectionAggregates,
      unsavedChanges,
      pagination,
      loading,
      selectionRanges,
    ],
  );

  return {
    slotContextBase,
    derivedSummary,
    slotContext,
  };
};

export default useGridBarContext;