// 追加(差し込み式 段階 5): フィルター(グローバルフィルター / 列フィルター)の機能です。
//   - エンジン側: 行パイプラインの列フィルターの段(core engine/columnFilterStage)と、相対日付プリセットの日付の
//     変わり目の見張り(core controllers/dateRolloverStore)。
//   - シェル側(どれもシェルにあったときと同じ位置・同じ順番で hook を呼びます):
//     - useFilterOrder: グローバルフィルターの適用(大きなデータは時間分割。hooks/useGlobalFilteredOrder)と、
//       相対日付プリセットの基準日の購読 + 範囲のキー(監査 L-15)。
//     - useFilterPopover: 列フィルターのポップオーバーの controller の接続('auto' 列の種別の推定とキャッシュ込み)。
//     - useFilterPopoverViews: ポップオーバーの部品(別チャンク)の読み込み。
//     - useFilterPopoverContent: 候補の収集(同期 / 時間分割 / getFilterOptions)・派生値・コマンド群(core
//       engine/filterPopoverCommands。差し込み式 段階 5 からはエンジンではなくこの hook が作る)と、ポップオーバーの描画。
//     - useFilterManagement: 適用中フィルターの一覧 / 「フィルターを追加」の候補列(ツールパネルのフィルタータブと
//       フィルターチップバーで共用)と、対象列へ横スクロールしてポップオーバーを開くジャンプ。
//     - FilterChipBar: フィルターチップバー(showFilterChipBar)。
//   機能セットに無い構成では enableColumnFilter / enableGlobalFilter を false として扱い(createSpreadsheetGrid)、
//   行は絞り込みません(代役の useFilterOrder は baseOrder をそのまま返し、ポップオーバーは開かない)。
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createColumnFilterStage } from '@ishibashi0112/spreadsheet-grid-core/internal/engine/columnFilterStage';
import {
  createFilterPopoverCommands,
  createFilterPopoverDerivedResolver,
} from '@ishibashi0112/spreadsheet-grid-core/internal/engine/filterPopoverCommands';
import { createDateRolloverStore } from '@ishibashi0112/spreadsheet-grid-core/internal/controllers/dateRolloverStore';
import { isSelectLikeFilterType } from '@ishibashi0112/spreadsheet-grid-core/internal/controllers/selectOptionsCollector';
import {
  columnFiltersUseRelativeDate,
  columnFilterValueToDraftText,
  isActiveColumnFilterValue,
  isNumberColumnFilterValue,
  isSetColumnFilterValue,
  resolveRelativeDateFilterKey,
  toDateSetKey,
  toGlobalFilterColumns,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/filtering';
import {
  createColumnFilterDescribeOptions,
  describeColumnFilterValue,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/filterSummary';
import { normalizeDateFilterPresets } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/dateFilterPresets';
import { formatLocaleText } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeText';
// 追加(英語対応): フィルターの機能だけが使う文言(既定は localeTextFiltering.ts。機能の localeText でシェルが埋める)。
import { DEFAULT_FILTERING_LOCALE_TEXT } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeTextFeatures';
import type { FeatureLocaleText } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeText';

type FilteringTexts = FeatureLocaleText<typeof DEFAULT_FILTERING_LOCALE_TEXT>;
import { createAutoColumnFilterTypeResolver } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/autoFilterType';
import {
  resolveColumnFilterConditions,
  usesTextFilterOperators,
  warnIgnoredFilterConditions,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/columnFilterConditions';
import { getCellValue } from '@ishibashi0112/spreadsheet-grid-core/internal/utils/permissions';
import { computeSinglePaneColumnExtent } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/geometry';
import { GROUP_AUTO_COLUMN_KEY } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/grouping';
import { computeHorizontalScrollTarget } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/scrollTargets';
import { isInsideDetailCardOf } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/detailRow';
import { useController, useControllerLifecycle } from '../hooks/useController';
import { useGlobalFilteredOrder } from '../hooks/useGlobalFilteredOrder';
import { useFilterPopoverController } from '../hooks/useFilterPopoverController';
import { useAsyncSelectOptionsSource } from '../hooks/useAsyncSelectOptionsSource';
import useColumnSelectOptionsCollector from '../hooks/useColumnSelectOptionsCollector';
import { filterPopoverModule, useLazyModule, type UseLazyModuleOptions } from '../view/lazyPopups';
import GridFilterChipBar from '../view/GridFilterChipBar';
import type { FilterManagementAddableColumn, FilterManagementEntry } from '../view/FilterManagementPanel';
import type { ColumnFilterUiType, GridColumn } from '../model/gridTypes';
import type {
  FilterManagementFeatureArgs,
  FilterManagementFeatureResult,
  FilterOrderFeatureArgs,
  FilterOrderFeatureResult,
  FilterPopoverContentFeatureArgs,
  FilterPopoverFeatureArgs,
  FilterPopoverFeatureResult,
  GridFeature,
  GridFeatureParts,
} from './types';

const useFilterOrder = <T,>({
  rows,
  baseOrder,
  visibleColumns,
  effectiveColumns,
  globalFilterText,
  globalFilterMatch,
  globalFilterUrgent,
  globalFilterEnabled,
  columnFilterEnabled,
  columnFilters,
  deferredColumnFilters,
  manualFiltering,
  isServerSide,
  dateRollover,
}: FilterOrderFeatureArgs<T>): FilterOrderFeatureResult => {
  // 追加(1.1.0 / 2026-11-09 実アプリの総点検 AP-08): 'display' / 'both' では valueFormatter の画面の文字でも照らし合わせます
  //   (core logic/filtering の toGlobalFilterColumns。'value' と valueFormatter の無い表は列の参照も同じ = 結果の控えが続く)。
  const globalFilterColumns = useMemo(
    () => toGlobalFilterColumns(visibleColumns, globalFilterMatch),
    [visibleColumns, globalFilterMatch],
  );
  // 変更(F-async): globalFilteredOrder の同期 useMemo を時間分割フックへ差し替えます。
  //   返り値の order は「現在表示すべきビュー順」で、計算中は前回確定 order を維持します
  //   (= 下流 columnFiltered / sorted / rowModel は order 参照が安定する限りスキップ＝
  //   進捗 tick では本体行は再描画されず、トップバーの進捗表示だけが更新されます)。
  //   status / progress は下のバーコンテキストへ渡してローディング表示に使います。
  const {
    order: globalFilteredOrder,
    status: globalFilterStatus,
    progress: globalFilterProgress,
  } = useGlobalFilteredOrder({
    rows,
    baseOrder,
    columns: globalFilterColumns,
    globalText: globalFilterText,
    // 追加(dogfood DF-18): applyState で入れた検索は遅らせずに評価します。
    urgent: globalFilterUrgent,
    // 変更(manual-mode): 手動フィルターでは走らせない(order は baseOrder のまま)。
    enabled: globalFilterEnabled && !manualFiltering,
  });

  // 追加(監査 L-15): 相対日付プリセット(今日 / 今月 / 過去 30 日 / カスタム)の基準日。プリセットを含む列フィルターが
  //   掛かっている間だけ日付の変わり目を見張り(controllers/dateRolloverStore)、基準日で解決した範囲のキー
  //   (resolveRelativeDateFilterKey)を行パイプラインの入力に足します。日付が変わって範囲も変わると、clientSide は
  //   列フィルターを評価し直し、serverSide は queryKey が変わって取り直します(「今月」の月内など範囲が同じなら何もしない)。
  //   手動フィルター(manualFiltering)では行を絞り込まないため見張りません。
  const relativeDateFilterActive = useMemo(
    () =>
      isServerSide
        ? columnFilterEnabled && columnFiltersUseRelativeDate(columnFilters)
        : !manualFiltering && columnFiltersUseRelativeDate(deferredColumnFilters),
    [isServerSide, columnFilterEnabled, columnFilters, manualFiltering, deferredColumnFilters],
  );
  useControllerLifecycle(dateRollover, { active: relativeDateFilterActive });
  const relativeDateSnapshot = useSyncExternalStore(
    dateRollover.subscribe,
    dateRollover.getSnapshot,
    dateRollover.getSnapshot,
  );
  const relativeDateKey = useMemo(
    () =>
      relativeDateFilterActive
        ? resolveRelativeDateFilterKey(
            effectiveColumns,
            isServerSide ? columnFilters : deferredColumnFilters,
            relativeDateSnapshot,
          )
        : '',
    [relativeDateFilterActive, effectiveColumns, isServerSide, columnFilters, deferredColumnFilters, relativeDateSnapshot],
  );

  return { globalFilteredOrder, globalFilterStatus, globalFilterProgress, relativeDateKey };
};

const useFilterPopover = <T,>({
  visibleColumns,
  columnFilters,
  columnFilterEnabled,
  gridRootRef,
  isServerSide,
  rows,
  isLabelRow,
  groupColumns,
  filterConditions,
}: FilterPopoverFeatureArgs<T>): FilterPopoverFeatureResult<T> => {
  // 追加(filter-ext E): filterType: 'auto' の列の種類を決める所です(列キー → 種類の控えを持つ)。
  //   合意仕様「初回オープン時に推定して以後固定」を担保します。行の追加 / 編集で推定が揺れると、適用済み記述子(kind)と
  //   UI が食い違うためです。判定材料が無かった回(conclusive=false: まだ行が空 等)は控えず、次回再推定します。
  // 変更(1.17.0 / 見出しのフィルター欄): 本体は core logic/autoFilterType(見出しのフィルター欄と控えを共有する)。
  //   優先順位: 適用済み記述子の kind > 控え > editor ヒント / 値サンプリング。
  const [autoFilterTypeResolver] = useState(createAutoColumnFilterTypeResolver<T>);
  const resolveAutoColumnFilterType = useCallback(
    (column: GridColumn<T>): ColumnFilterUiType =>
      autoFilterTypeResolver(column, { columnFilters, isServerSide, rows, isLabelRow }),
    [autoFilterTypeResolver, columnFilters, isServerSide, rows, isLabelRow],
  );
  // 'auto' 以外の列はそのまま(見出しのフィルター欄が列ごとに呼ぶ)。
  const resolveColumnFilterType = useCallback(
    (column: GridColumn<T>): ColumnFilterUiType =>
      column.filterType === 'auto' ? resolveAutoColumnFilterType(column) : ((column.filterType ?? 'text') as ColumnFilterUiType),
    [resolveAutoColumnFilterType],
  );
  // 追加(1.17.0 / 2 つの条件): 列に置ける条件の数(列の filterConditions > グリッドの filterConditions。select / set / custom は 1)。
  const resolveFilterConditions = useCallback(
    (column: GridColumn<T>, filterType: ColumnFilterUiType) =>
      resolveColumnFilterConditions(filterType, column.filterConditions, filterConditions),
    [filterConditions],
  );
  // select / set / custom の列の filterConditions: 2 は効かないことを開発時に列ごとに 1 回だけ知らせます(本番では何もしない)。
  useEffect(() => {
    warnIgnoredFilterConditions(visibleColumns);
  }, [visibleColumns]);

  // 追加(段階 2 DU-11): 行グルーピング中はグループ元の列も開けます(表示から外れているので、自動グループ列の見出しの下に出す)。
  const popoverColumns = useMemo(
    () => (groupColumns && groupColumns.length > 0 ? [...visibleColumns, ...groupColumns] : visibleColumns),
    [visibleColumns, groupColumns],
  );
  const resolveAnchorColumnKey = useCallback(
    (columnKey: string) =>
      groupColumns?.some((column) => column.key === columnKey) === true ? GROUP_AUTO_COLUMN_KEY : columnKey,
    [groupColumns],
  );

  const controller = useFilterPopoverController({
    visibleColumns: popoverColumns,
    columnFilterValues: columnFilters,
    enableColumnFilter: columnFilterEnabled,
    gridRootRef,
    resolveColumnFilterType: resolveAutoColumnFilterType,
    resolveAnchorColumnKey,
    resolveFilterConditions,
  });
  return { ...controller, resolveColumnFilterType };
};

const useFilterPopoverViews = (options: UseLazyModuleOptions) => useLazyModule(filterPopoverModule, options);

// 追加(1.0.2 / B-08): 候補を固定していないときの空の rows(参照を安定させる)。
const NO_OPTION_ROWS: readonly never[] = [];

const useFilterPopoverContent = <T,>({
  filterPopover,
  views,
  rows,
  columnFilters,
  globalFilterText,
  getFilterOptions,
  isServerSide,
  dispatch,
  renderFilterDateInput,
  popoverSlot,
  portalClassName,
  localeTexts,
  columnTitles,
}: FilterPopoverContentFeatureArgs<T>): ReactNode => {
  const texts = localeTexts as FilteringTexts;
  const {
    filterPopoverState,
    filterPopoverLayout,
    filterPopoverRef,
    filterTextInputRef,
    filterSelectRef,
    openedFilterColumn,
    openedFilterType,
    closeColumnFilterPopover,
    updateFilterPopoverDraft,
    updateFilterPopoverNumberDraft,
    updateFilterPopoverTextDraft,
    updateFilterPopoverDateDraft,
    updateFilterPopoverSecondDraft,
    patchFilterPopoverDrafts,
  } = filterPopover;

  // 追加(DS-4 #1): rows[index] の対象列セル値アクセサです。identity は rows/openedFilterColumn に
  //   連動し、これが変わったときだけ候補収集をやり直します(旧 getColumnSelectOptions の [rows]
  //   依存と等価)。set 即時適用の再レンダー(uiState 変化)では rows/openedFilterColumn とも不変の
  //   ため identity が保たれ、収集の再実行は起きません(open 中の再収集なしを維持)。
  // 修正(audit L-06): dateSet 列は照合と同じ正規化日付キー(toDateSetKey)で候補を集めます。Date 値のセルが
  //   String(Date)('Thu Jul 02 2026 …')の候補になり、年月日ツリーに出ず選んでも一致しなかったため。
  //   文字列セルは後段の normalizeDateSetOptions と同じキーになるだけで結果は変わりません。
  // 追加(1.0.2 / 2026-11-09 実アプリの総点検 B-08): 開いている間は、候補を開いたときの rows から集めたまま固定します。
  //   rows がよく変わる表(株価ボードのように毎秒など)では、開いている間も候補の一覧が作り直されて並びが動き、押した値と
  //   違う値のチェックを外すことがありました。開いたときに rows が空だった(読み込み中)ときは、行が来た時点の rows で
  //   固定します。閉じたら離します(古い rows を持ち続けない)。
  const openedOptionsKey = openedFilterColumn ? String(openedFilterColumn.key) : null;
  const [optionRowsHold, setOptionRowsHold] = useState<{ key: string | null; rows: readonly T[] }>(() => ({
    key: null,
    rows: NO_OPTION_ROWS,
  }));
  let optionRows: readonly T[] = rows;
  if (openedOptionsKey === null) {
    if (optionRowsHold.key !== null) {
      setOptionRowsHold({ key: null, rows: NO_OPTION_ROWS });
    }
  } else if (optionRowsHold.key !== openedOptionsKey || (optionRowsHold.rows.length === 0 && rows.length > 0)) {
    setOptionRowsHold({ key: openedOptionsKey, rows });
  } else {
    optionRows = optionRowsHold.rows;
  }
  const openedFilterIsDateSet = openedFilterType === 'dateSet';
  const getOpenedColumnRawValueAt = useCallback(
    (index: number): unknown => {
      if (!openedFilterColumn) {
        return undefined;
      }
      const value = getCellValue(optionRows[index], openedFilterColumn);
      return openedFilterIsDateSet ? toDateSetKey(value) : value;
    },
    [optionRows, openedFilterColumn, openedFilterIsDateSet],
  );

  // 変更(DS-4 #1): 候補収集を「通常規模=同期 / 大規模(>閾値)=時間分割の非同期」へ。
  //   旧実装は open レンダーで同期 useMemo を 1 回走らせる eager 方式で、500k/1M では
  //   その 1 回(reduce + ソート ≈ 0.4〜1s)が主スレッドを塞いでいました(deferred 化は
  //   thrash のため不可)。通常規模はフック内の同期 useMemo で従来どおり即時確定し(チラつき無・
  //   バイト等価)、大規模のみ yieldToMain で時間分割し、収集中は popover を収集中表示にします。
  //   options 配列は同期/非同期いずれも logic/selectOptions の共有コレクタ経由でバイト等価です。
  // 追加(async-options): 開いている列が getFilterOptions の対象か(静的 filterOptions 指定列は従来どおり静的、
  //   候補を使わない種別は対象外)。対象なら rows 収集フックには column=null を渡して収集を止め、非同期ソースの
  //   結果を使います。優先順位: column.filterOptions > getFilterOptions > rows 自動収集。
  const openedColumnUsesAsyncOptions =
    getFilterOptions != null &&
    openedFilterColumn != null &&
    isSelectLikeFilterType(openedFilterType) &&
    !(openedFilterColumn.filterOptions && openedFilterColumn.filterOptions.length > 0);
  const asyncSelectOptions = useAsyncSelectOptionsSource<T>({
    columnKey: openedColumnUsesAsyncOptions ? openedFilterColumn.key : null,
    column: openedColumnUsesAsyncOptions ? openedFilterColumn : null,
    columnFilters: columnFilters,
    globalText: globalFilterText,
    fetch: getFilterOptions ?? null,
  });
  const collectedSelectOptions = useColumnSelectOptionsCollector({
    column: openedColumnUsesAsyncOptions ? null : openedFilterColumn,
    rowCount: optionRows.length,
    getRawValueAt: getOpenedColumnRawValueAt,
    numeric: openedFilterType === 'numberSet',
  });
  const {
    options: openedFilterSelectOptions,
    allValues: openedFilterAllValues,
    status: openedFilterOptionsStatus,
    progress: openedFilterOptionsProgress,
    truncated: openedFilterOptionsTruncated,
    errorMessage: openedFilterOptionsErrorMessage,
  } = openedColumnUsesAsyncOptions ? asyncSelectOptions.result : collectedSelectOptions;

  // 変更(本体分解 E-4b): popover の派生値(dateSet 正規化候補 / 全値集合 / set 選択状態 / 反転可否 / 複合列か)と
  //   コマンド群(set のチェック・すべて選択・検索確定・クリア、複合列の条件編集と個別クリア、適用 / クリア)は
  //   engine/filterPopoverCommands.ts(React 非依存)へ移設しました。
  //   差し込み式 段階 5 からは機能の hook がリゾルバ / コマンド群を作ります(エンジンには持たない)。
  const [resolveFilterPopoverDerived] = useState(createFilterPopoverDerivedResolver<T>);
  const filterPopoverDerived = useMemo(
    () =>
      resolveFilterPopoverDerived({
        openedFilterColumn,
        openedFilterType,
        openedFilterSelectOptions,
        openedFilterAllValues,
        columnFilters: columnFilters,
      }),
    [
      resolveFilterPopoverDerived,
      openedFilterColumn,
      openedFilterType,
      openedFilterSelectOptions,
      openedFilterAllValues,
      columnFilters,
    ],
  );
  const {
    openedPopoverSelectOptions,
    openedSetFilterValue,
    openedSetSelection,
  } = filterPopoverDerived;
  const filterPopoverCommands = useController(
    () => createFilterPopoverCommands<T>(),
    {
      filterPopoverState,
      openedFilterColumn,
      openedFilterType,
      columnFilters: columnFilters,
      derived: filterPopoverDerived,
      dispatch,
      closeColumnFilterPopover,
      updateNumberDraft: updateFilterPopoverNumberDraft,
      updateTextDraft: updateFilterPopoverTextDraft,
      updateDateDraft: updateFilterPopoverDateDraft,
      filterTexts: localeTexts,
      updateSecondDraft: updateFilterPopoverSecondDraft,
      patchDrafts: patchFilterPopoverDrafts,
    },
  );
  const {
    handleSetFilterValueToggle,
    handleSetFilterSelectAllChange,
    handleSetFilterReplaceSelection,
    clearSetFilterPopoverValue,
    handleNumberConditionDraftChange,
    handleTextConditionDraftChange,
    handleDateConditionDraftChange,
    handleComboConditionClear,
    handleComboSelectionClear,
    handleSecondConditionAdd,
    handleSecondConditionChange,
    handleSecondConditionRemove,
    applyFilterPopoverValue,
    clearFilterPopoverValue,
  } = filterPopoverCommands;

  // ── filter popover ────────────────────────────────────
  // 変更(12-A): set フィルター値はオブジェクトのため String() 直書きを避け、
  //             現在値テキストをここで type 別に整形します(set は popover 側で
  //             件数カウンタを表示するため参考表示のみです)。
  const openedFilterCurrentValueText = (() => {
    if (!openedFilterColumn) {
      return texts.filterCurrentNone;
    }
    const rawValue = columnFilters[openedFilterColumn.key];
    if (isSetColumnFilterValue(rawValue)) {
      // 変更(反転set): exclude は「除外中」表示にします(total 非依存で正確)。
      return formatLocaleText(
        rawValue.mode === 'exclude' ? texts.filterCurrentExcluded : texts.filterCurrentSelected,
        { count: rawValue.values.length },
      );
    }
    // 追加(記述子化 / number): number 記述子は raw(式そのもの)を現在値表示にします。
    // 変更(英語対応): 既定の書き方の raw は文言の表で作り直します(raw は言語によらず日本語のため。describeColumnFilterValue)。
    if (isNumberColumnFilterValue(rawValue)) {
      return describeColumnFilterValue(rawValue, { texts: localeTexts });
    }
    // 追加(1.17.0 / 2 つの条件): 条件の種類(mode)か 2 つ目の条件のある text / date は文で出します(「"ペン" を含む または …」)。
    if (usesTextFilterOperators(rawValue)) {
      return describeColumnFilterValue(rawValue!, { texts: localeTexts });
    }
    // 変更(記述子化): text/date/select は記述子のため String() 直書きでは "[object Object]" に
    //   なります。表示文字列は columnFilterValueToDraftText 経由で取り出します(custom は空 → なし)。
    const text = columnFilterValueToDraftText(rawValue);
    return text.trim() ? text : texts.filterCurrentNone;
  })();

  // 追加(preset-opt): 開いている列のプリセット構成(正規形)です。popover のチップ描画・
  //   候補連動・サマリーのラベル逆引きが共有します(dateSet 以外の列では実質未使用)。
  const openedDatePresets = openedFilterColumn
    ? normalizeDateFilterPresets(openedFilterColumn.dateFilterPresets, localeTexts)
    : undefined;

  // 追加(filter-ext B/C): 複合(numberSet / textSet)popover のフッター上サマリーです
  //   (「10 以上 かつ 3 件を選択」)。即時適用モデルのため、適用済み記述子からそのまま
  //   生成すれば表示と結果が常に一致します。
  // 変更(dogfood DU-07): select / set の値はラベルで、数値の条件は列の valueFormatter で出します。
  const openedComboSummaryText =
    openedFilterColumn && openedSetFilterValue && isActiveColumnFilterValue(openedSetFilterValue)
      ? describeColumnFilterValue(openedSetFilterValue, createColumnFilterDescribeOptions(openedFilterColumn, localeTexts))
      : localeTexts.filterNone;

  // 変更(lazy-popups): 部品(別チャンク)の読み込み前は描画しません(読み込み完了でシェルごと再描画)。
  const renderedFilterPopover = openedFilterColumn && views ? (
    <views.default
      // 追加(1.3.0 / Solid 版の品質の段 2 R3-2): 列ごとに作り直します(開いたまま別の列へ移ったとき = ツールパネルの ✎ など、
      //   set の候補の検索の文字が前の列のまま残っていた)。
      key={openedFilterColumn.key}
      popoverSlot={popoverSlot}
      themeClassName={portalClassName}
      isOpen={Boolean(filterPopoverState)}
      title={columnTitles?.get(openedFilterColumn.key) ?? (openedFilterColumn.title || openedFilterColumn.key)}
      filterType={openedFilterType ?? 'text'}
      // 追加(stage ②): serverSide では set/select 候補をクライアントが自動収集できないため、
      //   候補空時の空表示文言を出し分けます(filterOptions 指定列は従来どおり候補が出ます)。
      // 変更(async-options): 非同期供給の列では「候補が未指定」文言を出さない(空は本当に空)。
      isServerSide={isServerSide && !openedColumnUsesAsyncOptions}
      draftValue={filterPopoverState?.draftValue ?? ''}
      numberConditionDraft={filterPopoverState?.numberDraft ?? null}
      onNumberConditionDraftChange={handleNumberConditionDraftChange}
      textConditionDraft={filterPopoverState?.textDraft ?? null}
      onTextConditionDraftChange={handleTextConditionDraftChange}
      dateConditionDraft={filterPopoverState?.dateDraft ?? null}
      onDateConditionDraftChange={handleDateConditionDraftChange}
      datePresets={openedDatePresets}
      // 追加(date-input): 公開契約(FilterDateInputContext)の columnKey はここで付与します
      //   (popover は列を知らないため)。未指定はネイティブ input(従来挙動)。
      renderDateInput={
        renderFilterDateInput
          ? (ctx) =>
              renderFilterDateInput({
                ...ctx,
                columnKey: openedFilterColumn.key,
              })
          : undefined
      }
      onComboConditionClear={handleComboConditionClear}
      onComboSelectionClear={handleComboSelectionClear}
      // 追加(1.17.0 / 2 つの条件)
      filterConditions={filterPopoverState?.filterConditions ?? 1}
      secondConditionDraft={filterPopoverState?.second ?? null}
      onSecondConditionAdd={handleSecondConditionAdd}
      onSecondConditionChange={handleSecondConditionChange}
      onSecondConditionRemove={handleSecondConditionRemove}
      comboSummaryText={openedComboSummaryText}
      currentValueText={openedFilterCurrentValueText}
      layout={filterPopoverLayout}
      selectOptions={openedPopoverSelectOptions}
      setSelection={openedSetSelection}
      optionsStatus={openedFilterOptionsStatus}
      optionsProgress={openedFilterOptionsProgress}
      optionsTruncated={openedFilterOptionsTruncated}
      optionsErrorMessage={openedFilterOptionsErrorMessage}
      onOptionsRetry={openedColumnUsesAsyncOptions ? asyncSelectOptions.retry : undefined}
      popoverRef={filterPopoverRef}
      textInputRef={filterTextInputRef}
      selectRef={filterSelectRef}
      onRequestClose={closeColumnFilterPopover}
      onDraftChange={updateFilterPopoverDraft}
      onApply={applyFilterPopoverValue}
      onClear={clearFilterPopoverValue}
      onSetValueToggle={handleSetFilterValueToggle}
      onSetSelectAllChange={handleSetFilterSelectAllChange}
      onSetClear={clearSetFilterPopoverValue}
      onSetReplaceSelection={handleSetFilterReplaceSelection}
    />
  ) : null;

  return renderedFilterPopover;
};

const useFilterManagement = <T,>({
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
  groupColumns,
  localeTexts,
  columnTitles,
}: FilterManagementFeatureArgs<T>): FilterManagementFeatureResult => {
  // 追加(段階 2 DU-11): 行グルーピング中のグループ元の列の key(無ければ空)。
  const groupColumnKeys = useMemo(() => new Set((groupColumns ?? []).map((column) => column.key)), [groupColumns]);
  // 追加(FM-1): パネルへ渡す「適用中フィルター」一覧です。可視列(視覚順)→ 非表示列
  //   (columns 定義順)の順で、isActiveColumnFilterValue な値だけを載せます。非表示列も
  //   出すのは「見えない列に絞り込みが残っている」という発見性の穴を塞ぐのが本機能の主目的
  //   のためです(非表示列はジャンプ先が無いため ✎ 不可・× のみ可 = isHidden で view が判別)。
  const filterManagerEntries = useMemo<FilterManagementEntry[]>(() => {
    const entries: FilterManagementEntry[] = [];
    const pushEntry = (column: GridColumn<T>, isHidden: boolean, isGrouped = false) => {
      const value = columnFilters[column.key];
      if (!value || !isActiveColumnFilterValue(value)) {
        return;
      }
      entries.push({
        columnKey: column.key,
        title: columnTitles?.get(column.key) ?? (column.title || column.key),
        // 変更(preset-opt): dateSet はカスタムプリセットのラベル逆引き用に列のプリセット
        //   構成を渡します(他 kind は未使用のため従来どおり)。
        // 変更(dogfood DU-07): select / set の値はラベルで、数値の条件は列の valueFormatter で出します
        //   (チップバーとフィルターの管理が共有)。
        summaryText: describeColumnFilterValue(value, createColumnFilterDescribeOptions(column, localeTexts)),
        isHidden,
        isGrouped,
      });
    };
    const shownKeys = new Set<string>();
    for (const column of orderedColumns) {
      shownKeys.add(column.key);
      pushEntry(column, false);
    }
    // 変更(1.0 前の最終チェック FC-08 の見直し): 表示から外れている列は visible: false の列だけでなく、グルーピング中の
    //   グループ元列も含めます(グループ元列のフィルターは効くので、出さないと外す手段が無い)。
    // 変更(段階 2 DU-11): グループ元の列は「(グループ化中)」として ✎ で開けます(自動グループ列の見出しの下)。
    for (const column of columns) {
      if (!shownKeys.has(column.key)) {
        const isGrouped = groupColumnKeys.has(column.key);
        pushEntry(column, !isGrouped, isGrouped);
      }
    }
    return entries;
  }, [columnFilters, columns, orderedColumns, groupColumnKeys, localeTexts, columnTitles]);

  // 追加(FM-1): 「フィルターを追加」の候補列です(可視・filterType あり・未適用)。
  //   非表示列は除外します(追加 = ✎ と同じ「ジャンプ + popover」で、非表示列は開けないため)。
  //   filterType 条件は列メニューの「フィルター…」項目(canFilter)と同じ規約です。
  // 変更(段階 2 DU-11): 行グルーピング中はグループ元の列も候補に入れます(「地域(グループ化中)」。選ぶと自動グループ列の
  //   見出しの下に開く)。これまでは画面から足す入口が無く、applyState でしか掛けられなかった。
  const filterManagerAddableColumns = useMemo<
    FilterManagementAddableColumn[]
  >(
    () =>
      [...visibleColumns, ...(groupColumns ?? [])]
        .filter(
          (column) =>
            Boolean(column.filterType) &&
            !isActiveColumnFilterValue(columnFilters[column.key]),
        )
        .map((column) => ({
          key: column.key,
          title: groupColumnKeys.has(column.key)
            ? formatLocaleText((localeTexts as FilteringTexts).groupedColumnTitle, { column: column.title || column.key })
            : (columnTitles?.get(column.key) ?? (column.title || column.key)),
        })),
    [columnFilters, visibleColumns, groupColumns, groupColumnKeys, localeTexts, columnTitles],
  );

  // 追加(FM-1): 対象列まで横スクロールしてからフィルター popover を開きます(パネルの
  //   ✎ 編集 / フィルターを追加)。openColumnFilterPopover は anchor(ヘッダーセル
  //   data-ssg-col-key)を開いた時点の DOM から解決するため、列仮想化で対象列が未描画の
  //   まま開くと layout=null で表示されません。そこで
  //     ① 横スクロール(center ペインのみ。固定列は常時可視のためスクロール不要)
  //     ② rAF リトライ(上限 8 フレーム)でヘッダーセルの出現を待つ
  //     ③ open + ジャンプ先ヘッダーのフラッシュ(ssg-header-cell--jump-flash)
  //   の順に組み立てます。リトライは上限付きの有限ループでゾンビ化しません(13-B3-7 の
  //   自己停止ガードと同趣旨)。上限まで出現しなければ開かず終了します(非表示化直後など。
  //   無表示 popover 状態を作らないため)。
  const jumpToColumnFilter = useCallback(
    (columnKey: string) => {
      const el = scrollContainerRef.current;
      // 追加(段階 2 DU-11): グループ元の列は表示から外れているので、自動グループ列へスクロールしてその見出しの下に開きます。
      const groupColumn = groupColumns?.find((candidate) => candidate.key === columnKey);
      const anchorKey = groupColumn ? GROUP_AUTO_COLUMN_KEY : columnKey;
      const colIndex = orderedColumns.findIndex(
        (column) => column.key === anchorKey,
      );
      if (colIndex < 0) {
        return;
      }
      const column = groupColumn ?? orderedColumns[colIndex];
      if (el) {
        const single = computeSinglePaneColumnExtent(paneLayout, colIndex);
        if (single && single.pane === 'center') {
          const target = computeHorizontalScrollTarget({
            cellLeft:
              leftPaneTotalWidth + centerLeadingWidth + single.extent.start,
            cellWidth: single.extent.width,
            leftPaneWidth: leftPaneTotalWidth,
            rightPaneWidth: rightPaneTotalWidth,
            viewportWidth: el.clientWidth,
            currentScrollLeft: el.scrollLeft,
            align: 'auto',
            maxScrollLeft: el.scrollWidth - el.clientWidth,
          });
          if (target !== el.scrollLeft) {
            el.scrollTo({ left: target, behavior: 'auto' });
          }
        }
      }
      const findHeaderCell = (): HTMLElement | null => {
        const root = gridRootRef.current;
        const cells = root?.querySelectorAll<HTMLElement>('[data-ssg-col-key]');
        if (!root || !cells) {
          return null;
        }
        return (
          Array.from(cells).find(
            (cell) =>
              cell.dataset.ssgColKey === anchorKey &&
              // 追加(detail ④): 展開行カード内にネストしたグリッドの同名列は対象外です。
              !isInsideDetailCardOf(root, cell),
          ) ?? null
        );
      };
      const tryOpen = (attempt: number) => {
        // unmount 後の遅延実行ガードです(root が消えていたら何もしません)。
        if (!gridRootRef.current) {
          return;
        }
        const cell = findHeaderCell();
        if (cell === null) {
          if (attempt < 8) {
            requestAnimationFrame(() => tryOpen(attempt + 1));
          }
          return;
        }
        openColumnFilterPopover(column);
        // ジャンプ先の視認補助フラッシュです。React はヘッダーセルの className prop が
        //   変化したときだけ属性を書き戻すため、直付けクラスは通常アニメ完了まで残ります
        //   (途中で hover 等により書き戻されても視認補助が早く消えるだけで実害なし)。
        cell.classList.remove('ssg-header-cell--jump-flash');
        // 追加(1.0 前の最終チェック FC-29): モーションを止めているときは付けません(CSS でも止める。animationend が来ず残るため)。
        if (cell.closest('.ssg-motion-off') !== null) {
          return;
        }
        // reflow を挟み、連続ジャンプでも再アニメーションさせます。
        void cell.offsetWidth;
        cell.classList.add('ssg-header-cell--jump-flash');
        cell.addEventListener(
          'animationend',
          () => {
            cell.classList.remove('ssg-header-cell--jump-flash');
          },
          { once: true },
        );
      };
      requestAnimationFrame(() => {
        tryOpen(0);
      });
    },
    // 変更(本体分解 E-5): 旧 apiStateRef 経由の読みを直接参照へ(列レイアウト変化で参照が変わるが、
    //   渡し先はパネル / バーのコールバックのみでコールドパス)。
    // 変更(差し込み式 段階 5): scrollContainerRef はシェルの useRef(参照は不変)を引数で受けるため deps に足します。
    [
      gridRootRef,
      scrollContainerRef,
      openColumnFilterPopover,
      orderedColumns,
      groupColumns,
      paneLayout,
      leftPaneTotalWidth,
      centerLeadingWidth,
      rightPaneTotalWidth,
    ],
  );

  return { filterManagerEntries, filterManagerAddableColumns, jumpToColumnFilter };
};

export const filteringFeature = {
  createColumnFilterStage,
  createDateRolloverStore,
  resolveRelativeDateFilterKey,
  useFilterOrder,
  useFilterPopover,
  useFilterPopoverViews,
  useFilterPopoverContent,
  useFilterManagement,
  // 追加(英語対応): この機能だけが使う文言の既定(シェルが本体の既定に重ねる)。
  localeText: DEFAULT_FILTERING_LOCALE_TEXT,
  FilterChipBar: GridFilterChipBar,
} satisfies GridFeatureParts<'filtering'> as unknown as GridFeature<'filtering'>;