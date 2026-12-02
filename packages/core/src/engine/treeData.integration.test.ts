// 追加(1.9.0 / ツリーデータ): 行の並びの段(rowPipeline)・エンジンの開閉の後の付け替え・ハンドル(createGridApi)・
//   エクスポートをつないだテストです(シェルが渡す入力と同じ形で組む)。
// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { createGridEngine } from './createGridEngine';
import { createRowPipelineResolver, type TreeStageInputs } from './rowPipeline';
import { fullCoreFeatures } from './fullFeatures';
import { createGridApi, type GridApiArgs } from './gridApi';
import { createExportCommands } from './exportCommands';
import { gridActions } from '../model/gridActions';
import type { GridColumn, GridUiState, RowModel } from '../model/gridTypes.unbound';
import { createUniformRowMetrics } from '../logic/verticalGeometry';
import { createDetailIndexCache } from '../logic/detailRow';
import type { GridPaneLayout } from '../logic/geometry';

type Row = { id: string; parent: string | null; name: string; amount: number };

// 1 ─┬─ 1-1 ─── 1-1-1
//    └─ 1-2
// 2 ─── 2-1
// 3
const makeRows = (): Row[] => [
  { id: '1', parent: null, name: '本社', amount: 0 },
  { id: '1-1', parent: '1', name: '営業部', amount: 0 },
  { id: '1-1-1', parent: '1-1', name: '東京', amount: 30 },
  { id: '1-2', parent: '1', name: '総務部', amount: 10 },
  { id: '2', parent: null, name: '支社', amount: 0 },
  { id: '2-1', parent: '2', name: '大阪', amount: 50 },
  { id: '3', parent: null, name: '倉庫', amount: 5 },
];
const columns: GridColumn<Row>[] = [
  { key: 'name', title: '名前', width: 160, filterType: 'text' },
  { key: 'amount', title: '金額', width: 100, filterType: 'number', aggFunc: 'sum' },
];
const rowKeyGetter = (row: Row) => row.id;
// シェルと同じく、集計のある列は同じ配列を渡します(毎回新しい配列だと親の集計を作り直す)。
const aggColumns = columns.filter((column) => column.aggFunc !== undefined);
const getParentKey = (row: Row) => row.parent;
const columnInputs = {
  columns,
  isServerSide: false,
  enableRowDrag: false,
  hasRowsChange: true,
  detailToggleColumnActive: false,
  renderDetailToggleCell: () => null,
};

// シェルと同じ順に、order → 木の段 → 行モデルを解きます。
const resolveView = (
  pipeline: ReturnType<typeof createRowPipelineResolver<Row>>,
  rows: Row[],
  ui: GridUiState,
  extra: Partial<TreeStageInputs<Row>> = {},
) => {
  const baseOrder = pipeline.resolveBaseOrder(rows.length);
  const filterSignature = pipeline.resolveTreeFilterSignature({
    manualFiltering: false,
    globalText: '',
    columnFilters: ui.filters.columnFilters,
  });
  const { order } = pipeline.resolveOrder({
    rows,
    filterSortColumns: columns,
    columnFilters: ui.filters.columnFilters,
    globalFilteredOrder: baseOrder,
    sort: ui.sort,
    rowDragAvailable: false,
    treeActive: true,
  });
  const resolution = pipeline.resolveClientSideRowModel({
    rows,
    order,
    rowGroupingActive: false,
    groupColumns: [],
    aggColumns,
    collapsedGroupKeys: new Set(),
    rowKeyGetter,
    sort: ui.sort,
    tree: {
      getParentKey,
      column: 'name',
      defaultOpenDepth: 'all',
      filterSignature,
      sortColumns: columns,
      treeOpen: ui.treeOpen,
      ...extra,
    },
  });
  return { order, filterSignature, ...resolution };
};

const keysOf = (rowModel: RowModel<Row>) =>
  Array.from({ length: rowModel.getRowCount() }, (_, index) => rowModel.getRowKey(index));

describe('ツリーデータの行の並びの段', () => {
  it('木の列は aggFunc があっても親の集計を出さず(子を持つ行も自分の名前)、編集もできる', () => {
    const pipeline = createRowPipelineResolver<Row>(fullCoreFeatures);
    const rows = makeRows();
    const engine = createGridEngine<Row>({
      features: fullCoreFeatures,
      columnInputs,
      serverSide: { isServerSide: false, enableGlobalFilter: true, enableColumnFilter: true, enableSorting: true },
    });
    // 合計行の個数のために木の列へ count を書いた形。
    const countColumns: GridColumn<Row>[] = [{ ...columns[0], aggFunc: 'count' }, columns[1]];
    const baseOrder = pipeline.resolveBaseOrder(rows.length);
    const ui = engine.store.getState();
    const sort = [{ columnKey: 'name', direction: 'desc' as const }];
    const { order } = pipeline.resolveOrder({
      rows,
      filterSortColumns: countColumns,
      columnFilters: ui.filters.columnFilters,
      globalFilteredOrder: baseOrder,
      sort,
      rowDragAvailable: false,
      treeActive: true,
    });
    const resolve = (target: ReturnType<typeof createRowPipelineResolver<Row>>, treeColumns: GridColumn<Row>[]) =>
      target.resolveClientSideRowModel({
        rows,
        order,
        rowGroupingActive: false,
        groupColumns: [],
        aggColumns: treeColumns.filter((column) => column.aggFunc !== undefined),
        collapsedGroupKeys: new Set(),
        rowKeyGetter,
        sort,
        tree: {
          getParentKey,
          column: 'name',
          defaultOpenDepth: 'all',
          filterSignature: null,
          sortColumns: treeColumns,
          treeOpen: ui.treeOpen,
        },
      });
    // 比べる相手(木の列に aggFunc が無い表)は別の解決で(memo を分ける)。
    const plain = resolve(createRowPipelineResolver<Row>(fullCoreFeatures), columns);
    const resolution = resolve(pipeline, countColumns);
    expect(resolution.rowModel.getTreeRow?.(0)?.aggregates).toEqual({ amount: 40 });
    // 名前の降順は自分の名前で(個数ではなく)。
    expect(keysOf(resolution.rowModel)).toEqual(keysOf(plain.rowModel));
    const canEditCell = pipeline.resolveTreeCanEditCell(undefined)!;
    const parent = rows[0]!;
    expect(canEditCell(0, 0, parent, countColumns[0]!, { sourceRowIndex: 0, rowKey: '1' })).toBe(true);
    expect(canEditCell(0, 1, parent, countColumns[1]!, { sourceRowIndex: 0, rowKey: '1' })).toBe(false);
  });

  it('親から順に広げ、深さ・子の有無・きょうだいの位置と、子を持つ行の集計を出す', () => {
    const pipeline = createRowPipelineResolver<Row>(fullCoreFeatures);
    const rows = makeRows();
    const engine = createGridEngine<Row>({
      features: fullCoreFeatures,
      columnInputs,
      serverSide: { isServerSide: false, enableGlobalFilter: true, enableColumnFilter: true, enableSorting: true },
    });
    const view = resolveView(pipeline, rows, engine.store.getState());
    expect(keysOf(view.rowModel)).toEqual(['1', '1-1', '1-1-1', '1-2', '2', '2-1', '3']);
    expect(view.rowModel.getTreeRow?.(0)).toMatchObject({ level: 0, hasChildren: true, open: true, posInSet: 1, setSize: 3 });
    expect(view.rowModel.getTreeRow?.(2)).toMatchObject({ level: 2, hasChildren: false, posInSet: 1, setSize: 1 });
    // 本社 = 東京 30 + 総務部 10(末端の行だけ。営業部の 0 は数えない)。営業部 = 東京 30。
    expect(view.rowModel.getTreeRow?.(0)?.aggregates).toEqual({ amount: 40 });
    expect(view.rowModel.getTreeRow?.(1)?.aggregates).toEqual({ amount: 30 });
    expect(view.rowModel.getTreeRow?.(6)?.aggregates).toBeUndefined();
    engine.dispose();
  });

  it('defaultOpenDepth: 0 は一番上だけ。開閉の状態だけを変えると木の形と並びは前のまま', () => {
    const pipeline = createRowPipelineResolver<Row>(fullCoreFeatures);
    const rows = makeRows();
    const engine = createGridEngine<Row>({
      features: fullCoreFeatures,
      columnInputs,
      serverSide: { isServerSide: false, enableGlobalFilter: true, enableColumnFilter: true, enableSorting: true },
    });
    const closed = resolveView(pipeline, rows, engine.store.getState(), { defaultOpenDepth: 0 });
    expect(keysOf(closed.rowModel)).toEqual(['1', '2', '3']);
    engine.store.dispatch(gridActions.setTreeRowsOpen(['1'], true, null));
    const opened = resolveView(pipeline, rows, engine.store.getState(), { defaultOpenDepth: 0 });
    expect(keysOf(opened.rowModel)).toEqual(['1', '1-1', '1-2', '2', '3']);
    expect(opened.tree?.structure).toBe(closed.tree?.structure);
    expect(opened.tree?.layout).toBe(closed.tree?.layout);
    expect(opened.tree?.aggregates).toBe(closed.tree?.aggregates);
    engine.dispose();
  });

  it('並べ替えはきょうだいの中で(親は子を連れて動く)。集計のある列は親を集計値で比べる', () => {
    const pipeline = createRowPipelineResolver<Row>(fullCoreFeatures);
    const rows = makeRows();
    const engine = createGridEngine<Row>({
      features: fullCoreFeatures,
      columnInputs,
      serverSide: { isServerSide: false, enableGlobalFilter: true, enableColumnFilter: true, enableSorting: true },
    });
    engine.store.dispatch(gridActions.setSort([{ columnKey: 'amount', direction: 'desc' }]));
    const view = resolveView(pipeline, rows, engine.store.getState());
    // 一番上: 支社 50 > 本社 40 > 倉庫 5。本社の下: 営業部 30 > 総務部 10。
    expect(keysOf(view.rowModel)).toEqual(['2', '2-1', '1', '1-1', '1-1-1', '1-2', '3']);
    engine.dispose();
  });

  it('絞り込みは当たった行とそこまでの親を出し、親の集計は当たった行だけ。条件の文字列が付く', () => {
    const pipeline = createRowPipelineResolver<Row>(fullCoreFeatures);
    const rows = makeRows();
    const engine = createGridEngine<Row>({
      features: fullCoreFeatures,
      columnInputs,
      serverSide: { isServerSide: false, enableGlobalFilter: true, enableColumnFilter: true, enableSorting: true },
    });
    engine.store.dispatch(gridActions.setColumnFilter('name', { kind: 'text', value: '東京' }));
    const view = resolveView(pipeline, rows, engine.store.getState());
    expect(view.filterSignature).not.toBeNull();
    expect(keysOf(view.rowModel)).toEqual(['1', '1-1', '1-1-1']);
    expect(view.rowModel.getTreeRow?.(0)).toMatchObject({ matched: false, aggregates: { amount: 30 } });
    expect(view.rowModel.getTreeRow?.(2)).toMatchObject({ matched: true });
    // 当たった行の数(件数の表示)は order の長さ。
    expect(view.order.length).toBe(1);
    engine.dispose();
  });

  it('1 セルの編集(同じキーと親の行を差し替え)では木の形を作り直さない', () => {
    const pipeline = createRowPipelineResolver<Row>(fullCoreFeatures);
    const rows = makeRows();
    const engine = createGridEngine<Row>({
      features: fullCoreFeatures,
      columnInputs,
      serverSide: { isServerSide: false, enableGlobalFilter: true, enableColumnFilter: true, enableSorting: true },
    });
    const before = resolveView(pipeline, rows, engine.store.getState());
    const edited = rows.slice();
    edited[2] = { ...rows[2], amount: 31 };
    const after = resolveView(pipeline, edited, engine.store.getState());
    expect(after.tree?.structure.parent).toBe(before.tree?.structure.parent);
    expect(after.tree?.visibility).toBe(before.tree?.visibility);
    expect(after.rowModel.getTreeRow?.(0)?.aggregates).toEqual({ amount: 41 });
    expect(after.rowModel.getRow(2)).toBe(edited[2]);
    engine.dispose();
  });
});

describe('ツリーデータの開閉の後のアクティブセルと選択', () => {
  it('閉じて隠れた行にあったアクティブセルと選択は閉じた親へ、見えたままの行は行のキーで付いていく', () => {
    const rows = makeRows();
    const engine = createGridEngine<Row>({
      features: fullCoreFeatures,
      columnInputs,
      serverSide: { isServerSide: false, enableGlobalFilter: true, enableColumnFilter: true, enableSorting: true },
    });
    // エンジンの行の並びの段で今の表を解いておく(付け替えはこの段の最後の結果で求める)。
    resolveView(engine.rowPipeline, rows, engine.store.getState());
    // 東京(ビューの 2)にアクティブセル。
    engine.store.dispatch(gridActions.startSelection({ row: 2, col: 1 }));
    engine.store.dispatch(gridActions.endSelection());
    engine.store.dispatch(gridActions.setTreeRowsOpen(['1-1'], false, null));
    expect(engine.store.getState().activeCell).toEqual({ row: 1, col: 1 });
    resolveView(engine.rowPipeline, rows, engine.store.getState());
    // 倉庫(ビューの 5 = 営業部を閉じた後)にいて、本社を閉じると 倉庫 は 3 へ(1 / 2 / 2-1 / 3)。
    engine.store.dispatch(gridActions.startSelection({ row: 5, col: 0 }));
    engine.store.dispatch(gridActions.endSelection());
    engine.store.dispatch(gridActions.setTreeRowsOpen(['1'], false, null));
    expect(engine.store.getState().activeCell).toEqual({ row: 3, col: 0 });
    expect(engine.store.getState().selection).toMatchObject({ type: 'cell', range: { start: { row: 3 }, end: { row: 3 } } });
    engine.dispose();
  });
});

const paneLayout: GridPaneLayout<Row> = {
  left: { pane: 'left', entries: [], totalWidth: 0 },
  center: {
    pane: 'center',
    entries: columns.map((column, logicalIndex) => ({
      column,
      logicalIndex,
      paneLocalStart: logicalIndex * 100,
      paneLocalSize: 100,
      paneLocalEnd: logicalIndex * 100 + 100,
    })),
    totalWidth: 200,
  },
  right: { pane: 'right', entries: [], totalWidth: 0 },
};

// ハンドルを、エンジンの store と行の並びの段につないで作ります(描き直しは render() を呼ぶ)。
const setupHandle = (options: { defaultOpenDepth?: number | 'all' } = {}) => {
  const rows = makeRows();
  const engine = createGridEngine<Row>({
    features: fullCoreFeatures,
    columnInputs,
    serverSide: { isServerSide: false, enableGlobalFilter: true, enableColumnFilter: true, enableSorting: true },
  });
  const api = createGridApi<Row>({ export: { createExportCommands }, treeData: fullCoreFeatures.treeData });
  const notified: { rowKey: string | number; open: boolean }[] = [];
  const scrollElement = document.createElement('div');
  scrollElement.scrollTo = vi.fn() as typeof scrollElement.scrollTo;
  const render = () => {
    const ui = engine.store.getState();
    const view = resolveView(engine.rowPipeline, rows, ui, { defaultOpenDepth: options.defaultOpenDepth ?? 'all' });
    const stage = view.tree;
    if (!stage) {
      throw new Error('tree stage');
    }
    const count = view.rowModel.getRowCount();
    const args: GridApiArgs<Row> = {
      scrollContainerRef: { current: scrollElement },
      dispatch: engine.store.dispatch,
      getUiState: engine.store.getState,
      rowModel: view.rowModel,
      viewRowCount: count,
      leafRowCount: view.order.length,
      groupTree: null,
      rowMetrics: createUniformRowMetrics(count, 30),
      paneLayout,
      orderedColumns: columns,
      columns,
      onColumnsChange: undefined,
      uiState: ui,
      headerHeight: 36,
      verticalScaleFactor: 1,
      leftPaneTotalWidth: 0,
      rightPaneTotalWidth: 0,
      centerLeadingWidth: 56,
      windowFirstRow: 0,
      windowLastRow: count - 1,
      physicalBodyHeight: 90,
      rows,
      isServerSide: false,
      serverSideRefresh: vi.fn(),
      serverSideRetryFailed: vi.fn(),
      resolvedRowKeyGetter: rowKeyGetter,
      isRowExportable: undefined,
      activeToolPanelTab: null,
      openToolPanel: vi.fn(),
      closeToolPanel: vi.fn(),
      undoRows: vi.fn(),
      redoRows: vi.fn(),
      canUndoRows: () => false,
      canRedoRows: () => false,
      clearUndoHistory: vi.fn(),
      detailRowEnabled: false,
      detailIsExpandable: undefined,
      detailIndexCacheRef: { current: createDetailIndexCache() },
      moveRowByKey: vi.fn(),
      commitRowSelection: vi.fn(),
      markApiScroll: vi.fn(),
      find: { open: vi.fn(), close: vi.fn(), next: vi.fn(), prev: vi.fn() },
      treeData: {
        stage,
        columnKey: 'name',
        filterSignature: view.filterSignature,
        getClosedRowKeys: (treeOpen) => engine.rowPipeline.getClosedTreeRowKeys(treeOpen),
        getAllOpenDisplay: () => engine.rowPipeline.getTreeAllOpenDisplay(),
        notifyOpenChange: (rowKey, open) => {
          notified.push({ rowKey, open });
        },
      },
    };
    api.update(args);
    api.settleBottomPin();
    return view;
  };
  render();
  return { engine, api, render, notified, rows };
};

describe('ツリーデータのハンドル', () => {
  it('setTreeRowOpen は 1 行を開閉して知らせ、子の無い行・同じ状態では何もしない', () => {
    const { engine, api, render, notified } = setupHandle();
    api.handle.setTreeRowOpen('1-1', false);
    expect(keysOf(render().rowModel)).toEqual(['1', '1-1', '1-2', '2', '2-1', '3']);
    api.handle.setTreeRowOpen('1-1', false);
    api.handle.setTreeRowOpen('3', false);
    expect(notified).toEqual([{ rowKey: '1-1', open: false }]);
    expect(api.handle.getState().closedTreeRows).toEqual(['1-1']);
    engine.dispose();
  });

  it('collapseAllTreeRows / expandAllTreeRows は知らせずにまとめて開閉し、applyState の closedTreeRows で戻せる', () => {
    const { engine, api, render, notified } = setupHandle();
    api.handle.collapseAllTreeRows();
    expect(keysOf(render().rowModel)).toEqual(['1', '2', '3']);
    expect(api.handle.getState().closedTreeRows).toEqual(['1', '1-1', '2']);
    api.handle.expandAllTreeRows();
    expect(render().rowModel.getRowCount()).toBe(7);
    api.handle.applyState({ closedTreeRows: ['2'] });
    expect(keysOf(render().rowModel)).toEqual(['1', '1-1', '1-1-1', '1-2', '2', '3']);
    expect(notified).toEqual([]);
    engine.dispose();
  });

  it('revealRow は閉じた親を開き(知らせる)、次の描画でその行までスクロールする', () => {
    const { engine, api, render, notified } = setupHandle({ defaultOpenDepth: 0 });
    api.handle.revealRow('1-1-1');
    expect(notified).toEqual([
      { rowKey: '1', open: true },
      { rowKey: '1-1', open: true },
    ]);
    const view = render();
    expect(keysOf(view.rowModel)).toEqual(['1', '1-1', '1-1-1', '1-2', '2', '3']);
    engine.dispose();
  });

  it('絞り込みの間の開閉は控え、絞り込みを外すと前の開閉に戻る', () => {
    const { engine, api, render } = setupHandle();
    api.handle.setTreeRowOpen('2', false);
    render();
    engine.store.dispatch(gridActions.setColumnFilter('name', { kind: 'text', value: '大阪' }));
    // 当たった行までの親は開いて見せる(閉じていた 支社 も)。
    expect(keysOf(render().rowModel)).toEqual(['2', '2-1']);
    api.handle.setTreeRowOpen('2', false);
    expect(keysOf(render().rowModel)).toEqual(['2']);
    // 絞り込みの間は getState().closedTreeRows に入れない(絞り込む前の開閉のまま)。
    expect(api.handle.getState().closedTreeRows).toEqual(['2']);
    engine.store.dispatch(gridActions.clearColumnFilter('name'));
    expect(keysOf(render().rowModel)).toEqual(['1', '1-1', '1-1-1', '1-2', '2', '3']);
    engine.dispose();
  });

  it('エクスポートは閉じた中の行も親から順に出し、深さと親の集計値を添える。CSV の字下げは選べる', () => {
    const { engine, api, render } = setupHandle();
    api.handle.collapseAllTreeRows();
    render();
    const data = api.handle.getExportData();
    expect(data.rows.map((cells) => cells[0]?.text)).toEqual(['本社', '営業部', '東京', '総務部', '支社', '大阪', '倉庫']);
    expect(data.treeLevels).toEqual([0, 1, 2, 1, 0, 1, 0]);
    expect(data.rows[0]?.[1]?.value).toBe(40);
    expect(api.handle.exportCsv().split('\r\n')[1]).toBe('本社,40');
    expect(api.handle.exportCsv({ treeIndent: true }).split('\r\n')[3]).toBe('　　東京,30');
    expect(api.handle.exportCsv({ treeIndent: '-' }).split('\r\n')[2]).toBe('-営業部,30');
    engine.dispose();
  });

  it('木の列のセルのキーで開閉し、ほかの列では使わない', () => {
    const { engine, api, render, notified } = setupHandle();
    expect(api.toggleTreeCell({ row: 0, col: 1 }, false)).toBe(false);
    expect(api.toggleTreeCell({ row: 0, col: 0 }, false)).toBe(true);
    expect(keysOf(render().rowModel)).toEqual(['1', '2', '2-1', '3']);
    // 子の無い行でもキーは使う(何もしない)。
    expect(api.toggleTreeCell({ row: 3, col: 0 }, false)).toBe(true);
    expect(notified).toEqual([{ rowKey: '1', open: false }]);
    engine.dispose();
  });

  it('revealCell は親を開いて、次の描画でそのセルを選ぶ(検索の移動)', () => {
    const { engine, api, render } = setupHandle({ defaultOpenDepth: 0 });
    api.revealCell('2-1', 1);
    render();
    expect(engine.store.getState().activeCell).toEqual({ row: 2, col: 1 });
    engine.dispose();
  });
});
