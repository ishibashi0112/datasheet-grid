// 追加(1.19.0 / 複数の範囲): 範囲を読む口(ハンドル・エクスポート・AI の道具・右クリックの項目・変更の取り消し・入力行)の
//   単体テストです。reducer / つなぎ方 / コントローラは multiRangeSelection.test.ts と gridReducer.multiRange.test.ts。
// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { createGridApi, type GridApiArgs } from './gridApi';
import { createExportCommands } from './exportCommands';
import { multiRangeSelectionCore } from './multiRangeSelection';
import { createStandardContextMenu, resolveStandardContextMenuAvailability } from './standardContextMenu';
import type {
  GridColumn,
  GridContextMenuActionItem,
  GridContextMenuItem,
  GridContextMenuParams,
  GridExportOptions,
  GridSelection,
  GridUiState,
  RowModel,
} from '../model/gridTypes.unbound';
import type { GridUiAction } from '../model/gridActions';
import { createInitialGridUiState } from '../model/gridReducer';
import { createUniformRowMetrics } from '../logic/verticalGeometry';
import { createDetailIndexCache } from '../logic/detailRow';
import type { GridPaneLayout } from '../logic/geometry';
import { createGridAgentTools, type GridAgentTarget } from '../logic/gridAgentTools';
import { buildCellContextMenuParams } from '../logic/contextMenuTarget';
import { buildRevertMenuItems } from '../logic/changeTracking';
import { confineSelectionToDataRows } from '../logic/newRow';
import { DEFAULT_GRID_LOCALE_TEXT } from '../logic/localeText';
import { DEFAULT_STANDARD_CONTEXT_MENU_LOCALE_TEXT } from '../logic/localeTextFeatures';

type Row = { id: number; name: string };
const rows: Row[] = [
  { id: 1, name: 'a' },
  { id: 2, name: 'b' },
  { id: 3, name: 'c' },
];
const columns: GridColumn<Row>[] = [
  { key: 'id', title: 'ID', width: 80 },
  { key: 'name', title: '名前', width: 120 },
];
const rowModel: RowModel<Row> = {
  getRowCount: () => rows.length,
  getRow: (i) => rows[i],
  getSourceIndex: (i) => i,
  getRowKey: (i) => rows[i]?.id ?? i,
};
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

const cellRange = (top: number, left: number, bottom: number, right: number): NonNullable<GridSelection> => ({
  type: 'cell',
  range: { start: { row: top, col: left }, end: { row: bottom, col: right } },
});

const makeArgs = (uiState: Partial<GridUiState> = {}, overrides: Partial<GridApiArgs<Row>> = {}) => {
  const actions: GridUiAction[] = [];
  const el = document.createElement('div');
  const args: GridApiArgs<Row> = {
    scrollContainerRef: { current: el },
    dispatch: (action) => {
      actions.push(action);
    },
    rowModel,
    viewRowCount: rows.length,
    leafRowCount: rows.length,
    groupTree: null,
    rowMetrics: createUniformRowMetrics(rows.length, 30),
    paneLayout,
    orderedColumns: columns,
    columns,
    onColumnsChange: undefined,
    uiState: { ...createInitialGridUiState(), ...uiState },
    headerHeight: 36,
    verticalScaleFactor: 1,
    leftPaneTotalWidth: 0,
    rightPaneTotalWidth: 0,
    centerLeadingWidth: 56,
    windowFirstRow: 0,
    windowLastRow: 2,
    physicalBodyHeight: 90,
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
    canUndoRows: () => true,
    canRedoRows: () => false,
    clearUndoHistory: vi.fn(),
    detailRowEnabled: false,
    detailIsExpandable: undefined,
    detailIndexCacheRef: { current: createDetailIndexCache() },
    moveRowByKey: vi.fn(),
    commitRowSelection: vi.fn(),
    markApiScroll: vi.fn(),
    find: { open: vi.fn(), close: vi.fn(), next: vi.fn(), prev: vi.fn() },
    multiRangeSelection: true,
    ...overrides,
  };
  return { args, actions };
};

const makeApi = () =>
  createGridApi<Row>({ export: { createExportCommands }, multiRangeSelection: multiRangeSelectionCore });

afterEach(() => {
  vi.restoreAllMocks();
});

describe('ハンドル(getSelectionRanges / selectRanges / getSelectedRows)', () => {
  it('getSelectionRanges は足した順(最後が getSelection())。選択が無ければ []', () => {
    const api = makeApi();
    api.update(makeArgs().args);
    expect(api.handle.getSelectionRanges()).toEqual([]);
    api.update(makeArgs({ selection: cellRange(2, 1, 2, 1), extraSelections: [cellRange(0, 0, 1, 0)] }).args);
    expect(api.handle.getSelectionRanges()).toEqual([cellRange(0, 0, 1, 0), cellRange(2, 1, 2, 1)]);
    expect(api.handle.getSelection()).toEqual(cellRange(2, 1, 2, 1));
  });

  it('selectRanges は詰めた範囲を 1 回で選び、アクティブセルは最後の範囲の始まり。[] は選択を外す', () => {
    const api = makeApi();
    const { args, actions } = makeArgs();
    api.update(args);
    api.handle.selectRanges([cellRange(0, 0, 0, 0), cellRange(1, 1, 9, 1)]);
    expect(actions).toEqual([
      {
        type: 'selection/setRanges',
        ranges: [cellRange(0, 0, 0, 0), cellRange(1, 1, 2, 1)],
        active: { row: 1, col: 1 },
      },
    ]);
    actions.length = 0;
    api.handle.selectRanges([]);
    expect(actions).toEqual([{ type: 'selection/setRanges', ranges: [] }]);
  });

  it('multiRangeSelection が効いていない表では最後の範囲だけを選び、開発時に 1 回警告', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const api = makeApi();
    const { args, actions } = makeArgs({}, { multiRangeSelection: false });
    api.update(args);
    api.handle.selectRanges([cellRange(0, 0, 0, 0), cellRange(1, 1, 2, 1)]);
    api.handle.selectRanges([cellRange(0, 0, 0, 0), cellRange(1, 1, 2, 1)]);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(actions.filter((action) => action.type === 'selection/setRanges')).toEqual([]);
    expect(actions.at(-2)).toEqual({ type: 'selection/update', cell: { row: 2, col: 1 } });
  });

  it('getSelectedRows はすべての範囲の行の和(表の順・重なりは 1 回)', () => {
    const api = makeApi();
    api.update(
      makeArgs({
        selection: cellRange(2, 0, 2, 1),
        extraSelections: [{ type: 'row', startRow: 0, endRow: 0 }, cellRange(0, 1, 0, 1)],
      }).args,
    );
    expect(api.handle.getSelectedRows()).toEqual([rows[0], rows[2]]);
  });
});

describe("エクスポート scope 'selection'", () => {
  it('同じ行の範囲は列をつなぎ、rangeIndex で 1 つの範囲だけを出す(無い番号は空)', () => {
    const api = makeApi();
    api.update(makeArgs({ selection: cellRange(0, 1, 1, 1), extraSelections: [cellRange(0, 0, 1, 0)] }).args);
    expect(api.handle.exportCsv({ scope: 'selection' })).toBe('ID,名前\r\n1,a\r\n2,b');
    const joined = api.handle.getExportData({ scope: 'selection', includeRowKeys: true });
    expect(joined.rowKeys).toEqual([1, 2]);
    expect(joined.rows.map((cells) => cells.map((cell) => cell.text))).toEqual([
      ['1', 'a'],
      ['2', 'b'],
    ]);
    const first = api.handle.getExportData({ scope: 'selection', rangeIndex: 0 });
    expect(first.columns.map((column) => column.key)).toEqual(['id']);
    const last = api.handle.getExportData({ scope: 'selection', rangeIndex: 1 });
    expect(last.columns.map((column) => column.key)).toEqual(['name']);
    expect(api.handle.getExportData({ scope: 'selection', rangeIndex: 5 })).toEqual({ columns: [], rows: [] });
  });

  it('同じ列の範囲は上から行をつなぐ。rows の行の範囲はつないだ行で数える', () => {
    const api = makeApi();
    api.update(makeArgs({ selection: cellRange(0, 1, 0, 1), extraSelections: [cellRange(2, 1, 2, 1)] }).args);
    const data = api.handle.getExportData({ scope: 'selection', rows: { start: 1, count: 1 }, includeRowKeys: true });
    expect(data.rowKeys).toEqual([3]);
    expect(data.rows.map((cells) => cells.map((cell) => cell.text))).toEqual([['c']]);
  });

  it('つなげない範囲は最後の範囲だけを出し、開発時に警告する', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const api = makeApi();
    api.update(makeArgs({ selection: cellRange(1, 1, 2, 1), extraSelections: [cellRange(0, 0, 0, 0)] }).args);
    expect(api.handle.exportCsv({ scope: 'selection', includeHeaders: false })).toBe('b\r\nc');
    expect(warn).toHaveBeenCalled();
  });
});

describe('AI の道具(read_selection / get_view)', () => {
  type ReadOutput = {
    ok: boolean;
    columns: string[];
    rows: { key: unknown; cells: unknown[] }[];
    truncated: boolean;
    selection: unknown;
    ranges?: { rangeIndex: number; columns: string[]; rows: { key: unknown; cells: unknown[] }[]; truncated: boolean }[];
  };
  const ranges = [cellRange(0, 0, 1, 0), cellRange(2, 1, 2, 1)];
  const target = (): GridAgentTarget => {
    const api = makeApi();
    api.update(makeArgs({ selection: ranges[1], extraSelections: [ranges[0] as NonNullable<GridSelection>] }).args);
    return {
      getState: () => ({ version: 2, columnWidths: {}, filters: { globalText: '', columnFilters: {} }, sort: [] }),
      applyState: vi.fn(),
      getRowCounts: () => ({ shown: 3, total: 3, loading: false }),
      getRowKey: (index) => rows[index]?.id ?? null,
      getViewRowIndex: (key) => rows.findIndex((row) => row.id === key),
      getColIndex: (key) => columns.findIndex((column) => column.key === key),
      getActiveCell: () => ({ row: 2, col: 1 }),
      getSelection: () => api.handle.getSelection(),
      getSelectionRanges: () => api.handle.getSelectionRanges(),
      revealRow: vi.fn(),
      scrollToRow: vi.fn(),
      getExportData: (options?: GridExportOptions) => api.handle.getExportData(options),
      setCellValues: vi.fn(() => ({ written: 0, skipped: [], marked: [] })),
    };
  };

  it('read_selection は最後の範囲を今の形で返し、ranges に足した順のすべての範囲(rangeIndex つき)', async () => {
    const agent = createGridAgentTools<Row>({ grid: target, columns, readSelection: true });
    const output = (await agent.execute('grid_read_selection', {})) as unknown as ReadOutput;
    expect(output.ok).toBe(true);
    expect(output.columns).toEqual(['name']);
    expect(output.rows).toEqual([{ key: 3, cells: ['c'] }]);
    expect(output.truncated).toBe(false);
    expect(output.ranges).toEqual([
      { rangeIndex: 0, columns: ['id'], rows: [{ key: 1, cells: ['1'] }, { key: 2, cells: ['2'] }], truncated: false },
      { rangeIndex: 1, columns: ['name'], rows: [{ key: 3, cells: ['c'] }], truncated: false },
    ]);
  });

  it('セルの上限は範囲全体で分け合う(最後の範囲が先。使い切った範囲は読まずに truncated)', async () => {
    const agent = createGridAgentTools<Row>({ grid: target, columns, readSelection: { maxCells: 2 } });
    const output = (await agent.execute('grid_read_selection', {})) as unknown as ReadOutput;
    expect(output.rows).toEqual([{ key: 3, cells: ['c'] }]);
    expect(output.ranges?.[0]).toEqual({ rangeIndex: 0, columns: ['id'], rows: [{ key: 1, cells: ['1'] }], truncated: true });
    expect(output.truncated).toBe(true);
    const tight = createGridAgentTools<Row>({ grid: target, columns, readSelection: { maxCells: 1 } });
    const tightOutput = (await tight.execute('grid_read_selection', {})) as unknown as ReadOutput;
    expect(tightOutput.ranges?.[0]).toEqual({ rangeIndex: 0, columns: ['id'], rows: [], truncated: true });
  });

  it('get_view の選択の説明に ranges(範囲が 1 つなら出さない)', async () => {
    const agent = createGridAgentTools<Row>({ grid: target, columns, readSelection: true });
    const output = (await agent.execute('grid_get_view', {})) as unknown as {
      selection: unknown;
      ranges: { rangeIndex: number; columns: unknown }[];
    };
    expect(output.selection).toEqual({ rows: 1, firstRowKey: 3, lastRowKey: 3, columns: ['name'] });
    expect(output.ranges.map((range) => [range.rangeIndex, range.columns])).toEqual([
      [0, ['id']],
      [1, ['name']],
    ]);
    const single = createGridAgentTools<Row>({
      grid: () => ({ ...target(), getSelectionRanges: () => [ranges[1] as NonNullable<GridSelection>] }),
      columns,
    });
    expect('ranges' in ((await single.execute('grid_get_view', {})) as object)).toBe(false);
  });
});

describe('右クリック', () => {
  const texts = { ...DEFAULT_GRID_LOCALE_TEXT, ...DEFAULT_STANDARD_CONTEXT_MENU_LOCALE_TEXT };
  const ALL = resolveStandardContextMenuAvailability({
    readOnly: false,
    isServerSide: false,
    canWriteCells: true,
    hasRowsChange: true,
    hasCreateRow: true,
    grouping: false,
    treeData: false,
    notes: false,
    columnFilter: false,
    sorting: false,
    changeTracking: false,
  });
  const asAction = (items: GridContextMenuItem[]) => items[0] as GridContextMenuActionItem;
  const extras = [cellRange(0, 0, 0, 0)];
  const last = cellRange(2, 1, 2, 1);

  it('params: どれかの範囲の中なら isTargetSelected、selectionRanges は足した順(ページの通し番号)', () => {
    const inExtra = buildCellContextMenuParams({
      cell: { row: 0, col: 0 },
      clientX: 0,
      clientY: 0,
      rowModel: { ...rowModel, pageStart: 10 },
      orderedColumns: columns,
      selection: last,
      activeCell: { row: 2, col: 1 },
      extraSelections: extras,
    });
    expect(inExtra?.isTargetSelected).toBe(true);
    expect(inExtra?.selectionRanges).toEqual([cellRange(10, 0, 10, 0), cellRange(12, 1, 12, 1)]);
    const outside = buildCellContextMenuParams({
      cell: { row: 1, col: 0 },
      clientX: 0,
      clientY: 0,
      rowModel,
      orderedColumns: columns,
      selection: last,
      activeCell: { row: 2, col: 1 },
      extraSelections: extras,
    });
    expect(outside?.isTargetSelected).toBe(false);
  });

  it('範囲の中: コピーと内容を消すはすべての範囲、行の挿入は押せない、行を削除は行の和', () => {
    const menu = createStandardContextMenu<Row>();
    const copy = vi.fn();
    const clear = vi.fn();
    const onRowsChange = vi.fn();
    menu.update({
      availability: ALL,
      busy: false,
      texts,
      isMac: false,
      rowModel,
      orderedColumns: columns,
      rows,
      createRow: () => ({ id: 0, name: '' }),
      onRowsChange,
      getRowKey: (row) => row.id,
      dispatch: vi.fn(),
      copy,
      clear,
    });
    const params = buildCellContextMenuParams({
      cell: { row: 0, col: 0 },
      clientX: 0,
      clientY: 0,
      rowModel,
      orderedColumns: columns,
      selection: last,
      activeCell: { row: 2, col: 1 },
      extraSelections: extras,
    }) as GridContextMenuParams<Row>;
    const state = { selection: last, activeCell: { row: 2, col: 1 }, extraSelections: extras };
    asAction(menu.expand('copy', params, state)).onSelect();
    expect(copy).toHaveBeenCalledWith({ selection: last, activeCell: { row: 2, col: 1 }, extraSelections: extras });
    asAction(menu.expand('clearContents', params, state)).onSelect();
    expect(clear).toHaveBeenCalledWith({ selection: last, activeCell: { row: 2, col: 1 }, extraSelections: extras });
    expect(asAction(menu.expand('insertRowAbove', params, state)).disabled).toBe(true);
    const remove = asAction(menu.expand('deleteRows', params, state));
    expect(remove.label).toBe('2 行を削除');
    remove.onSelect();
    expect(onRowsChange).toHaveBeenCalledWith([rows[1]]);
  });
});

describe('変更の取り消し・入力行', () => {
  it('「選択範囲の変更を取り消す」はすべての範囲の和(重なったセルは 1 回)', () => {
    const revert = vi.fn();
    const unsaved = new Map<number, ReadonlyMap<string, unknown>>([
      [1, new Map([['name', 'x']])],
      [3, new Map([['name', 'y']])],
    ]);
    const items = buildRevertMenuItems<Row>({
      target: { type: 'cell', rowIndex: 2, colIndex: 1, rowKey: 3, row: rows[2] as Row, column: columns[1] as GridColumn<Row>, value: 'c' },
      isTargetSelected: true,
      selection: cellRange(2, 1, 2, 1),
      extraSelections: [cellRange(0, 0, 0, 1), cellRange(0, 1, 0, 1)],
      rowModel,
      orderedColumns: columns,
      getUnsavedCells: (rowKey) => unsaved.get(rowKey as number),
      trackedColumns: new Map(columns.map((column) => [column.key, column])),
      revert,
      texts: { revertCellChanges: 'cell', revertRowChanges: 'row', revertSelectionChanges: 'selection' },
    });
    const selectionItem = items.find((item) => (item as GridContextMenuActionItem).id === 'ssg-revert-selection');
    (selectionItem as GridContextMenuActionItem).onSelect();
    expect(revert).toHaveBeenCalledWith([
      { rowKey: 1, columnKey: 'name' },
      { rowKey: 3, columnKey: 'name' },
    ]);
  });

  it('入力行: 足した範囲は入力行の手前で切り、入力行から始まる範囲は外す(最後の範囲は今のまま)', () => {
    const state: GridUiState = {
      ...createInitialGridUiState(),
      selection: cellRange(0, 0, 0, 0),
      activeCell: { row: 0, col: 0 },
      extraSelections: [cellRange(1, 0, 3, 0), cellRange(3, 1, 3, 1), { type: 'col', startCol: 1, endCol: 1 }],
    };
    expect(confineSelectionToDataRows(state, 3).extraSelections).toEqual([
      cellRange(1, 0, 2, 0),
      { type: 'col', startCol: 1, endCol: 1 },
    ]);
    const noChange = { ...state, extraSelections: [cellRange(1, 0, 1, 0)] };
    expect(confineSelectionToDataRows(noChange, 3)).toBe(noChange);
  });
});