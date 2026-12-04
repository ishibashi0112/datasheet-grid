// 追加(本体分解 E-2): 行モデルパイプラインの派生値計算です(React 非依存。旧 SpreadsheetGrid.tsx の
//   「row order pipeline(DS-2)」「行グルーピング stage」「row model seam(DS-3-0)」「serverSide query 配線」
//   セクションを移設)。
//   - resolveBaseOrder: 恒等 order [0..n-1](長さのみ依存)。
//   - resolveOrder: グローバルフィルター済み order(非同期ランナーの出力。描画側から受け取る)→ 列フィルター
//     (engine/columnFilterStage。機能セットの filtering があるときだけ)→ ソート → 表示順が恒等かの判定(行ドラッグの操作可否)。
//   - resolveClientSideRowModel: グループツリー(集計込み)→ 開閉適用 flatten → RowModel シーム。
//   - resolveServerSideQuery: UI 状態 → ServerSideQuery + 安定 queryKey(clientSide では空固定)。
//   メモ単位は旧 useMemo と同一で、no-op dispatch(selection 等)では order / rowModel の参照が不変です
//   (11-A 系 / DS-2 の参照安定方針を維持)。
import type {
  ColumnFilterValue,
  GridColumn,
  GridGroupRow,
  GridRowKey,
  GridSortState,
  GridTreeOpenState,
  LabelRowSortMode,
  RowModel,
  ServerSideQuery,
} from '../model/gridTypes.unbound';
import type { TreeCanEditCell, TreeDisplay } from '../logic/treeData';
import { createSourceOrder, type RowOrder } from '../logic/filtering';
import {
  decorateSortKeys,
  diffSortKeys,
  isOrderPrefix,
  repositionSortedPositions,
  sortPositionsByKeys,
  undecorateSortedPositions,
  type DecoratedSortKeys,
} from '../logic/sorting';
import { isIdentityOrder, isRowDragOperable } from '../logic/rowReorder';
import {
  groupIndexOfOrderValue,
  groupRowKey,
  isGroupOrderValue,
  type GroupTree,
  type GroupedDisplay,
} from '../logic/grouping';
import { buildServerSideQuery, serializeServerSideQuery } from '../logic/serverSideQuery';
import { isSameOrder, type LabelDisplay, type LabelRowLayout } from '../logic/labelRows';
import type { AutosizeAggregateTextOf, AutosizeCellLeadingWidth } from '../logic/columnAutosize';
import type { TotalRowCaptionLocaleText } from '../logic/totalRow';
import { createMemo } from './memo';
import type { GridCoreFeatures } from './features';
import type { TreeStageInputs, TreeStageResolution } from './treeStage';
import type { DiffStageInputs } from './diffStage';

// 追加(1.9.0 / ツリーデータ): 段の入力と結果の型は engine/treeStage(機能の部品が作る段)に置き、ここからも公開します。
export type { TreeStageInputs, TreeStageResolution } from './treeStage';

const EMPTY_SERVER_QUERY: ServerSideQuery = {};
const EMPTY_COLUMN_FILTERS: Record<string, ColumnFilterValue> = {};
const EMPTY_SORT: GridSortState = [];
// serverSide の queryKey と相対日付の範囲のキーの区切り(NUL は query の直列化への混入が実質ありえないため)。
const SIGNATURE_SEPARATOR = '\u0000';
// 追加(監査 B-10): rows だけが変わったとき、キーが変わった行がこの件数以下なら全件ソートせず差し込み直します
//   (比較は O(件数 × log n)。超えたら decorate 済みのキーで全件ソート)。
const SORT_REPOSITION_LIMIT = 1024;

export type RowOrderInputs<T> = {
  rows: T[];
  // 追加(label-row ①): ラベル行の配置(resolveLabelRowLayout の結果)。null / 未指定はラベル行なし。
  //   恒等判定(行ドラッグ可否)を「データ行 order = ラベル行を除いた恒等 order」で行うために使います。
  labelLayout?: LabelRowLayout | null;
  // 変更(監査 L-02): 列フィルター / ソートの評価対象列(旧 visibleColumns)。非表示列(visible: false)を
  //   含む全列(effectiveColumns)を渡します。非表示列のフィルター / ソートも行の絞り込み / 並べ替えに効かせ、
  //   バー表示・管理パネルの「適用中」と結果を一致させるためです(AG Grid と同じ)。
  filterSortColumns: GridColumn<T>[];
  // 列フィルター評価値(描画側で遅延化した値を渡してよい)。
  columnFilters: Record<string, ColumnFilterValue>;
  // グローバルフィルター済み order(globalFilteredOrder コントローラの出力)。
  globalFilteredOrder: RowOrder;
  sort: GridSortState;
  rowDragAvailable: boolean;
  // 追加(manual-mode): true のとき列フィルターを評価しない(空の columnFilters として扱う。number 用の
  //   Float64 key も作らない)。フィルター UI / 状態はそのまま、絞り込みだけを外部(サーバ側 WHERE 等)へ委ねる用途。
  manualFiltering?: boolean;
  // 追加(manual-mode): true のときソートを適用しない(空 sort として扱う)。rows の並びがそのまま表示順になり、
  //   恒等判定(行ドラッグ可否)も「並べ替えていない」側になる。
  manualSorting?: boolean;
  // 追加(監査 L-15): 相対日付プリセット(今日 等)を基準日で解決した範囲のキー(logic/filtering の
  //   resolveRelativeDateFilterKey)。列フィルターに相対プリセットがあるときだけ渡します(無ければ '' / 未指定)。
  //   値が変わる = 日付が変わって範囲も変わったら、列フィルターを評価し直します。
  relativeDateKey?: string;
  // 追加(1.9.0 / ツリーデータ): ツリーデータのとき true。全体のソートをせず、絞り込んだ行を rows の順で返します(きょうだいの中の
  //   並べ替えは resolveClientSideRowModel のツリーの段)。
  treeActive?: boolean;
  // 追加(1.13.0 / 差分の表示): changedOnly で変更のある行だけに絞る(engine/diffStage)。rowKeyGetter は行のキーを読むため。
  diff?: DiffStageInputs<T> | null;
  rowKeyGetter?: ((row: T, index: number) => GridRowKey) | undefined;
};

export type RowOrderResolution = {
  // フィルター + ソート済みの表示順(order[i] = ビュー位置 i の元 rows index)。
  order: RowOrder;
  orderIsIdentity: boolean;
  // 表示順が恒等(ソート / フィルターなし)のときだけ行ドラッグを操作可能にします。
  rowDragOperable: boolean;
  // 追加(1.13.0 のレビュー DB-1): 差分の表示で削除の行を差し込んでいるために行ドラッグを止めているか(ハンドルの文言を
  //   変える。削除の行が混ざるとビューの位置と rows の位置がずれ、別の行を動かしていた)。
  rowDragBlockedByRemovedRows: boolean;
};

export type ClientSideRowModelInputs<T> = {
  rows: T[];
  order: RowOrder;
  rowGroupingActive: boolean;
  // 追加(label-row ①): ラベル行の配置と表示設定。labelLayout が null / 未指定、または rowGroupingActive の
  //   ときはラベル行の stage をバイパスします(従来経路とバイト等価)。
  labelLayout?: LabelRowLayout | null;
  labelSortMode?: LabelRowSortMode;
  keepEmptySections?: boolean;
  sortActive?: boolean;
  getLabel?: (row: T) => string;
  groupColumns: GridColumn<T>[];
  aggColumns: GridColumn<T>[];
  collapsedGroupKeys: ReadonlySet<string>;
  rowKeyGetter: (row: T, index: number) => GridRowKey;
  // 追加(段階 2 DU-24): 今の並べ替えと手動ソートか(集計のある列の並べ替えでグループを集計値の順に並べる。手動ソート中は並べない)。
  sort?: GridSortState;
  manualSorting?: boolean;
  // 追加(1.9.0 / ツリーデータ): ツリーデータの段の入力(無効なら null / 未指定)。order は絞り込んだ行(rows の順。resolveOrder に
  //   treeActive を渡した結果)。行グルーピング・ラベル行とは併用しません(rowGroupingActive / labelLayout があっても木を優先)。
  tree?: TreeStageInputs<T> | null;
  // 追加(1.13.0 / 差分の表示): showRemoved で削除の行を差し込む(engine/diffStage)。行グルーピング・ラベル行・ツリーデータの
  //   ときは差し込まない(シェルが null を渡す)。
  diff?: DiffStageInputs<T> | null;
};

export type ClientSideRowModelResolution<T> = {
  groupTree: GroupTree<T> | null;
  groupedDisplay: GroupedDisplay | null;
  // 追加(label-row ①): ラベル行の表示順(有効時のみ。無効時は null)。
  labelDisplay: LabelDisplay<T> | null;
  // 追加(1.9.0 / ツリーデータ): ツリーデータの段の結果(無効なら null)。
  tree: TreeStageResolution<T> | null;
  rowModel: RowModel<T>;
  // 追加(1.13.0 / 差分の表示): 削除の行のビューの行の位置(昇順。行番号から外す)。差し込んでいなければ null。
  removedViewIndexes: Int32Array | null;
};

export type ServerSideQueryInputs = {
  isServerSide: boolean;
  globalFilterEnabled: boolean;
  globalText: string;
  columnFilterEnabled: boolean;
  // 即時値(遅延化しない)。
  columnFilters: Record<string, ColumnFilterValue>;
  sortingEnabled: boolean;
  sort: GridSortState;
  // 追加(監査 L-15): 相対日付プリセットを解決した範囲のキー(RowOrderInputs.relativeDateKey と同じ)。'' 以外なら
  //   queryKey に含め、範囲が変わったら取り直します(プリセットは相対のままサーバへ送るため、query 自体は変わらない)。
  relativeDateKey?: string;
};

export type ServerSideQueryResolution = {
  query: ServerSideQuery;
  queryKey: string;
};

// ソート済み order。
// 変更(監査 B-10): 前回の decorate 結果(位置ごとのソートキー)と並べ替えた位置を持ち、入力の order が前回と同じ
//   (= 列フィルターの段の結果が不変)なら、今回のキーと比べて
//   - どの位置のキーも同じ(ソート列以外の編集 / 同じ行の配列の作り直し)→ 前回の結果をそのまま返す、
//   - 変わった位置が SORT_REPOSITION_LIMIT 件以下 → その位置だけ差し込み直す(repositionSortedPositions)、
//   - それ以外 → decorate 済みのキーで全件ソート、
//   とします。比べるのは「値」なので、行オブジェクトをその場で書き換えて新しい配列を渡す使い方でも結果は全件ソートと
//   同じです。キーの decorate(O(n))は全件ソートでも必要なため、差分経路で増えるのは比較の O(n) だけです。
//   ソートが無い / 有効な列が無いときは入力の order をそのまま返し、保持しているキーも捨てます(メモリを抱えない)。
//   変更(1.9.0 / ツリーデータ): 行パイプラインごとに 2 つ作れるよう、作る関数にしました(通常のソートと、ツリーデータの
//   きょうだいの並べ替え)。valueAt / valueKey はツリーデータの親の行の集計値で比べるため(valueKey が変わったらキャッシュの
//   早道を使わない。キーの差分の経路は値で比べるのでそのまま使える)。
// 変更(1.9.0): ツリーデータの段(engine/treeStage)のきょうだいの並べ替えでも使うため公開します。
export const createSortedOrderResolver = <T,>() => {
  let sortCache: {
    rows: T[];
    input: RowOrder;
    columns: GridColumn<T>[];
    sort: GridSortState;
    valueKey: unknown;
    keys: DecoratedSortKeys;
    positions: number[];
    result: RowOrder;
  } | null = null;
  return (
    rows: T[],
    input: RowOrder,
    columns: GridColumn<T>[],
    sort: GridSortState,
    valueAt?: (sourceIndex: number, column: GridColumn<T>) => unknown,
    valueKey?: unknown,
  ): RowOrder => {
    const cached = sortCache;
    if (
      cached !== null &&
      cached.rows === rows &&
      cached.input === input &&
      cached.columns === columns &&
      cached.sort === sort &&
      cached.valueKey === valueKey
    ) {
      return cached.result;
    }
    const keys = decorateSortKeys(rows, input, columns, sort, valueAt);
    if (keys === null) {
      sortCache = null;
      return input;
    }
    let positions: number[] | null = null;
    let result: RowOrder | null = null;
    // 変更(1.0.1 / 2026-11-09 実アプリの総点検 AP-25): 行を末尾に足しただけ(前回の order が今回の先頭と同じ)のときも差分の
    //   経路に乗せます(足した行を差し込む)。これまでは order が変わると全件ソートで、「新しい順」のログに毎秒 50 行を
    //   足す 100 万行の表では 1 回 0.6〜0.9 秒かかっていた。
    if (cached !== null && isOrderPrefix(cached.input, input)) {
      const changed = diffSortKeys(cached.keys, keys, SORT_REPOSITION_LIMIT);
      if (changed !== null && changed.length === 0) {
        positions = cached.positions;
        result = cached.result;
      } else if (changed !== null) {
        positions = repositionSortedPositions(cached.positions, changed, keys, input);
      }
    }
    if (positions === null) {
      positions = sortPositionsByKeys(keys, input);
    }
    if (result === null) {
      result = undecorateSortedPositions(input, positions);
    }
    sortCache = { rows, input, columns, sort, valueKey, keys, positions, result };
    return result;
  };
};

// 機能セットのうち行パイプラインが使う部品です(createGridEngine が渡す)。
export type RowPipelineFeatures = Pick<GridCoreFeatures, 'filtering' | 'labelRow' | 'grouping' | 'treeData' | 'diffView'>;

// 変更(差し込み式 段階 5): 列フィルターの段(engine/columnFilterStage)は機能セットの filtering から受けます。
//   無ければ列フィルターは評価しません(グローバルフィルター済み order をそのままソートへ)。ラベル行の配置 / 表示順 /
//   行モデルは機能セットの labelRow から受け、無ければラベル行は作りません(配置は常に null)。グループツリーの構築 /
//   開閉の適用は機能セットの grouping から受け、無ければ作りません(列の解決が行グルーピングを無効にする)。
export const createRowPipelineResolver = <T,>(features: RowPipelineFeatures) => {
  const filterColumns = features.filtering?.createColumnFilterStage<T>();
  const labelRowFeature = features.labelRow;
  const groupingFeature = features.grouping;
  // 追加(1.9.0 / ツリーデータ): ツリーデータの段(機能セットに treeData があるときだけ。engine/treeStage)。
  const treeStage = features.treeData?.createTreeStage<T>() ?? null;
  // 追加(1.13.0 / 差分の表示): 差分の段(機能セットに diffView があるときだけ。engine/diffStage)。削除の行の列フィルターは
  //   データの行とは別の段を作る(控えが行き来しない)。
  const diffStage =
    features.diffView?.createDiffStage<T>(
      features.filtering ? () => (features.filtering as NonNullable<RowPipelineFeatures['filtering']>).createColumnFilterStage<T>() : undefined,
    ) ?? null;
  const memoBaseOrder = createMemo((rowCount: number) => createSourceOrder(rowCount));
  // 追加(label-row ①): ラベル行の配置(rows / 述語が変わったときだけ 1 パス)と、ラベル行を除いた恒等 order。
  //   (ラベル行を除いた恒等 order は配置があるとき = 機能セットに labelRow があるときだけ作る。)
  const memoLabelLayout = createMemo(
    (rows: T[], isLabelRow: ((row: T, sourceIndex: number) => boolean) | undefined): LabelRowLayout | null =>
      isLabelRow && labelRowFeature ? labelRowFeature.resolveLabelRowLayout(rows, isLabelRow) : null,
  );
  const memoLabelFreeOrder = createMemo((layout: LabelRowLayout, rowCount: number) =>
    labelRowFeature ? labelRowFeature.createLabelFreeOrder(layout, rowCount) : createSourceOrder(rowCount),
  );

  const resolveSorted = createSortedOrderResolver<T>();
  const memoIdentity = createMemo((rowDragAvailable: boolean, order: RowOrder, rowCount: number) =>
    rowDragAvailable && isIdentityOrder(order, rowCount),
  );
  // ラベル行あり: データ行 order がラベル行を除いた恒等 order と一致するか(= 表示はラベル行込みで rows の
  //   並びそのもの。view index = source index が成り立つので行ドラッグは従来どおり動く)。
  const memoIdentityWithLabels = createMemo(
    (rowDragAvailable: boolean, order: RowOrder, labelFreeOrder: RowOrder) =>
      rowDragAvailable && isSameOrder(order, labelFreeOrder),
  );

  // グループツリー(集計込み)。開閉状態に依存しないため、開閉操作では再計算されません。
  const memoGroupTree = createMemo(
    (
      rowGroupingActive: boolean,
      rows: T[],
      order: RowOrder,
      groupColumns: GridColumn<T>[],
      aggColumns: GridColumn<T>[],
      sort: GridSortState,
    ) =>
      rowGroupingActive && groupingFeature
        ? groupingFeature.buildGroupTree(rows, order, groupColumns, aggColumns, sort)
        : null,
  );
  const memoGroupedDisplay = createMemo((groupTree: GroupTree<T> | null, collapsedGroupKeys: ReadonlySet<string>) =>
    groupTree && groupingFeature ? groupingFeature.flattenGroupTree(groupTree, collapsedGroupKeys) : null,
  );
  // 追加(label-row ①): ラベル行の表示順。グルーピング有効時はバイパス(null)。
  const memoLabelDisplay = createMemo(
    (
      layout: LabelRowLayout | null,
      rows: T[],
      order: RowOrder,
      sortMode: LabelRowSortMode,
      keepEmptySections: boolean,
      sortActive: boolean,
      getLabel: ((row: T) => string) | undefined,
    ): LabelDisplay<T> | null =>
      layout && getLabel && labelRowFeature
        ? labelRowFeature.buildLabelDisplay({ rows, order, layout, sortMode, keepEmptySections, sortActive, getLabel })
        : null,
  );
  // RowModel シーム。viewIndex は表示上の行 index、getSourceIndex(= order[viewIndex])は元 rows の index。
  //   グルーピング有効時は groupedDisplay(開閉適用済み displayOrder + groups)を参照し、グループ行では
  //   getRow / getSourceIndex が実行時 undefined・getGroupRow が記述子を返します。
  const memoRowModel = createMemo(
    (
      groupedDisplay: GroupedDisplay | null,
      labelDisplay: LabelDisplay<T> | null,
      order: RowOrder,
      rows: T[],
      rowKeyGetter: (row: T, index: number) => GridRowKey,
    ): RowModel<T> => {
      if (labelDisplay && labelRowFeature) {
        return labelRowFeature.createLabelRowModel(labelDisplay, rows, rowKeyGetter);
      }
      if (groupedDisplay) {
        const { displayOrder, groups } = groupedDisplay;
        return {
          getRowCount: () => displayOrder.length,
          // グループ行では displayOrder 値が負のため rows[負値] = undefined(型は T のまま・実行時 undefined)。
          getRow: (viewIndex) => rows[displayOrder[viewIndex]],
          getSourceIndex: (viewIndex) => {
            const value = displayOrder[viewIndex];
            return value >= 0 ? value : (undefined as unknown as number);
          },
          getRowKey: (viewIndex) => {
            const value = displayOrder[viewIndex];
            if (isGroupOrderValue(value)) {
              return groupRowKey(groups[groupIndexOfOrderValue(value)]);
            }
            return rowKeyGetter(rows[value], value);
          },
          getGroupRow: (viewIndex): GridGroupRow | undefined => {
            const value = displayOrder[viewIndex];
            return isGroupOrderValue(value) ? groups[groupIndexOfOrderValue(value)] : undefined;
          },
        };
      }
      return {
        getRowCount: () => order.length,
        getRow: (viewIndex) => rows[order[viewIndex]],
        getSourceIndex: (viewIndex) => order[viewIndex],
        getRowKey: (viewIndex) => rowKeyGetter(rows[order[viewIndex]], order[viewIndex]),
      };
    },
  );

  const memoServerQuery = createMemo(
    (
      isServerSide: boolean,
      globalFilterEnabled: boolean,
      globalText: string,
      columnFilterEnabled: boolean,
      columnFilters: Record<string, ColumnFilterValue>,
      sortingEnabled: boolean,
      sort: GridSortState,
    ): ServerSideQuery =>
      isServerSide
        ? buildServerSideQuery({
            globalText: globalFilterEnabled ? globalText : '',
            columnFilters: columnFilterEnabled ? columnFilters : EMPTY_COLUMN_FILTERS,
            sort: sortingEnabled ? sort : EMPTY_SORT,
          })
        : EMPTY_SERVER_QUERY,
  );
  // 変更(監査 L-15): 相対日付プリセットの範囲のキー(relativeDateKey)が '' 以外なら queryKey の末尾に足します。
  //   範囲が変わると queryKey が変わり、取り直しになります(プリセットが無ければ従来と同じキー)。
  const memoServerQueryKey = createMemo((isServerSide: boolean, query: ServerSideQuery, relativeDateKey: string) =>
    isServerSide
      ? relativeDateKey === ''
        ? serializeServerSideQuery(query)
        : `${serializeServerSideQuery(query)}${SIGNATURE_SEPARATOR}${relativeDateKey}`
      : '',
  );
  const memoServerQueryPair = createMemo(
    (query: ServerSideQuery, queryKey: string): ServerSideQueryResolution => ({ query, queryKey }),
  );

  return {
    // 追加(1.9.0 / ツリーデータ): ツリーデータの段(engine/treeStage)の読み出し。段が無い構成(機能セットに treeData が
    //   無い)では、どれもツリーデータの無い値を返します。
    // 絞り込みの条件の文字列(シェルが絞り込みに使った値 = 遅延した値を渡す。pending の間は前の文字列)。
    resolveTreeFilterSignature: (inputs: {
      manualFiltering: boolean;
      globalText: string;
      columnFilters: Record<string, ColumnFilterValue>;
      relativeDateKey?: string | undefined;
      pending?: boolean | undefined;
      // 追加(1.13.0): 差分の表示の changedOnly(変更のある行だけ = 絞り込みとして扱う)。
      changedOnly?: boolean | undefined;
    }): string | null => treeStage?.resolveFilterSignature(inputs) ?? null,
    // 最後に解決したツリーデータの段(無効なら null)。
    getTreeStage: (): TreeStageResolution<T> | null => treeStage?.getStage() ?? null,
    // 開閉の状態を変えたときの表示の順(描く前に付け替えを決めるため)。
    previewTreeDisplay: (treeOpen: GridTreeOpenState | undefined): TreeDisplay<T> | null =>
      treeStage?.previewDisplay(treeOpen) ?? null,
    // 開閉の状態から行の開閉を答える関数(ハンドルが store の今の開閉で読む)。
    getTreeOpenResolver: (treeOpen: GridTreeOpenState | undefined): ((index: number) => boolean) | null =>
      treeStage?.getOpenResolver(treeOpen) ?? null,
    // 全部開いた表示の順(エクスポート / 検索)と行モデル(検索)。
    getTreeAllOpenDisplay: (): TreeDisplay<T> | null => treeStage?.getAllOpenDisplay() ?? null,
    getTreeAllOpenRowModel: (): RowModel<T> | null => treeStage?.getAllOpenRowModel() ?? null,
    // 閉じている親のキー(GridState.closedTreeRows)。
    getClosedTreeRowKeys: (treeOpen: GridTreeOpenState | undefined): GridRowKey[] | null =>
      treeStage?.getClosedRowKeys(treeOpen) ?? null,
    // 追加(1.9.0 の点検 T1-04 / T3-05): rowKeys の行の上にある閉じた親のキー(閉じた親の行番号の未保存の点)。
    getClosedTreeAncestorKeys: (
      treeOpen: GridTreeOpenState | undefined,
      rowKeys: Iterable<GridRowKey>,
    ): Set<GridRowKey> | null => treeStage?.getClosedAncestorKeys(treeOpen, rowKeys) ?? null,
    // 子を持つ行の集計のセルを読み取り専用にした canEditCell(段が無ければそのまま)。
    resolveTreeCanEditCell: (canEditCell: TreeCanEditCell<T> | undefined): TreeCanEditCell<T> | undefined =>
      treeStage ? treeStage.resolveCanEditCell(canEditCell) : canEditCell,
    // 列幅の自動調整で子を持つ行の集計のセルを測る中身(無ければ undefined)。
    resolveTreeAutosizeAggregateText: (
      tree: TreeStageResolution<T> | null,
      texts: TotalRowCaptionLocaleText,
    ): AutosizeAggregateTextOf<T> | undefined => (treeStage ? treeStage.resolveAutosizeAggregateText(tree, texts) : undefined),
    // 列幅の自動調整で木の列の文字の左に足す幅(無ければ undefined)。
    resolveTreeAutosizeLeadingWidth: (
      tree: TreeStageResolution<T> | null,
      columnKey: string | undefined,
    ): AutosizeCellLeadingWidth<T> | undefined => treeStage?.resolveAutosizeLeadingWidth(tree, columnKey),
    // 今の絞り込みの条件の文字列(開閉の action に入れる。ツリーデータが無効なら null)。
    getTreeFilterSignature: (): string | null => treeStage?.getFilterSignature() ?? null,
    // 追加(label-row ①): ラベル行の配置(述語なしなら null)。
    resolveLabelRowLayout: (
      rows: T[],
      isLabelRow: ((row: T, sourceIndex: number) => boolean) | undefined,
    ): LabelRowLayout | null => memoLabelLayout(rows, isLabelRow),
    // 変更(label-row ①): labelLayout を渡すとラベル行を除いた恒等 order(データ行のみ)を返します。
    resolveBaseOrder: (rowCount: number, labelLayout?: LabelRowLayout | null): RowOrder =>
      labelLayout ? memoLabelFreeOrder(labelLayout, rowCount) : memoBaseOrder(rowCount),
    resolveOrder: (inputs: RowOrderInputs<T>): RowOrderResolution => {
      const { rows, filterSortColumns, globalFilteredOrder, rowDragAvailable, labelLayout } = inputs;
      // 追加(manual-mode): 手動モードでは空定数へ差し替える(下流 memo の引数が安定し、絞り込み / 並べ替え /
      //   Float64 key 前計算のいずれも走らない)。
      const columnFilters = inputs.manualFiltering ? EMPTY_COLUMN_FILTERS : inputs.columnFilters;
      // 変更(1.9.0 / ツリーデータ): ツリーデータのときは全体を並べません(きょうだいの中の並べ替えはツリーデータの段)。
      const sort = inputs.manualSorting || inputs.treeActive ? EMPTY_SORT : inputs.sort;
      const columnFilteredOrder = filterColumns
        ? filterColumns(rows, globalFilteredOrder, filterSortColumns, columnFilters, inputs.relativeDateKey ?? '')
        : globalFilteredOrder;
      const sortedOrder = resolveSorted(rows, columnFilteredOrder, filterSortColumns, sort);
      // 追加(1.13.0): changedOnly で変更のある行だけに絞る(並べた後に絞る = 並びは同じ)。
      const order =
        diffStage && inputs.diff && inputs.rowKeyGetter
          ? diffStage.filterChangedOnly(rows, sortedOrder, inputs.rowKeyGetter, inputs.diff)
          : sortedOrder;
      const orderIsIdentity = labelLayout
        ? memoIdentityWithLabels(rowDragAvailable, order, memoLabelFreeOrder(labelLayout, rows.length))
        : memoIdentity(rowDragAvailable, order, rows.length);
      // 追加(1.13.0 のレビュー DB-1): 削除の行を差し込む間は行を動かさない(ハンドルの位置はビューの位置で、rows の位置と
      //   ずれる)。絞り込みで削除の行がすべて隠れていても止める(差し込むかは resolveClientSideRowModel で決まるため)。
      const removedRowsShown =
        inputs.diff?.showRemoved === true && (inputs.diff.diff?.removedKeys.length ?? 0) > 0;
      const operable = isRowDragOperable(rowDragAvailable, orderIsIdentity);
      return {
        order,
        orderIsIdentity,
        rowDragOperable: operable && !removedRowsShown,
        rowDragBlockedByRemovedRows: operable && removedRowsShown,
      };
    },
    resolveClientSideRowModel: (inputs: ClientSideRowModelInputs<T>): ClientSideRowModelResolution<T> => {
      const {
        rows,
        order,
        rowGroupingActive,
        groupColumns,
        aggColumns,
        collapsedGroupKeys,
        rowKeyGetter,
        labelLayout,
        labelSortMode = 'section',
        keepEmptySections = false,
        sortActive = false,
        getLabel,
      } = inputs;
      const groupSort = inputs.manualSorting ? EMPTY_SORT : (inputs.sort ?? EMPTY_SORT);
      // 追加(1.9.0 / ツリーデータ): ツリーデータのときは行グルーピングとラベル行の段を通しません(併用しない)。
      const tree = inputs.tree && treeStage
        ? treeStage.resolve(rows, order, aggColumns, groupSort, rowKeyGetter, inputs.tree)
        : null;
      if (tree === null) {
        treeStage?.reset();
      } else {
        return {
          groupTree: null,
          groupedDisplay: null,
          labelDisplay: null,
          tree: tree.resolution,
          rowModel: tree.rowModel,
          removedViewIndexes: null,
        };
      }
      const groupTree = memoGroupTree(rowGroupingActive, rows, order, groupColumns, aggColumns, groupSort);
      const groupedDisplay = memoGroupedDisplay(groupTree, collapsedGroupKeys);
      // ラベル行はグルーピングと併用しません(rowGroup 有効時はラベル行の stage をバイパス)。
      const labelDisplay = memoLabelDisplay(
        rowGroupingActive ? null : (labelLayout ?? null),
        rows,
        order,
        labelSortMode,
        keepEmptySections,
        sortActive,
        getLabel,
      );
      // 追加(1.13.0 / 差分の表示): 削除の行を差し込む(行グルーピングとラベル行のときは差し込まない)。
      const removed =
        diffStage && groupedDisplay === null && labelDisplay === null
          ? diffStage.resolveRemoved(rows, order, rowKeyGetter, inputs.diff ?? null)
          : null;
      if (removed !== null) {
        return { groupTree, groupedDisplay, labelDisplay, tree: null, rowModel: removed.rowModel, removedViewIndexes: removed.removedViewIndexes };
      }
      const rowModel = memoRowModel(groupedDisplay, labelDisplay, order, rows, rowKeyGetter);
      return { groupTree, groupedDisplay, labelDisplay, tree: null, rowModel, removedViewIndexes: null };
    },
    resolveServerSideQuery: (inputs: ServerSideQueryInputs): ServerSideQueryResolution => {
      const { isServerSide, globalFilterEnabled, globalText, columnFilterEnabled, columnFilters, sortingEnabled, sort } =
        inputs;
      const query = memoServerQuery(
        isServerSide,
        globalFilterEnabled,
        globalText,
        columnFilterEnabled,
        columnFilters,
        sortingEnabled,
        sort,
      );
      return memoServerQueryPair(query, memoServerQueryKey(isServerSide, query, inputs.relativeDateKey ?? ''));
    },
  };
};

export type RowPipelineResolver<T> = ReturnType<typeof createRowPipelineResolver<T>>;