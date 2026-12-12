// 追加(1.15.0 / ページ送り): ページ送りのコントローラ・reducer・命令的 API(通し番号の行・ほかのページへの切り替え)・
//   エクスポートの scope 'page'・状態の保存と戻しを、本物の store(エンジン)で確かめます。
// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createGridEngine } from './createGridEngine';
import { fullCoreFeatures } from './fullFeatures';
import { createGridApi, type GridApiArgs } from './gridApi';
import { createExportCommands } from './exportCommands';
import { createPaginationController, type PaginationController } from './paginationController';
import { multiRangeSelectionCore } from './multiRangeSelection';
import { gridActions } from '../model/gridActions';
import { createInitialGridUiState, gridUiReducer } from '../model/gridReducer';
import type { GridColumn, GridLabelRow, GridPageInfo, GridUiState, RowModel } from '../model/gridTypes.unbound';
import { resolvePaginationOptions, type PageWindow } from '../logic/pagination';
import { createUniformRowMetrics } from '../logic/verticalGeometry';
import { createDetailIndexCache } from '../logic/detailRow';
import type { GridPaneLayout } from '../logic/geometry';

type Row = { id: number; name: string };
const columns: GridColumn<Row>[] = [
  { key: 'id', title: 'ID', width: 80 },
  { key: 'name', title: '名前', width: 120 },
];
const makeRows = (count: number): Row[] => Array.from({ length: count }, (_, index) => ({ id: index + 1, name: `r${index + 1}` }));
// labels = ラベル行にする行(通し番号。1.19.0 の selectRanges のテストで使う)。
const makeModel = (rows: Row[], labels?: ReadonlySet<number>): RowModel<Row> => ({
  getRowCount: () => rows.length,
  getRow: (index) => (labels?.has(index) ? undefined : rows[index]) as Row,
  getSourceIndex: (index) => (rows[index] === undefined ? (undefined as unknown as number) : index),
  getRowKey: (index) => rows[index]?.id,
  ...(labels
    ? {
        getLabelRow: (index: number) =>
          labels.has(index) ? ({ row: rows[index], label: `見出し ${index}` } as unknown as GridLabelRow<Row>) : undefined,
      }
    : {}),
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
const makeScrollElement = () => {
  const el = document.createElement('div');
  let scrollTop = 0;
  let scrollLeft = 0;
  Object.defineProperty(el, 'scrollTop', { get: () => scrollTop, set: (v: number) => (scrollTop = v) });
  Object.defineProperty(el, 'scrollLeft', { get: () => scrollLeft, set: (v: number) => (scrollLeft = v) });
  Object.defineProperty(el, 'clientHeight', { value: 100 });
  Object.defineProperty(el, 'clientWidth', { value: 300 });
  Object.defineProperty(el, 'scrollHeight', { value: 5000 });
  Object.defineProperty(el, 'scrollWidth', { value: 300 });
  el.scrollTo = ((options: ScrollToOptions) => {
    if (typeof options.top === 'number') scrollTop = options.top;
    if (typeof options.left === 'number') scrollLeft = options.left;
  }) as typeof el.scrollTo;
  return el;
};

// 本物の reducer と、ページ送りのコントローラ・命令的 API を描く手順(resolveWindow → wrap → update)でつなぐ小さな表。
const setup = (
  count: number,
  pagination: Parameters<typeof resolvePaginationOptions>[0] = { pageSize: 10 },
  initialPage?: number,
  // 追加(1.19.0 / 複数の範囲): ラベル行(通し番号)と、範囲を足せる表か。
  extra: { labels?: ReadonlySet<number>; multiRange?: boolean } = {},
) => {
  let ui: GridUiState = createInitialGridUiState();
  if (initialPage !== undefined) {
    ui = { ...ui, page: initialPage };
  }
  const dispatch = vi.fn((action: Parameters<typeof gridUiReducer>[1]) => {
    ui = gridUiReducer(ui, action);
  });
  const getUiState = () => ui;
  let rows = makeRows(count);
  let full = makeModel(rows, extra.labels);
  const controller: PaginationController<Row> = createPaginationController<Row>();
  const api = createGridApi<Row>({
    export: { createExportCommands },
    ...(extra.multiRange ? { multiRangeSelection: multiRangeSelectionCore } : {}),
  });
  const scrollContainerRef = { current: makeScrollElement() };
  const onPageChange = vi.fn<(info: GridPageInfo) => void>();
  const options = resolvePaginationOptions(pagination);
  let window: PageWindow | null = null;
  const render = () => {
    window = controller.resolveWindow({
      active: options !== null,
      options,
      rowCount: full.getRowCount(),
      page: ui.page,
      pageSize: ui.pageSize,
      autoPageSize: null,
    });
    const rowModel = controller.wrapRowModel(full, window);
    controller.update({ window, options, dispatch, getUiState, scrollContainerRef, onPageChange });
    const viewRowCount = rowModel.getRowCount();
    const args: GridApiArgs<Row> = {
      scrollContainerRef,
      dispatch,
      getUiState,
      rowModel,
      viewRowCount,
      leafRowCount: rows.length,
      groupTree: null,
      rowMetrics: createUniformRowMetrics(viewRowCount, 30),
      paneLayout,
      orderedColumns: columns,
      columns,
      onColumnsChange: undefined,
      uiState: ui,
      headerHeight: 36,
      verticalScaleFactor: 1,
      leftPaneTotalWidth: 0,
      rightPaneTotalWidth: 0,
      centerLeadingWidth: 0,
      windowFirstRow: 0,
      windowLastRow: Math.max(0, viewRowCount - 1),
      physicalBodyHeight: viewRowCount * 30,
      pagination: window === null ? null : { controller, fullRowModel: full, hasNewRow: false },
      rows,
      isServerSide: false,
      serverSideRefresh: vi.fn(),
      serverSideRetryFailed: vi.fn(),
      resolvedRowKeyGetter: (row) => row.id,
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
      startEditCell: vi.fn(() => true),
      canStartEditCell: vi.fn(() => true),
      focusGrid: vi.fn(),
      multiRangeSelection: extra.multiRange === true,
    };
    api.update(args);
    controller.notify();
    return args;
  };
  render();
  return {
    api,
    handle: api.handle,
    controller,
    render,
    dispatch,
    getUi: () => ui,
    // 行を差し替える(読み込み前の 0 行 → 行が届く)。
    setRows: (next: number) => {
      rows = makeRows(next);
      full = makeModel(rows);
    },
    scrollContainerRef,
    onPageChange,
    get window() {
      return window as PageWindow | null;
    },
  };
};

describe('ページ送りのコントローラ', () => {
  it('ページの包みは今のページの行だけ、getPageInfo は通し番号の先頭の行', () => {
    const grid = setup(25);
    expect(grid.handle.getPageInfo()).toEqual({ page: 0, pageCount: 3, pageSize: 10, rowCount: 25, firstRow: 0 });
    grid.handle.setPage(2);
    grid.render();
    expect(grid.handle.getPageInfo()).toEqual({ page: 2, pageCount: 3, pageSize: 10, rowCount: 25, firstRow: 20 });
    expect(grid.window?.count).toBe(5);
    // 範囲の外は端へ寄せる。
    grid.handle.setPage(99);
    expect(grid.getUi().page).toBe(2);
    grid.handle.setPage(-4);
    expect(grid.getUi().page).toBe(0);
  });

  it('onPageChange は最初の描画では呼ばず、ページか 1 ページの行の数が変わったときだけ', () => {
    const grid = setup(25);
    expect(grid.onPageChange).not.toHaveBeenCalled();
    grid.handle.setPage(1);
    grid.render();
    expect(grid.onPageChange).toHaveBeenCalledTimes(1);
    expect(grid.onPageChange).toHaveBeenLastCalledWith({ page: 1, pageCount: 3, pageSize: 10, rowCount: 25, firstRow: 10 });
    grid.render();
    expect(grid.onPageChange).toHaveBeenCalledTimes(1);
    grid.handle.setPageSize(20);
    grid.render();
    expect(grid.onPageChange).toHaveBeenLastCalledWith({ page: 0, pageCount: 2, pageSize: 20, rowCount: 25, firstRow: 0 });
  });

  it('表示件数を替えたら、今のページの先頭の行が入るページへ(アクティブセルの行が入れば同じ行)', () => {
    const grid = setup(100);
    grid.handle.setPage(3);
    grid.render();
    grid.handle.selectCell(35, 1);
    grid.handle.setPageSize(20);
    grid.render();
    expect(grid.handle.getPageInfo()?.firstRow).toBe(20);
    expect(grid.handle.getActiveCell()).toEqual({ row: 35, col: 1 });
  });

  it('利用側がページを替えたらスクロールを先頭へ戻す', () => {
    const grid = setup(100);
    const el = grid.scrollContainerRef.current;
    el.scrollTop = 120;
    grid.handle.setPage(1);
    grid.render();
    expect(el.scrollTop).toBe(0);
  });

  it('行が減って今のページが無くなったら最後のページへ(store にも書き戻す)', () => {
    let ui: GridUiState = createInitialGridUiState();
    const dispatch = (action: Parameters<typeof gridUiReducer>[1]) => {
      ui = gridUiReducer(ui, action);
    };
    const controller = createPaginationController<Row>();
    const options = resolvePaginationOptions({ pageSize: 10 });
    const draw = (rowCount: number) => {
      const window = controller.resolveWindow({ active: true, options, rowCount, page: ui.page, pageSize: ui.pageSize, autoPageSize: null });
      controller.update({ window, options, dispatch, getUiState: () => ui, scrollContainerRef: { current: null } });
      return window;
    };
    draw(50);
    dispatch(gridActions.setPage(4, undefined));
    expect(draw(50)?.page).toBe(4);
    expect(draw(25)?.page).toBe(2);
    expect(ui.page).toBe(2);
    // 行が 0 の間は寄せない(読み込む前の initialState のページを残す)。
    dispatch(gridActions.setPage(4, undefined));
    expect(draw(0)?.page).toBe(0);
    expect(ui.page).toBe(4);
  });

  it('pagination.pageSize を後から変えたら選んだ表示件数を捨てる', () => {
    let ui: GridUiState = createInitialGridUiState();
    const dispatch = (action: Parameters<typeof gridUiReducer>[1]) => {
      ui = gridUiReducer(ui, action);
    };
    const controller = createPaginationController<Row>();
    const draw = (pageSize: number) => {
      const options = resolvePaginationOptions({ pageSize });
      const window = controller.resolveWindow({ active: true, options, rowCount: 100, page: ui.page, pageSize: ui.pageSize, autoPageSize: null });
      controller.update({ window, options, dispatch, getUiState: () => ui, scrollContainerRef: { current: null } });
      return window;
    };
    draw(10);
    dispatch(gridActions.setPage(0, 50));
    expect(draw(10)?.pageSize).toBe(50);
    expect(draw(25)?.pageSize).toBe(25);
    draw(25);
    expect(ui.pageSize).toBeUndefined();
  });

  it('同じ入力で 2 回決めても(StrictMode の 2 回の描画)同じページ', () => {
    let ui: GridUiState = createInitialGridUiState();
    const dispatch = (action: Parameters<typeof gridUiReducer>[1]) => {
      ui = gridUiReducer(ui, action);
    };
    const controller = createPaginationController<Row>();
    const resolve = (pageSize: number) =>
      controller.resolveWindow({
        active: true,
        options: resolvePaginationOptions({ pageSize }),
        rowCount: 100,
        page: ui.page,
        pageSize: ui.pageSize,
        autoPageSize: null,
      });
    const first = resolve(10);
    controller.update({ window: first, options: resolvePaginationOptions({ pageSize: 10 }), dispatch, getUiState: () => ui, scrollContainerRef: { current: null } });
    dispatch(gridActions.setPage(3, 50));
    const once = resolve(25);
    const twice = resolve(25);
    expect(twice).toBe(once);
    expect(twice?.pageSize).toBe(25);
    controller.update({ window: twice, options: resolvePaginationOptions({ pageSize: 25 }), dispatch, getUiState: () => ui, scrollContainerRef: { current: null } });
    expect(ui.pageSize).toBeUndefined();
  });
});

describe('命令的 API の行は通し番号', () => {
  it('selectCell でほかのページの行を指したらページを替え、getActiveCell / getSelection は通し番号', () => {
    const grid = setup(25);
    grid.handle.selectCell(23, 1);
    expect(grid.getUi().page).toBe(2);
    expect(grid.getUi().activeCell).toEqual({ row: 3, col: 1 });
    expect(grid.handle.getActiveCell()).toEqual({ row: 23, col: 1 });
    expect(grid.handle.getSelection()).toEqual({
      type: 'cell',
      range: { start: { row: 23, col: 1 }, end: { row: 23, col: 1 } },
    });
    grid.render();
    expect(grid.handle.getPageInfo()?.page).toBe(2);
    // 範囲外は最後の行へ寄せる。
    grid.handle.selectCell(999, 0);
    expect(grid.handle.getActiveCell()).toEqual({ row: 24, col: 0 });
  });

  it('selectRange はページの中だけ(はみ出した分は端へ寄せる)', () => {
    const grid = setup(25);
    grid.handle.selectRange({ start: { row: 12, col: 0 }, end: { row: 40, col: 1 } });
    expect(grid.getUi().page).toBe(1);
    expect(grid.handle.getSelection()).toEqual({
      type: 'cell',
      range: { start: { row: 12, col: 0 }, end: { row: 19, col: 1 } },
    });
  });

  // 追加(1.19.0 / 複数の範囲。別視点の見直し QA-4): ページを替えた selectRanges は、新しいページの行モデルでアクティブセルを寄せる。
  it('selectRanges でほかのページへ替えたら、ラベル行の寄せ先は新しいページで決め、ラベル行だけの範囲はデータ行の範囲にする', () => {
    // 2 ページ目(10〜19)の 12 行目がラベル行。1 ページ目の 2 行目もラベル行(前のページの行モデルで決めると 2 行目を見ていた)。
    const grid = setup(25, { pageSize: 10 }, undefined, { labels: new Set([2, 12]), multiRange: true });
    const cell = (row: number, col: number) => ({ type: 'cell' as const, range: { start: { row, col }, end: { row, col } } });
    grid.handle.selectRanges([cell(10, 0), cell(12, 1)]);
    expect(grid.getUi().page).toBe(1);
    expect(grid.getUi().activeCell).toEqual({ row: 3, col: 1 });
    expect(grid.getUi().selection).toEqual(cell(3, 1));
    expect(grid.getUi().extraSelections).toEqual([cell(0, 0)]);
  });

  it('getViewRowIndex / getRowKey / getRowNumber は全ページの行で', () => {
    const grid = setup(25);
    expect(grid.handle.getViewRowIndex(24)).toBe(23);
    expect(grid.handle.getRowKey(23)).toBe(24);
    expect(grid.handle.getRowKey(25)).toBeNull();
    expect(grid.handle.getRowNumber(24)).toBe(24);
  });

  it('scrollToRow でほかのページの行を指したら、ページを替えて描いてからスクロール', () => {
    const grid = setup(100);
    const el = grid.scrollContainerRef.current;
    grid.handle.scrollToRow(58, { align: 'start' });
    expect(grid.getUi().page).toBe(5);
    expect(el.scrollTop).toBe(0);
    grid.render();
    // 行 8(ページの中)を上に = 8 * 30。
    expect(el.scrollTop).toBe(240);
  });

  it('ページを替えて描く前にほかのページへ替えたら、待っていたスクロールはやめる(後でそのページへ戻っても動かない)', () => {
    const grid = setup(100);
    const el = grid.scrollContainerRef.current;
    grid.handle.scrollToRow(58, { align: 'start' });
    grid.handle.setPage(2);
    grid.render();
    grid.handle.setPage(5);
    grid.render();
    expect(el.scrollTop).toBe(0);
  });

  it('startEditing でほかのページのセルは、ページを替えて描いてから始める', () => {
    const grid = setup(30);
    const args = grid.render();
    expect(grid.handle.startEditing(25, 1)).toBe(true);
    expect(args.startEditCell).not.toHaveBeenCalled();
    expect(grid.getUi().page).toBe(2);
    const next = grid.render();
    expect(next.startEditCell).toHaveBeenCalledWith({ row: 5, col: 1 });
  });

  it('revealRow はほかのページの行のページを替えてセルを選ぶ', () => {
    const grid = setup(30);
    grid.handle.revealRow(17, { columnKey: 'name' });
    expect(grid.getUi().page).toBe(1);
    grid.render();
    expect(grid.handle.getActiveCell()).toEqual({ row: 16, col: 1 });
  });

  it('getVisibleRowRange は描いたページの先頭の行を足す', () => {
    const grid = setup(30);
    grid.handle.setPage(1);
    grid.render();
    expect(grid.handle.getVisibleRowRange()).toEqual({ startIndex: 10, endIndex: 20 });
  });
});

describe('エクスポート', () => {
  it("'view' は全ページ、'page' は今のページだけ、'selection' は今のページの選択", () => {
    const grid = setup(25);
    grid.handle.setPage(2);
    grid.render();
    const ids = (scope: 'view' | 'page' | 'selection') =>
      grid.handle.getExportData({ scope }).rows.map((cells) => cells[0]?.value);
    expect(ids('view')).toHaveLength(25);
    expect(ids('page')).toEqual([21, 22, 23, 24, 25]);
    grid.handle.selectRange({ start: { row: 21, col: 0 }, end: { row: 22, col: 0 } });
    expect(ids('selection')).toEqual([22, 23]);
  });

  it("isRowExportable の viewRowIndex は通し番号('page')", () => {
    const grid = setup(25);
    grid.handle.setPage(1);
    const args = grid.render();
    const seen: number[] = [];
    grid.api.update({
      ...args,
      isRowExportable: (_row, ctx) => {
        seen.push(ctx.viewRowIndex);
        return true;
      },
    });
    grid.handle.getExportData({ scope: 'page' });
    expect(seen[0]).toBe(10);
    expect(seen.at(-1)).toBe(19);
  });
});

describe('レビューの指摘(1.15.0)', () => {
  it('applyState で page と pageSize を一緒に渡したらそのページ(先頭の行のページへ動かさない)', () => {
    const grid = setup(100);
    grid.handle.setPage(3);
    grid.render();
    grid.handle.applyState({ page: 3, pageSize: 20 });
    grid.render();
    expect(grid.handle.getPageInfo()).toMatchObject({ page: 3, pageSize: 20, firstRow: 60 });
  });

  it('applyState で pageSize だけなら今のページの先頭の行が入るページへ', () => {
    const grid = setup(100);
    grid.handle.setPage(3);
    grid.render();
    grid.handle.applyState({ pageSize: 20 });
    grid.render();
    expect(grid.handle.getPageInfo()).toMatchObject({ page: 1, pageSize: 20, firstRow: 20 });
  });

  it('autoPageSize: 大きさが決まる前の仮のページから決まったページへ移っても、ページは動かさず onPageChange も呼ばない', () => {
    let ui: GridUiState = { ...createInitialGridUiState(), page: 3 };
    const dispatch = (action: Parameters<typeof gridUiReducer>[1]) => {
      ui = gridUiReducer(ui, action);
    };
    const controller = createPaginationController<Row>();
    const options = resolvePaginationOptions({ autoPageSize: true });
    const onPageChange = vi.fn();
    const draw = (autoPageSize: number | null) => {
      const window = controller.resolveWindow({ active: true, options, rowCount: 1000, page: ui.page, pageSize: ui.pageSize, autoPageSize });
      controller.update({ window, options, dispatch, getUiState: () => ui, scrollContainerRef: { current: null }, onPageChange });
      controller.notify();
      return window;
    };
    const provisional = draw(null);
    expect(provisional?.provisional).toBe(true);
    expect(provisional?.page).toBe(3);
    const measured = draw(12);
    expect(measured?.provisional).toBeUndefined();
    expect(measured).toMatchObject({ page: 3, pageSize: 12, firstRow: 36 });
    expect(ui.page).toBe(3);
    expect(onPageChange).not.toHaveBeenCalled();
    // 決まった後に大きさが変わったら、前の先頭の行が入るページへ(今までどおり)。
    expect(draw(18)).toMatchObject({ page: 2, pageSize: 18, firstRow: 36 });
    expect(onPageChange).toHaveBeenCalledTimes(1);
  });

  it('autoPageSize: 高さを変えて元へ戻すと、元のページへ戻る(実アプリの点検 PG2-01 / PG3-01)', () => {
    let ui: GridUiState = createInitialGridUiState();
    const dispatch = (action: Parameters<typeof gridUiReducer>[1]) => {
      ui = gridUiReducer(ui, action);
    };
    const controller = createPaginationController<Row>();
    const options = resolvePaginationOptions({ autoPageSize: true });
    const onPageChange = vi.fn();
    const draw = (autoPageSize: number) => {
      const window = controller.resolveWindow({ active: true, options, rowCount: 2000, page: ui.page, pageSize: ui.pageSize, autoPageSize });
      controller.update({ window, options, dispatch, getUiState: () => ui, scrollContainerRef: { current: null }, onPageChange });
      controller.notify();
      return window;
    };
    draw(13);
    dispatch(gridActions.setPage(5, undefined));
    expect(draw(13)).toMatchObject({ page: 5, firstRow: 65 });
    // 10px ずつ縮めて(13 → 9 行)戻す。どの高さでも、高さが変わり始めたときの先頭の行(65)が見える。
    for (const size of [12, 11, 10, 9, 10, 11, 12]) {
      const window = draw(size);
      draw(size);
      expect(window?.firstRow).toBeLessThanOrEqual(65);
      expect((window?.firstRow ?? 0) + size).toBeGreaterThan(65);
    }
    expect(draw(13)).toMatchObject({ page: 5, firstRow: 65 });
    // 利用側がページを替えたら、そのページの先頭が新しい基準。
    dispatch(gridActions.setPage(8, undefined));
    expect(draw(13)).toMatchObject({ page: 8, firstRow: 104 });
    draw(9);
    draw(9);
    expect(draw(13)).toMatchObject({ page: 8, firstRow: 104 });
  });

  it('autoPageSize: 高さが変わってもアクティブセルの行が見えるページへ', () => {
    let ui: GridUiState = createInitialGridUiState();
    const dispatch = (action: Parameters<typeof gridUiReducer>[1]) => {
      ui = gridUiReducer(ui, action);
    };
    const controller = createPaginationController<Row>();
    const options = resolvePaginationOptions({ autoPageSize: true });
    const draw = (autoPageSize: number) => {
      const window = controller.resolveWindow({ active: true, options, rowCount: 2000, page: ui.page, pageSize: ui.pageSize, autoPageSize });
      controller.update({ window, options, dispatch, getUiState: () => ui, scrollContainerRef: { current: null } });
      controller.notify();
      return window;
    };
    draw(13);
    dispatch(gridActions.setPage(5, undefined));
    draw(13);
    // ページの中の 5 行目(通し番号 70)にアクティブセル。
    dispatch(gridActions.startSelection({ row: 5, col: 1 }));
    dispatch(gridActions.endSelection());
    draw(13);
    const narrow = draw(5);
    draw(5);
    expect(narrow).toMatchObject({ firstRow: 70 });
    expect(ui.activeCell).toEqual({ row: 0, col: 1 });
    const wide = draw(13);
    draw(13);
    expect(wide).toMatchObject({ page: 5, firstRow: 65 });
    expect(ui.activeCell).toEqual({ row: 5, col: 1 });
  });

  it('行が減ってページを寄せても、編集は終えずに残す(editController が行のキーで付いていく)', () => {
    let ui: GridUiState = createInitialGridUiState();
    const dispatch = (action: Parameters<typeof gridUiReducer>[1]) => {
      ui = gridUiReducer(ui, action);
    };
    const controller = createPaginationController<Row>();
    const options = resolvePaginationOptions({ pageSize: 10 });
    const draw = (rowCount: number) => {
      const window = controller.resolveWindow({ active: true, options, rowCount, page: ui.page, pageSize: ui.pageSize, autoPageSize: null });
      controller.update({ window, options, dispatch, getUiState: () => ui, scrollContainerRef: { current: null } });
      return window;
    };
    draw(50);
    dispatch(gridActions.setPage(4, undefined));
    draw(50);
    dispatch(gridActions.startSelection({ row: 2, col: 1 }));
    dispatch(gridActions.endSelection());
    dispatch(gridActions.startEdit({ row: 2, col: 1 }));
    draw(25);
    expect(ui.page).toBe(2);
    expect(ui.editingCell).toEqual({ row: 2, col: 1 });
    // 利用側がページを替えたときは今までどおり終える。
    const ended = gridUiReducer(ui, gridActions.setPage(0, undefined));
    expect(ended.editingCell).toBeNull();
  });

  it('入力行で行にしてページの行の数を超えたら、表示行数の詰めが先に走っても新しい最後のページの入力行へ', () => {
    let ui: GridUiState = createInitialGridUiState();
    const dispatch = (action: Parameters<typeof gridUiReducer>[1]) => {
      ui = gridUiReducer(ui, action);
    };
    const controller = createPaginationController<Row>();
    const options = resolvePaginationOptions({ pageSize: 10 });
    const draw = (rowCount: number) => {
      const window = controller.resolveWindow({ active: true, options, rowCount, page: ui.page, pageSize: ui.pageSize, autoPageSize: null });
      controller.update({ window, options, dispatch, getUiState: () => ui, scrollContainerRef: { current: null }, hasNewRow: true });
      return window;
    };
    draw(20);
    dispatch(gridActions.setPage(1, undefined));
    draw(20);
    // 最後のページ(2 ページ目 = 10 行)の入力行(ページの中の 10 行目)。
    dispatch(gridActions.startSelection({ row: 10, col: 0 }));
    dispatch(gridActions.endSelection());
    draw(20);
    // 行にした: 21 行になり 2 ページ目は最後のページではなくなる。Solid 版では表示行数の詰めが先に走り、アクティブセルを 9 行目へ寄せる。
    dispatch(gridActions.startSelection({ row: 9, col: 0 }));
    dispatch(gridActions.endSelection());
    draw(21);
    expect(ui.page).toBe(2);
    expect(ui.activeCell).toEqual({ row: 1, col: 0 });
  });
});

describe('状態の保存と戻し(エンジン)', () => {
  const columnInputs = {
    columns,
    isServerSide: false,
    enableRowDrag: false,
    hasRowsChange: false,
    detailToggleColumnActive: false,
    renderDetailToggleCell: () => null,
  };
  const serverSide = { isServerSide: false, enableGlobalFilter: true, enableColumnFilter: true, enableSorting: true };

  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('initialState の page / pageSize で始め、絞り込みか並べ替えが変わったら 1 ページ目へ', () => {
    const engine = createGridEngine<Row>({
      features: fullCoreFeatures,
      columnInputs,
      serverSide,
      initialState: { page: 3, pageSize: 20 },
    });
    expect(engine.store.getState().page).toBe(3);
    expect(engine.store.getState().pageSize).toBe(20);
    engine.store.dispatch(gridActions.setSort([{ columnKey: 'id', direction: 'desc' }]));
    expect(engine.store.getState().page).toBe(0);
    expect(engine.store.getState().pageSize).toBe(20);
    engine.store.dispatch(gridActions.setPage(2, 20));
    engine.store.dispatch(gridActions.setGlobalFilter('r1'));
    expect(engine.store.getState().page).toBe(0);
    engine.dispose();
  });

  it('ページを替えると選択はアクティブセル 1 つ・編集とドラッグはやめる', () => {
    let ui = createInitialGridUiState();
    ui = gridUiReducer(ui, gridActions.startSelection({ row: 3, col: 1 }));
    ui = gridUiReducer(ui, gridActions.updateSelection({ row: 6, col: 1 }));
    const next = gridUiReducer(ui, gridActions.setPage(2, undefined, 4));
    expect(next.page).toBe(2);
    expect(next.activeCell).toEqual({ row: 4, col: 1 });
    expect(next.selection).toEqual({ type: 'cell', range: { start: { row: 4, col: 1 }, end: { row: 4, col: 1 } } });
    expect(next.dragState).toBeNull();
    // 同じページと大きさなら同じ状態。
    expect(gridUiReducer(next, gridActions.setPage(2, undefined))).toBe(next);
  });

  it('行が 0 の間(読み込み前)は initialState のページを getState と onPageChange で数え、行が届いても呼ばない(実アプリの点検 PG1-04 ほか)', () => {
    const grid = setup(0, { pageSize: 10 }, 3);
    // 見せるのは 1 ページ目(行が無い)、状態は渡したページ。
    expect(grid.handle.getPageInfo()).toMatchObject({ page: 0, pageCount: 1, rowCount: 0 });
    expect(grid.handle.getState()).toMatchObject({ page: 3, pageSize: 10 });
    expect(grid.window?.keptPage).toBe(3);
    grid.render();
    expect(grid.getUi().page).toBe(3);
    // 行が届いたら渡したページへ(onPageChange は呼ばない)。
    grid.setRows(100);
    grid.render();
    expect(grid.handle.getPageInfo()).toMatchObject({ page: 3, firstRow: 30 });
    expect(grid.window?.keptPage).toBeUndefined();
    expect(grid.onPageChange).not.toHaveBeenCalled();
    // その後にページを替えたら呼ぶ。
    grid.handle.setPage(4);
    grid.render();
    expect(grid.onPageChange).toHaveBeenCalledTimes(1);
    // 表示の途中で行が 0 になっても(rows を空にした)、store のページは残し、戻っても呼ばない。
    grid.setRows(0);
    grid.render();
    expect(grid.handle.getState()).toMatchObject({ page: 4 });
    grid.setRows(100);
    grid.render();
    expect(grid.handle.getPageInfo()).toMatchObject({ page: 4 });
    expect(grid.onPageChange).toHaveBeenCalledTimes(1);
  });

  it('getState はページ送りが効いているときだけ page / pageSize を入れ、applyState で戻す', () => {
    const grid = setup(100);
    grid.handle.setPage(3);
    grid.render();
    expect(grid.handle.getState()).toMatchObject({ page: 3, pageSize: 10 });
    grid.handle.applyState({ page: 6, pageSize: 5 });
    grid.render();
    expect(grid.handle.getPageInfo()).toMatchObject({ page: 6, pageSize: 5, firstRow: 30 });
    const plain = setup(10, false);
    expect(plain.handle.getState()).not.toHaveProperty('page');
    expect(plain.handle.getPageInfo()).toBeNull();
  });
});