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
  GridTreeRow,
  LabelRowSortMode,
  RowModel,
  ServerSideQuery,
} from '../model/gridTypes.unbound';
import { getCellValue } from '../utils/permissions';
import type {
  TreeAggregates,
  TreeCanEditCell,
  TreeDisplay,
  TreeLayout,
  TreeStructure,
  TreeVisibility,
} from '../logic/treeData';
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
import type { AutosizeCellLeadingWidth } from '../logic/columnAutosize';
import { createMemo } from './memo';
import type { GridCoreFeatures } from './features';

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
};

export type RowOrderResolution = {
  // フィルター + ソート済みの表示順(order[i] = ビュー位置 i の元 rows index)。
  order: RowOrder;
  orderIsIdentity: boolean;
  // 表示順が恒等(ソート / フィルターなし)のときだけ行ドラッグを操作可能にします。
  rowDragOperable: boolean;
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
};

// 追加(1.9.0 / ツリーデータ): ツリーデータの段の入力です。
export type TreeStageInputs<T> = {
  getParentKey: (row: T) => GridRowKey | null | undefined;
  // 木の列の key(その列は aggFunc があっても親の集計を出さない = 子を持つ行も自分の値。合計行では集計する)。
  column: string;
  defaultOpenDepth: number | 'all';
  // 絞り込みの条件の文字列(条件が無ければ null = 全部の行を見せる)。
  filterSignature: string | null;
  // きょうだいの中の並べ替えに使う列(filterSortColumns と同じ)。
  sortColumns: GridColumn<T>[];
  treeOpen: GridTreeOpenState | undefined;
};

// 追加(1.9.0 / ツリーデータ): ツリーデータの段の結果です。
export type TreeStageResolution<T> = {
  structure: TreeStructure<T>;
  visibility: TreeVisibility;
  aggregates: TreeAggregates;
  layout: TreeLayout<T>;
  display: TreeDisplay<T>;
};

export type ClientSideRowModelResolution<T> = {
  groupTree: GroupTree<T> | null;
  groupedDisplay: GroupedDisplay | null;
  // 追加(label-row ①): ラベル行の表示順(有効時のみ。無効時は null)。
  labelDisplay: LabelDisplay<T> | null;
  // 追加(1.9.0 / ツリーデータ): ツリーデータの段の結果(無効なら null)。
  tree: TreeStageResolution<T> | null;
  rowModel: RowModel<T>;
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
const createSortedOrderResolver = <T,>() => {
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
export type RowPipelineFeatures = Pick<GridCoreFeatures, 'filtering' | 'labelRow' | 'grouping' | 'treeData'>;

// 変更(差し込み式 段階 5): 列フィルターの段(engine/columnFilterStage)は機能セットの filtering から受けます。
//   無ければ列フィルターは評価しません(グローバルフィルター済み order をそのままソートへ)。ラベル行の配置 / 表示順 /
//   行モデルは機能セットの labelRow から受け、無ければラベル行は作りません(配置は常に null)。グループツリーの構築 /
//   開閉の適用は機能セットの grouping から受け、無ければ作りません(列の解決が行グルーピングを無効にする)。
export const createRowPipelineResolver = <T,>(features: RowPipelineFeatures) => {
  const filterColumns = features.filtering?.createColumnFilterStage<T>();
  const labelRowFeature = features.labelRow;
  const groupingFeature = features.grouping;
  const treeFeature = features.treeData;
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
  // 追加(1.9.0 / ツリーデータ): きょうだいの並べ替え用(見せる行を全体にソートし、その順に親ごとの子の列へ配る)。キャッシュは別。
  const resolveTreeSorted = createSortedOrderResolver<T>();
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

  // ── 追加(1.9.0 / ツリーデータ): ツリーデータの段(logic/treeData の 5 段を別々に覚える) ──
  // 1. 木の形。rows が変わったら前の形を渡して差分で調べる(キーと親のキーが同じなら前の配列のまま)。getParentKey /
  //   rowKeyGetter の参照だけが変わったとき(利用側がインラインで渡す)は作り直しません(中身を変えたら rows も作り直す前提)。
  let treeStructureCache: TreeStructure<T> | null = null;
  const resolveTreeStructure = (
    rows: T[],
    rowKeyGetter: (row: T, index: number) => GridRowKey,
    getParentKey: (row: T) => GridRowKey | null | undefined,
  ): TreeStructure<T> | null => {
    if (!treeFeature) {
      return null;
    }
    const next = treeFeature.buildTreeStructure(rows, rowKeyGetter, getParentKey, treeStructureCache);
    treeStructureCache = next;
    return next;
  };
  // 2. 見せる行(形の配列 parent が同じなら、rows が変わっても作り直さない)。
  const memoTreeVisibility = createMemo(
    (_parent: Int32Array, matchedOrder: RowOrder | null, structure: TreeStructure<T>): TreeVisibility =>
      treeFeature!.resolveTreeVisibility(structure, matchedOrder),
    // 3 つ目(structure)は比べない(parent が同じなら形は同じ)。
    2,
  );
  // 3. 親の集計(行の値が変わるたびに作り直す。集計のある列が無ければ空の定数)。木の列は除きます(合計行の個数のために
  //   木の列へ aggFunc を書いても、子を持つ行の名前が集計に置き換わらない)。
  const memoTreeAggColumns = createMemo((aggColumns: GridColumn<T>[], treeColumnKey: string): GridColumn<T>[] =>
    aggColumns.some((column) => column.key === treeColumnKey)
      ? aggColumns.filter((column) => column.key !== treeColumnKey)
      : aggColumns,
  );
  const memoTreeAggregates = createMemo(
    (structure: TreeStructure<T>, visibility: TreeVisibility, aggColumns: GridColumn<T>[]): TreeAggregates =>
      treeFeature!.resolveTreeAggregates(structure, visibility, aggColumns),
  );
  // 4. きょうだいの並び(並べ替えの結果の順が同じなら作り直さない)。
  const memoTreeLayout = createMemo(
    (_parent: Int32Array, visibility: TreeVisibility, siblingOrder: RowOrder, structure: TreeStructure<T>): TreeLayout<T> =>
      treeFeature!.layoutTree(structure, visibility, siblingOrder),
    3,
  );
  // 5. 開閉の当て方と表示の順(開閉ではここだけ)。
  const memoTreeOpenResolver = createMemo(
    (
      keys: GridRowKey[],
      depth: Int32Array,
      state: GridTreeOpenState | undefined,
      defaultOpenDepth: number | 'all',
      filterSignature: string | null,
    ) => treeFeature!.createTreeOpenResolver({ keys, depth }, { state, defaultOpenDepth, filterSignature }),
  );
  const memoTreeDisplay = createMemo(
    (layout: TreeLayout<T>, isOpen: (index: number) => boolean): TreeDisplay<T> => treeFeature!.flattenTree(layout, isOpen),
  );
  // 全部開いた表示の順(エクスポート / 検索)。
  const memoTreeAllOpen = createMemo(
    (layout: TreeLayout<T>): TreeDisplay<T> => treeFeature!.flattenTree(layout, () => true),
  );
  const memoClosedTreeRowKeys = createMemo(
    (
      structure: TreeStructure<T>,
      state: GridTreeOpenState | undefined,
      defaultOpenDepth: number | 'all',
    ): GridRowKey[] => treeFeature!.collectClosedTreeRowKeys(structure, { state, defaultOpenDepth }),
  );
  // 追加(1.9.0): 子を持つ行の集計のセルを読み取り専用にする canEditCell と、列幅の自動調整で木の列に足す幅(シェルが渡す)。
  //   機能の部品をシェルの useMemo の中で呼ぶと React Compiler の memo の保存が外れるため、ここで memo にします。
  const memoTreeCanEditCell = createMemo(
    (childCount: Int32Array, canEditCell: TreeCanEditCell<T> | undefined, treeColumnKey: string): TreeCanEditCell<T> =>
      treeFeature!.createTreeCanEditCell<T>({ childCount }, canEditCell, treeColumnKey),
  );
  const memoTreeAutosizeLeadingWidth = createMemo(
    (display: TreeDisplay<T>, columnKey: string): AutosizeCellLeadingWidth<T> =>
      treeFeature!.createTreeAutosizeLeadingWidth<T>(display, columnKey),
  );
  const buildTreeRowModel = (display: TreeDisplay<T>, rows: readonly T[], aggregates: TreeAggregates): RowModel<T> => {
    const { order, open, layout } = display;
    const { structure, visibility, childStart, posInSet, setSize } = layout;
    const { keys, depth, childCount } = structure;
    const matched = visibility.matched;
    const hasAggregates = aggregates.size > 0;
    return {
      getRowCount: () => order.length,
      getRow: (viewIndex) => rows[order[viewIndex]],
      getSourceIndex: (viewIndex) => order[viewIndex],
      getRowKey: (viewIndex) => keys[order[viewIndex]],
      getTreeRow: (viewIndex): GridTreeRow | undefined => {
        const index = order[viewIndex];
        if (index === undefined) {
          return undefined;
        }
        const hasChildren = childStart[index + 1] > childStart[index];
        return {
          level: depth[index],
          hasChildren,
          open: hasChildren && open[index] === 1,
          posInSet: posInSet[index],
          setSize: setSize[index],
          matched: matched === null || matched[index] === 1,
          aggregates: hasAggregates && childCount[index] > 0 ? aggregates.get(index) : undefined,
        };
      },
    };
  };
  const memoTreeRowModel = createMemo(buildTreeRowModel);
  // 全部開いた行モデル(検索が閉じた中の行も探す)。
  const memoTreeAllOpenRowModel = createMemo(buildTreeRowModel);
  // 開閉の後の付け替え(エンジンの reducer の包み)と、ハンドル(getState / revealRow / エクスポート / 検索)が読む最後の段。
  let lastTree: { resolution: TreeStageResolution<T>; inputs: TreeStageInputs<T> } | null = null;
  const resolveTreeStage = (
    rows: T[],
    order: RowOrder,
    aggColumns: GridColumn<T>[],
    sort: GridSortState,
    rowKeyGetter: (row: T, index: number) => GridRowKey,
    inputs: TreeStageInputs<T>,
  ): TreeStageResolution<T> | null => {
    const structure = resolveTreeStructure(rows, rowKeyGetter, inputs.getParentKey);
    if (structure === null) {
      lastTree = null;
      return null;
    }
    const visibility = memoTreeVisibility(
      structure.parent,
      inputs.filterSignature === null ? null : order,
      structure,
    );
    const treeAggColumns = memoTreeAggColumns(aggColumns, inputs.column);
    const aggregates = memoTreeAggregates(structure, visibility, treeAggColumns);
    // きょうだいの並べ替え: 集計のある列で並べるときは、親の行を集計値で比べます(木の列は自分の値)。
    const sortsByAggregate =
      aggregates.size > 0 &&
      sort.some((entry) => treeAggColumns.some((column) => column.key === entry.columnKey));
    const { childCount } = structure;
    const siblingOrder = resolveTreeSorted(
      rows,
      visibility.includedOrder,
      inputs.sortColumns,
      sort,
      sortsByAggregate
        ? (index, column) =>
            childCount[index] > 0 && column.aggFunc != null && column.key !== inputs.column
              ? aggregates.get(index)?.[column.key]
              : getCellValue(rows[index], column)
        : undefined,
      sortsByAggregate ? aggregates : undefined,
    );
    const layout = memoTreeLayout(structure.parent, visibility, siblingOrder, structure);
    const isOpen = memoTreeOpenResolver(
      structure.keys,
      structure.depth,
      inputs.treeOpen,
      inputs.defaultOpenDepth,
      inputs.filterSignature,
    );
    const display = memoTreeDisplay(layout, isOpen);
    // 段のどれも変わらなければ前と同じオブジェクトを返します(Solid 版は選択などの状態が変わるたびにこの関数を呼ぶので、
    //   段を読む計算を同じ値で走らせ直さない)。
    const previous = lastTree?.resolution;
    const resolution: TreeStageResolution<T> =
      previous &&
      previous.structure === structure &&
      previous.visibility === visibility &&
      previous.aggregates === aggregates &&
      previous.layout === layout &&
      previous.display === display
        ? previous
        : { structure, visibility, aggregates, layout, display };
    lastTree = { resolution, inputs };
    return resolution;
  };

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

  // 追加(1.9.0 / ツリーデータ): 絞り込みの条件の文字列(条件が無ければ null)。絞り込みの間の開閉の控えを条件ごとに分けるため。
  let lastTreeFilterSignature: string | null | undefined;
  const memoTreeFilterSignature = createMemo(
    (
      manualFiltering: boolean,
      globalText: string,
      columnFilters: Record<string, ColumnFilterValue>,
      relativeDateKey: string,
    ): string | null => {
      if (manualFiltering) {
        return null;
      }
      const query = buildServerSideQuery({ globalText, columnFilters, sort: EMPTY_SORT });
      if (query.globalText === undefined && query.columnFilters === undefined) {
        return null;
      }
      const key = serializeServerSideQuery(query);
      return relativeDateKey === '' ? key : `${key}${SIGNATURE_SEPARATOR}${relativeDateKey}`;
    },
  );

  return {
    // 追加(1.9.0): ツリーデータの絞り込みの条件の文字列(シェルが絞り込みに使った値 = 遅延した値を渡す)。
    //   pending(全体フィルターを時間分割で当てている途中 = 行の並びはまだ前の条件)の間は前の文字列のままにします(条件だけ先に
    //   変わると、前の並びの行が全部「当たった行」になり、木が一瞬全部開いていた)。
    resolveTreeFilterSignature: (inputs: {
      manualFiltering: boolean;
      globalText: string;
      columnFilters: Record<string, ColumnFilterValue>;
      relativeDateKey?: string | undefined;
      pending?: boolean | undefined;
    }): string | null => {
      if (inputs.pending === true && lastTreeFilterSignature !== undefined) {
        return lastTreeFilterSignature;
      }
      lastTreeFilterSignature = memoTreeFilterSignature(
        inputs.manualFiltering,
        inputs.globalText,
        inputs.columnFilters,
        inputs.relativeDateKey ?? '',
      );
      return lastTreeFilterSignature;
    },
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
      const order = resolveSorted(rows, columnFilteredOrder, filterSortColumns, sort);
      const orderIsIdentity = labelLayout
        ? memoIdentityWithLabels(rowDragAvailable, order, memoLabelFreeOrder(labelLayout, rows.length))
        : memoIdentity(rowDragAvailable, order, rows.length);
      return {
        order,
        orderIsIdentity,
        rowDragOperable: isRowDragOperable(rowDragAvailable, orderIsIdentity),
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
      const tree = inputs.tree && treeFeature
        ? resolveTreeStage(rows, order, aggColumns, groupSort, rowKeyGetter, inputs.tree)
        : null;
      if (tree === null) {
        lastTree = null;
      } else {
        const rowModel = memoTreeRowModel(tree.display, rows, tree.aggregates);
        return { groupTree: null, groupedDisplay: null, labelDisplay: null, tree, rowModel };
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
      const rowModel = memoRowModel(groupedDisplay, labelDisplay, order, rows, rowKeyGetter);
      return { groupTree, groupedDisplay, labelDisplay, tree: null, rowModel };
    },
    // 追加(1.9.0 / ツリーデータ): 最後に解決したツリーデータの段(無効なら null)。
    getTreeStage: (): TreeStageResolution<T> | null => lastTree?.resolution ?? null,
    // 開閉の状態を変えたときの表示の順(最後の段の形のまま。描く前に付け替えを決めるため。同じ状態で描くと memo がそのまま使う)。
    previewTreeDisplay: (treeOpen: GridTreeOpenState | undefined): TreeDisplay<T> | null => {
      const last = lastTree;
      if (!last) {
        return null;
      }
      const { structure, layout } = last.resolution;
      const isOpen = memoTreeOpenResolver(
        structure.keys,
        structure.depth,
        treeOpen,
        last.inputs.defaultOpenDepth,
        last.inputs.filterSignature,
      );
      return memoTreeDisplay(layout, isOpen);
    },
    // 全部開いた表示の順(閉じた中の行も入る。エクスポート / 検索)。
    getTreeAllOpenDisplay: (): TreeDisplay<T> | null => {
      const last = lastTree;
      return last ? memoTreeAllOpen(last.resolution.layout) : null;
    },
    // 全部開いた行モデル(検索。開閉では作り直さない)。
    getTreeAllOpenRowModel: (): RowModel<T> | null => {
      const last = lastTree;
      return last
        ? memoTreeAllOpenRowModel(
            memoTreeAllOpen(last.resolution.layout),
            last.resolution.structure.rows,
            last.resolution.aggregates,
          )
        : null;
    },
    // 閉じている親のキー(GridState.closedTreeRows。絞り込みの間の開閉は入れない)。
    getClosedTreeRowKeys: (treeOpen: GridTreeOpenState | undefined): GridRowKey[] | null => {
      const last = lastTree;
      return last ? memoClosedTreeRowKeys(last.resolution.structure, treeOpen, last.inputs.defaultOpenDepth) : null;
    },
    // 最後に解決したツリーデータの段で、子を持つ行の集計のセルを読み取り専用にした canEditCell(段が無ければそのまま)。
    //   段は引数で受けません(シェルの useMemo で段から取った値を関数へ渡すと React Compiler の memo の保存が外れるため。
    //   シェルは段の子の数の配列を依存に入れ、集計の列があって段があるときだけ呼びます)。
    resolveTreeCanEditCell: (canEditCell: TreeCanEditCell<T> | undefined): TreeCanEditCell<T> | undefined => {
      const last = lastTree;
      return last && treeFeature
        ? memoTreeCanEditCell(last.resolution.structure.childCount, canEditCell, last.inputs.column)
        : canEditCell;
    },
    // ツリーデータの段があるとき、列幅の自動調整で木の列の文字の左に足す幅(無ければ undefined)。
    resolveTreeAutosizeLeadingWidth: (
      tree: TreeStageResolution<T> | null,
      columnKey: string | undefined,
    ): AutosizeCellLeadingWidth<T> | undefined =>
      tree && columnKey !== undefined && treeFeature ? memoTreeAutosizeLeadingWidth(tree.display, columnKey) : undefined,
    // 今の絞り込みの条件の文字列(開閉の action に入れる。ツリーデータが無効なら null)。
    getTreeFilterSignature: (): string | null => lastTree?.inputs.filterSignature ?? null,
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