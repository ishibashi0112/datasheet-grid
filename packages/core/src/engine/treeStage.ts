// 追加(1.9.0 / ツリーデータ treeData): ツリーデータの段です(React 非依存。engine/rowPipeline から呼ぶ)。logic/treeData の 5 段
//   (木の形 → 見せる行 → 親の集計 → きょうだいの並び → 開閉の適用)を別々に覚え、最後に解いた段をハンドル(getState /
//   revealRow / エクスポート / 検索)とエンジンの付け替えへ渡します。機能セットの treeData(`createTreeStage`)から
//   行パイプラインへ渡し(createRowPipelineResolver の引数)、無い構成ではこのモジュールを読みません(/lite でツリーデータを
//   組み込まないときの大きさに入れないため。行パイプラインはツリーデータの段を通さず、ハンドルは平らな表のまま)。
import type {
  ColumnFilterValue,
  GridColumn,
  GridRowKey,
  GridSortState,
  GridTreeOpenState,
  GridTreeRow,
  RowModel,
} from '../model/gridTypes.unbound';
import { getCellValue } from '../utils/permissions';
import {
  buildTreeStructure,
  collectClosedAncestorKeys,
  collectClosedTreeRowKeys,
  createTreeAutosizeLeadingWidth,
  createTreeCanEditCell,
  createTreeOpenResolver,
  flattenTree,
  layoutTree,
  resolveTreeAggregates,
  resolveTreeVisibility,
  type TreeAggregates,
  type TreeCanEditCell,
  type TreeDisplay,
  type TreeLayout,
  type TreeStructure,
  type TreeVisibility,
} from '../logic/treeData';
import type { RowOrder } from '../logic/filtering';
import { buildServerSideQuery, serializeServerSideQuery } from '../logic/serverSideQuery';
import type { AutosizeAggregateTextOf, AutosizeCellLeadingWidth } from '../logic/columnAutosize';
import {
  formatTotalRowCellText,
  resolveTotalRowCaption,
  type TotalRowCaptionLocaleText,
} from '../logic/totalRow';
import { createMemo } from './memo';
import { createSortedOrderResolver } from './rowPipeline';

const EMPTY_SORT: GridSortState = [];
// 絞り込みの条件の文字列と相対日付の範囲のキーの区切り(rowPipeline の serverSide の queryKey と同じ)。
const SIGNATURE_SEPARATOR = '\u0000';

// ツリーデータの段の入力です。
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

// ツリーデータの段の結果です。
export type TreeStageResolution<T> = {
  structure: TreeStructure<T>;
  visibility: TreeVisibility;
  aggregates: TreeAggregates;
  layout: TreeLayout<T>;
  display: TreeDisplay<T>;
};

export const createTreeStage = <T,>() => {
  // きょうだいの並べ替え用(見せる行を全体にソートし、その順に親ごとの子の列へ配る。行パイプラインの全体のソートとはキャッシュを分ける)。
  const resolveTreeSorted = createSortedOrderResolver<T>();
  // 1. 木の形。rows が変わったら前の形を渡して差分で調べる(キーと親のキーが同じなら前の配列のまま)。getParentKey /
  //   rowKeyGetter の参照だけが変わったとき(利用側がインラインで渡す)は作り直しません(中身を変えたら rows も作り直す前提)。
  let treeStructureCache: TreeStructure<T> | null = null;
  const resolveTreeStructure = (
    rows: T[],
    rowKeyGetter: (row: T, index: number) => GridRowKey,
    getParentKey: (row: T) => GridRowKey | null | undefined,
  ): TreeStructure<T> | null => {
    const next = buildTreeStructure(rows, rowKeyGetter, getParentKey, treeStructureCache);
    treeStructureCache = next;
    return next;
  };
  // 2. 見せる行(形の配列 parent が同じなら、rows が変わっても作り直さない)。
  const memoTreeVisibility = createMemo(
    (_parent: Int32Array, matchedOrder: RowOrder | null, structure: TreeStructure<T>): TreeVisibility =>
      resolveTreeVisibility(structure, matchedOrder),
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
      resolveTreeAggregates(structure, visibility, aggColumns),
  );
  // 4. きょうだいの並び(並べ替えの結果の順が同じなら作り直さない)。
  const memoTreeLayout = createMemo(
    (_parent: Int32Array, visibility: TreeVisibility, siblingOrder: RowOrder, structure: TreeStructure<T>): TreeLayout<T> =>
      layoutTree(structure, visibility, siblingOrder),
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
    ) => createTreeOpenResolver({ keys, depth }, { state, defaultOpenDepth, filterSignature }),
  );
  const memoTreeDisplay = createMemo(
    (layout: TreeLayout<T>, isOpen: (index: number) => boolean): TreeDisplay<T> => flattenTree(layout, isOpen),
  );
  // 全部開いた表示の順(エクスポート / 検索)。
  const memoTreeAllOpen = createMemo(
    (layout: TreeLayout<T>): TreeDisplay<T> => flattenTree(layout, () => true),
  );
  const memoClosedTreeRowKeys = createMemo(
    (
      structure: TreeStructure<T>,
      openDepth: Int32Array,
      state: GridTreeOpenState | undefined,
      defaultOpenDepth: number | 'all',
    ): GridRowKey[] =>
      collectClosedTreeRowKeys(
        { keys: structure.keys, depth: openDepth, childCount: structure.childCount },
        { state, defaultOpenDepth },
      ),
  );
  // 追加(1.9.0 の実アプリの点検 T6-01): defaultOpenDepth で開くかを決める深さ。子を持つ行は、子を持つ行として初めて出たときの
  //   深さを覚えます(移した行が、移した先の深さで勝手に開いたり閉じたりしていた。開閉は行に付く)。子の無い行は今の深さ。
  //   形(rows)が変わったときだけ前の形のキーから引き直します。
  let openDepthCache: { structure: TreeStructure<T>; openDepth: Int32Array } | null = null;
  const resolveOpenDepth = (structure: TreeStructure<T>): Int32Array => {
    const previous = openDepthCache;
    if (previous?.structure === structure) {
      return previous.openDepth;
    }
    const { keys, depth, childCount } = structure;
    let openDepth = depth;
    if (previous) {
      const previousIndex = previous.structure.keyToIndex;
      const previousDepth = previous.openDepth;
      const previousChildCount = previous.structure.childCount;
      let copied: Int32Array | null = null;
      for (let index = 0; index < keys.length; index += 1) {
        if (childCount[index] === 0) {
          continue;
        }
        const before = previousIndex.get(keys[index]);
        if (before === undefined || previousChildCount[before] === 0) {
          continue;
        }
        const remembered = previousDepth[before];
        if (remembered !== depth[index]) {
          copied ??= Int32Array.from(depth);
          copied[index] = remembered;
        }
      }
      openDepth = copied ?? depth;
    }
    openDepthCache = { structure, openDepth };
    return openDepth;
  };
  // 追加(1.9.0): 子を持つ行の集計のセルを読み取り専用にする canEditCell と、列幅の自動調整で木の列に足す幅(シェルが渡す)。
  //   機能の部品をシェルの useMemo の中で呼ぶと React Compiler の memo の保存が外れるため、ここで memo にします。
  const memoTreeCanEditCell = createMemo(
    (childCount: Int32Array, canEditCell: TreeCanEditCell<T> | undefined, treeColumnKey: string): TreeCanEditCell<T> =>
      createTreeCanEditCell<T>({ childCount }, canEditCell, treeColumnKey),
  );
  const memoTreeAutosizeLeadingWidth = createMemo(
    (display: TreeDisplay<T>, columnKey: string): AutosizeCellLeadingWidth<T> =>
      createTreeAutosizeLeadingWidth<T>(display, columnKey),
  );
  // 列幅の自動調整で、子を持つ行の集計のセルを集計の文字で測るための中身(セルの描画 GridTreeAggregateValue と同じ書式)。
  const memoTreeAutosizeAggregateText = createMemo(
    (display: TreeDisplay<T>, aggregates: TreeAggregates, texts: TotalRowCaptionLocaleText): AutosizeAggregateTextOf<T> | undefined => {
      if (aggregates.size === 0) {
        return undefined;
      }
      const { order } = display;
      return (column, viewIndex) => {
        const values = aggregates.get(order[viewIndex]);
        if (values === undefined || !Object.prototype.hasOwnProperty.call(values, column.key)) {
          return undefined;
        }
        const kind = typeof column.aggFunc === 'string' ? column.aggFunc : 'custom';
        const text = formatTotalRowCellText(column, { value: values[column.key], kind });
        return { text, caption: text !== '' ? resolveTotalRowCaption(kind, texts) : undefined };
      };
    },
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
      resolveOpenDepth(structure),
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

  // 追加(1.9.0 / ツリーデータ): 絞り込みの条件の文字列(条件が無ければ null)。絞り込みの間の開閉の控えを条件ごとに分けるため。
  let lastTreeFilterSignature: string | null | undefined;
  let lastRawFilterSignature: string | null = null;
  let filterSignatureEpoch = 0;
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
    // 段を解きます(木の形が作れなければ null)。rowModel は見せる行の行モデル。
    resolve: (
      rows: T[],
      order: RowOrder,
      aggColumns: GridColumn<T>[],
      sort: GridSortState,
      rowKeyGetter: (row: T, index: number) => GridRowKey,
      inputs: TreeStageInputs<T>,
    ): { resolution: TreeStageResolution<T>; rowModel: RowModel<T> } | null => {
      const resolution = resolveTreeStage(rows, order, aggColumns, sort, rowKeyGetter, inputs);
      return resolution === null
        ? null
        : { resolution, rowModel: memoTreeRowModel(resolution.display, rows, resolution.aggregates) };
    },
    // ツリーデータが効いていない(行パイプラインが段を通さなかった)とき、最後の段を忘れます。
    reset: (): void => {
      lastTree = null;
    },
    // 追加(1.9.0): ツリーデータの絞り込みの条件の文字列(シェルが絞り込みに使った値 = 遅延した値を渡す)。
    //   pending(全体フィルターを時間分割で当てている途中 = 行の並びはまだ前の条件)の間は前の文字列のままにします(条件だけ先に
    //   変わると、前の並びの行が全部「当たった行」になり、木が一瞬全部開いていた)。
    resolveFilterSignature: (inputs: {
      manualFiltering: boolean;
      globalText: string;
      columnFilters: Record<string, ColumnFilterValue>;
      relativeDateKey?: string | undefined;
      pending?: boolean | undefined;
      changedOnly?: boolean | undefined;
    }): string | null => {
      if (inputs.pending === true && lastTreeFilterSignature !== undefined) {
        return lastTreeFilterSignature;
      }
      const filterSignature = memoTreeFilterSignature(
        inputs.manualFiltering,
        inputs.globalText,
        inputs.columnFilters,
        inputs.relativeDateKey ?? '',
      );
      // 追加(1.13.0 の実アプリでの点検 RD6-02): 差分の表示の changedOnly も絞り込みとして扱います(変更のある行 = 当たった行と
      //   その上の親を出す。条件の文字列が null のままだと、木の段が行の並びを読まず、全部の行が出ていた)。
      const raw =
        inputs.changedOnly === true ? `${filterSignature ?? ''}${SIGNATURE_SEPARATOR}changedOnly` : filterSignature;
      // 追加(1.9.0 の実アプリの点検 T6-03): 条件が変わるたびに番号を足します(別の条件や絞り込みなしを挟んで同じ条件へ戻ったとき、
      //   前にその条件の間で閉じた行が閉じたまま出ていた。絞り込みの間の開閉は、その絞り込みが続いている間だけ)。
      if (raw !== lastRawFilterSignature) {
        lastRawFilterSignature = raw;
        filterSignatureEpoch += 1;
      }
      lastTreeFilterSignature = raw === null ? null : `${raw}${SIGNATURE_SEPARATOR}${filterSignatureEpoch}`;
      return lastTreeFilterSignature;
    },
    // 追加(1.9.0 / ツリーデータ): 最後に解決したツリーデータの段(無効なら null)。
    getStage: (): TreeStageResolution<T> | null => lastTree?.resolution ?? null,
    // 開閉の状態を変えたときの表示の順(最後の段の形のまま。描く前に付け替えを決めるため。同じ状態で描くと memo がそのまま使う)。
    previewDisplay: (treeOpen: GridTreeOpenState | undefined): TreeDisplay<T> | null => {
      const last = lastTree;
      if (!last) {
        return null;
      }
      const { structure, layout } = last.resolution;
      const isOpen = memoTreeOpenResolver(
        structure.keys,
        resolveOpenDepth(structure),
        treeOpen,
        last.inputs.defaultOpenDepth,
        last.inputs.filterSignature,
      );
      return memoTreeDisplay(layout, isOpen);
    },
    // 開閉の状態から行の開閉を答える関数(最後の段の形のまま。ハンドルが store の今の開閉で読む。TDA-1 / TDA-4)。
    //   描いた段の display.open は、同じ act の中で閉じた直後や、閉じた親の中の(描いていない)行では今の開閉と違います。
    //   memo を通さないのは、描画の memo の控えを置き換えないため(作るのは数行)。
    getOpenResolver: (treeOpen: GridTreeOpenState | undefined): ((index: number) => boolean) | null => {
      const last = lastTree;
      if (!last) {
        return null;
      }
      const { structure } = last.resolution;
      return createTreeOpenResolver({ keys: structure.keys, depth: resolveOpenDepth(structure) }, {
        state: treeOpen,
        defaultOpenDepth: last.inputs.defaultOpenDepth,
        filterSignature: last.inputs.filterSignature,
      });
    },
    // 全部開いた表示の順(閉じた中の行も入る。エクスポート / 検索)。
    getAllOpenDisplay: (): TreeDisplay<T> | null => {
      const last = lastTree;
      return last ? memoTreeAllOpen(last.resolution.layout) : null;
    },
    // 全部開いた行モデル(検索。開閉では作り直さない)。
    getAllOpenRowModel: (): RowModel<T> | null => {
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
    getClosedRowKeys: (treeOpen: GridTreeOpenState | undefined): GridRowKey[] | null => {
      const last = lastTree;
      return last
        ? memoClosedTreeRowKeys(
            last.resolution.structure,
            resolveOpenDepth(last.resolution.structure),
            treeOpen,
            last.inputs.defaultOpenDepth,
          )
        : null;
    },
    // 追加(1.9.0 の実アプリの点検 T1-04 / T3-05): rowKeys の行(未保存の行)の上にある閉じた親のキー(閉じた親の行番号の点)。
    getClosedAncestorKeys: (
      treeOpen: GridTreeOpenState | undefined,
      rowKeys: Iterable<GridRowKey>,
    ): Set<GridRowKey> | null => {
      const last = lastTree;
      if (!last) {
        return null;
      }
      const { structure, visibility } = last.resolution;
      const isOpen = memoTreeOpenResolver(
        structure.keys,
        resolveOpenDepth(structure),
        treeOpen,
        last.inputs.defaultOpenDepth,
        last.inputs.filterSignature,
      );
      return collectClosedAncestorKeys(structure, visibility.included, isOpen, rowKeys);
    },
    // 最後に解決したツリーデータの段で、子を持つ行の集計のセルを読み取り専用にした canEditCell(段が無ければそのまま)。
    //   段は引数で受けません(シェルの useMemo で段から取った値を関数へ渡すと React Compiler の memo の保存が外れるため。
    //   シェルは段の子の数の配列を依存に入れ、集計の列があって段があるときだけ呼びます)。
    resolveCanEditCell: (canEditCell: TreeCanEditCell<T> | undefined): TreeCanEditCell<T> | undefined => {
      const last = lastTree;
      return last
        ? memoTreeCanEditCell(last.resolution.structure.childCount, canEditCell, last.inputs.column)
        : canEditCell;
    },
    // ツリーデータの段があるとき、列幅の自動調整で木の列の文字の左に足す幅(無ければ undefined)。
    resolveAutosizeAggregateText: (
      tree: TreeStageResolution<T> | null,
      texts: TotalRowCaptionLocaleText,
    ): AutosizeAggregateTextOf<T> | undefined =>
      tree ? memoTreeAutosizeAggregateText(tree.display, tree.aggregates, texts) : undefined,
    resolveAutosizeLeadingWidth: (
      tree: TreeStageResolution<T> | null,
      columnKey: string | undefined,
    ): AutosizeCellLeadingWidth<T> | undefined =>
      tree && columnKey !== undefined ? memoTreeAutosizeLeadingWidth(tree.display, columnKey) : undefined,
    // 今の絞り込みの条件の文字列(開閉の action に入れる。ツリーデータが無効なら null)。
    getFilterSignature: (): string | null => lastTree?.inputs.filterSignature ?? null,
  };
};

export type TreeStage<T> = ReturnType<typeof createTreeStage<T>>;