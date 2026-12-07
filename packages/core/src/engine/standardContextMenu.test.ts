// 追加(1.18.0 / 右クリックの標準の項目): 名前を項目へ広げる処理と、押したときの動きのテストです。
import { describe, expect, it, vi } from 'vitest';
import {
  createStandardContextMenu,
  resolveStandardContextMenuAvailability,
  type StandardContextMenuArgs,
} from './standardContextMenu';
import { DEFAULT_GRID_LOCALE_TEXT } from '../logic/localeText';
import { DEFAULT_STANDARD_CONTEXT_MENU_LOCALE_TEXT } from '../logic/localeTextFeatures';
import type {
  GridColumn,
  GridContextMenuActionItem,
  GridContextMenuItem,
  GridContextMenuParams,
  GridSelection,
  RowModel,
} from '../model/gridTypes.unbound';
import { ROW_DRAG_HANDLE_COLUMN_KEY } from '../logic/rowReorder';

type Row = { id: number; name: string; qty: number | null };
const rows: Row[] = [
  { id: 1, name: 'りんご', qty: 3 },
  { id: 2, name: 'みかん', qty: null },
  { id: 3, name: 'ぶどう', qty: 8 },
];
const columns: GridColumn<Row>[] = [
  { key: 'name', title: '名前', width: 100, filterType: 'text' },
  { key: 'qty', title: '数', width: 80, filterType: 'number' },
];
const makeRowModel = (order = [0, 1, 2], pageStart = 0): RowModel<Row> => ({
  getRowCount: () => order.length,
  getRow: (view) => rows[order[view] ?? -1] as Row,
  getSourceIndex: (view) => order[view] ?? -1,
  getRowKey: (view) => rows[order[view] ?? -1]?.id ?? view,
  pageStart,
});

const texts = { ...DEFAULT_GRID_LOCALE_TEXT, ...DEFAULT_STANDARD_CONTEXT_MENU_LOCALE_TEXT };
const ALL = resolveStandardContextMenuAvailability({
  readOnly: false,
  isServerSide: false,
  canWriteCells: true,
  hasRowsChange: true,
  hasCreateRow: true,
  grouping: false,
  treeData: false,
  notes: true,
  columnFilter: true,
  sorting: true,
  changeTracking: true,
});

const setup = (overrides: Partial<StandardContextMenuArgs<Row>> = {}) => {
  const menu = createStandardContextMenu<Row>();
  const args: StandardContextMenuArgs<Row> = {
    availability: ALL,
    busy: false,
    texts,
    isMac: false,
    rowModel: makeRowModel(),
    orderedColumns: columns,
    rows,
    createRow: () => ({ id: 0, name: '', qty: null }),
    onRowsChange: vi.fn(),
    getRowKey: (row) => row.id,
    revealAfterRowsChange: vi.fn(),
    dispatch: vi.fn(),
    copy: vi.fn(),
    cut: vi.fn(),
    pasteText: vi.fn(() => true),
    readClipboardText: () => Promise.resolve('x'),
    onPasteFailed: vi.fn(),
    clear: vi.fn(),
    resolveFilterType: (column) => (column.filterType === 'number' ? 'number' : column.filterType ? 'text' : null),
    applyColumnFilter: vi.fn(),
    sortColumn: vi.fn(),
    ...overrides,
  };
  menu.update(args);
  return { menu, args };
};

const cellParams = (rowIndex: number, colIndex: number, isTargetSelected = false): GridContextMenuParams<Row> =>
  ({
    target: { type: 'cell', rowIndex, colIndex, rowKey: rows[rowIndex]?.id, row: rows[rowIndex], column: columns[colIndex] },
    clientX: 0,
    clientY: 0,
    selection: null,
    activeCell: null,
    isTargetSelected,
    revertItems: [],
  }) as unknown as GridContextMenuParams<Row>;

const asAction = (items: GridContextMenuItem[], index = 0) => items[index] as GridContextMenuActionItem;

describe('standardContextMenu', () => {
  it('キーの表示と文言(Windows / Mac)', () => {
    const { menu } = setup();
    const state = { selection: null, activeCell: null };
    expect(asAction(menu.expand('copy', cellParams(0, 0), state))).toMatchObject({ label: 'コピー', shortcut: 'Ctrl+C' });
    menu.update({ ...setup().args, isMac: true });
    expect(asAction(menu.expand('cut', cellParams(0, 0), state)).shortcut).toBe('⌘X');
  });

  it('範囲の外のセルはそのセルだけをコピー、範囲の中なら範囲', () => {
    const { menu, args } = setup();
    const selection: GridSelection = { type: 'cell', range: { start: { row: 0, col: 0 }, end: { row: 1, col: 1 } } };
    asAction(menu.expand('copy', cellParams(2, 1, false), { selection, activeCell: { row: 0, col: 0 } })).onSelect();
    expect(args.copy).toHaveBeenLastCalledWith({
      selection: { type: 'cell', range: { start: { row: 2, col: 1 }, end: { row: 2, col: 1 } } },
      activeCell: { row: 2, col: 1 },
    });
    asAction(menu.expand('copy', cellParams(1, 1, true), { selection, activeCell: { row: 0, col: 0 } })).onSelect();
    expect(args.copy).toHaveBeenLastCalledWith({ selection, activeCell: { row: 0, col: 0 } });
  });

  it('書き換える項目のメニューを開いている間に読み込みが始まったら閉じる(1.18.0 の点検 MN4-04)', async () => {
    const closeMenu = vi.fn();
    let open: GridContextMenuParams<Row> | null = null;
    const { menu, args } = setup({ getOpenMenuParams: () => open, closeMenu });
    const state = { selection: null, activeCell: null };
    // コピーだけのメニューは閉じない。
    open = cellParams(0, 0);
    menu.expand('copy', open, state);
    menu.update({ ...args, busy: true });
    await Promise.resolve();
    expect(closeMenu).not.toHaveBeenCalled();
    // 書き換える項目のあるメニュー。
    menu.update({ ...args, busy: false });
    open = cellParams(1, 0);
    menu.expand('paste', open, state);
    menu.update({ ...args, busy: true });
    await Promise.resolve();
    expect(closeMenu).toHaveBeenCalledTimes(1);
    // 別のメニューへ開き直していれば閉じない。
    menu.update({ ...args, busy: false });
    const first = cellParams(2, 0);
    menu.expand('cut', first, state);
    open = cellParams(2, 1);
    menu.update({ ...args, busy: true });
    await Promise.resolve();
    expect(closeMenu).toHaveBeenCalledTimes(1);
  });

  it('読み込み中は書き換える項目を押せない(コピーは押せる)', () => {
    const { menu } = setup({ busy: true });
    const state = { selection: null, activeCell: null };
    for (const name of ['cut', 'paste', 'clearContents', 'insertRowAbove', 'deleteRows'] as const) {
      expect(asAction(menu.expand(name, cellParams(0, 0), state)).disabled).toBe(true);
    }
    expect(asAction(menu.expand('copy', cellParams(0, 0), state)).disabled).toBeUndefined();
  });

  it('上に行を挿入: 範囲のデータの行の数だけ作り、rows の中の位置へ足し、足した最初の行へ移る', () => {
    let next = 100;
    const { menu, args } = setup({ createRow: () => ({ id: next++, name: '', qty: null }) });
    const selection: GridSelection = { type: 'cell', range: { start: { row: 1, col: 0 }, end: { row: 2, col: 0 } } };
    const item = asAction(menu.expand('insertRowAbove', cellParams(2, 0, true), { selection, activeCell: { row: 1, col: 0 } }));
    expect(item.label).toBe('上に 2 行を挿入');
    item.onSelect();
    expect((args.onRowsChange as ReturnType<typeof vi.fn>).mock.calls[0]?.[0].map((row: Row) => row.id)).toEqual([1, 100, 101, 2, 3]);
    expect(args.revealAfterRowsChange).toHaveBeenCalledWith(100, 0);
  });

  it('並べ替え中の「下に行を挿入」は表で下の行の rows の中の位置の後', () => {
    // 表の並び: ぶどう, りんご, みかん
    const { menu, args } = setup({ rowModel: makeRowModel([2, 0, 1]) });
    asAction(menu.expand('insertRowBelow', cellParams(0, 0), { selection: null, activeCell: null })).onSelect();
    expect((args.onRowsChange as ReturnType<typeof vi.fn>).mock.calls[0]?.[0].map((row: Row) => row.id)).toEqual([1, 2, 3, 0]);
  });

  it('1,000 行を超える挿入は押せない', () => {
    const many = Array.from({ length: 1001 }, (_, id) => ({ id, name: '', qty: null }));
    const { menu } = setup({
      rows: many,
      rowModel: {
        getRowCount: () => many.length,
        getRow: (view) => many[view] as Row,
        getSourceIndex: (view) => view,
        getRowKey: (view) => view,
      },
    });
    const selection: GridSelection = { type: 'row', startRow: 0, endRow: 1000 };
    const item = asAction(menu.expand('insertRowAbove', cellParams(0, 0, true), { selection, activeCell: { row: 0, col: 0 } }));
    expect(item.label).toBe('上に 1001 行を挿入');
    expect(item.disabled).toBe(true);
  });

  it('行を削除: 範囲の行を消し、同じ表示の位置のセル 1 つを選ぶ(赤)', () => {
    const { menu, args } = setup();
    const item = asAction(menu.expand('deleteRows', cellParams(1, 1), { selection: null, activeCell: null }));
    expect(item).toMatchObject({ label: '行を削除', danger: true });
    item.onSelect();
    expect((args.onRowsChange as ReturnType<typeof vi.fn>).mock.calls[0]?.[0].map((row: Row) => row.id)).toEqual([1, 3]);
    expect(args.dispatch).toHaveBeenCalledWith(expect.objectContaining({ type: 'selection/start' }));
  });

  it('書けるセルが対象に無ければ切り取り・内容を消すを押せない形(読み取り専用の列・集計のセル)。並べ替えは同じ向きなら何もしない', () => {
    const { menu } = setup({ isCellWritable: (cell) => cell.col !== 0, getSort: () => [{ columnKey: 'name', direction: 'asc' }] });
    const state = { selection: null, activeCell: null };
    expect(asAction(menu.expand('cut', cellParams(0, 0), state)).disabled).toBe(true);
    expect(asAction(menu.expand('clearContents', cellParams(0, 0), state)).disabled).toBe(true);
    expect(asAction(menu.expand('cut', cellParams(0, 1), state)).disabled).toBeUndefined();
    // 範囲に書けるセルが 1 つでもあれば押せる。
    const selection = { type: 'cell' as const, range: { start: { row: 0, col: 0 }, end: { row: 1, col: 1 } } };
    expect(
      asAction(menu.expand('clearContents', cellParams(0, 0, true), { selection, activeCell: { row: 0, col: 0 } })).disabled,
    ).toBeUndefined();

    const sorting = setup({ getSort: () => [{ columnKey: 'name', direction: 'asc' }] });
    asAction(sorting.menu.expand('sortAscending', cellParams(0, 0), state)).onSelect();
    expect(sorting.args.sortColumn).not.toHaveBeenCalled();
    asAction(sorting.menu.expand('sortDescending', cellParams(0, 0), state)).onSelect();
    expect(sorting.args.sortColumn).toHaveBeenCalledWith('name', 'desc');
  });

  it('ページ送りの表では params の通し番号をページの中の番号へ戻す', () => {
    const { menu, args } = setup({ rowModel: makeRowModel([0, 1, 2], 50) });
    asAction(menu.expand('copy', cellParams(51, 0), { selection: null, activeCell: null })).onSelect();
    expect(args.copy).toHaveBeenLastCalledWith(expect.objectContaining({ activeCell: { row: 1, col: 0 } }));
  });

  it('貼り付け: 読んだ文字をそのセルへ。読めない(断られた・API が無い)ときは対象を選んでから案内', async () => {
    const { menu, args } = setup();
    asAction(menu.expand('paste', cellParams(0, 1), { selection: null, activeCell: null })).onSelect();
    await Promise.resolve();
    await Promise.resolve();
    expect(args.pasteText).toHaveBeenCalledWith('x', expect.objectContaining({ activeCell: { row: 0, col: 1 } }));

    const failing = setup({ readClipboardText: () => Promise.reject(new Error('denied')) });
    asAction(failing.menu.expand('paste', cellParams(0, 1), { selection: null, activeCell: null })).onSelect();
    await Promise.resolve();
    await Promise.resolve();
    expect(failing.args.onPasteFailed).toHaveBeenCalledWith({ row: 0, col: 1 });
    // 範囲の外で開いたので、続けて押す Ctrl+V がそこへ貼るように対象を選ぶ。
    expect(failing.args.dispatch).toHaveBeenCalledWith({ type: 'selection/start', cell: { row: 0, col: 1 } });

    const none = setup({ readClipboardText: undefined });
    const unavailable = asAction(none.menu.expand('paste', cellParams(1, 0), { selection: null, activeCell: null }));
    expect(unavailable).toMatchObject({ shortcut: 'Ctrl+V' });
    expect(unavailable.disabled).toBeUndefined();
    unavailable.onSelect();
    expect(none.args.onPasteFailed).toHaveBeenCalledWith({ row: 1, col: 0 });
    expect(none.args.dispatch).toHaveBeenCalledWith({ type: 'selection/start', cell: { row: 1, col: 0 } });

    // 範囲の中で開いたときは選択を変えない。
    const inRange = setup({ readClipboardText: undefined });
    const selection = { type: 'cell' as const, range: { start: { row: 0, col: 0 }, end: { row: 1, col: 1 } } };
    asAction(
      inRange.menu.expand('paste', cellParams(1, 1, true), { selection, activeCell: { row: 0, col: 0 } }),
    ).onSelect();
    expect(inRange.args.onPasteFailed).toHaveBeenCalledWith({ row: 0, col: 0 });
    expect(inRange.args.dispatch).not.toHaveBeenCalled();
  });

  it('この値で絞り込む: 列の種類の記述子・空は「空白で絞り込む」・フィルターの無い列は押せない', () => {
    const { menu, args } = setup();
    const state = { selection: null, activeCell: null };
    const text = asAction(menu.expand('filterByValue', cellParams(0, 0), state));
    expect(text.label).toBe('「りんご」で絞り込む');
    text.onSelect();
    expect(args.applyColumnFilter).toHaveBeenCalledWith('name', { kind: 'text', value: 'りんご', mode: 'equals' });
    expect(asAction(menu.expand('filterByValue', cellParams(1, 1), state)).label).toBe('空白で絞り込む');

    const noFilter = setup({ orderedColumns: [{ key: 'name', title: '名前', width: 100 }, columns[1]!] });
    expect(asAction(noFilter.menu.expand('filterByValue', cellParams(0, 0), state)).disabled).toBe(true);
  });

  it('並べ替えは列メニューと同じ口、合成列は押せない。行番号では絞り込み・並べ替え・メモを出さない', () => {
    const { menu, args } = setup();
    const state = { selection: null, activeCell: null };
    asAction(menu.expand('sortDescending', cellParams(0, 1), state)).onSelect();
    expect(args.sortColumn).toHaveBeenCalledWith('qty', 'desc');

    const handle: GridColumn<Row> = { key: ROW_DRAG_HANDLE_COLUMN_KEY, title: '', width: 24 };
    const synthetic = setup({ orderedColumns: [handle, ...columns] });
    expect(asAction(synthetic.menu.expand('sortAscending', cellParams(0, 0), state)).disabled).toBe(true);

    const rowHeader = {
      ...cellParams(0, 0),
      target: { type: 'rowHeader', rowIndex: 0, rowKey: 1, row: rows[0] },
    } as unknown as GridContextMenuParams<Row>;
    expect(menu.expand('sortAscending', rowHeader, state)).toEqual([]);
    expect(menu.expand('filterByValue', rowHeader, state)).toEqual([]);
    expect(menu.expand('note', rowHeader, state)).toEqual([]);
  });

  it('メモ: 無いセルは「メモを追加」、あるセルは「メモを編集」+「メモを削除」、読むだけは「メモを見る」', () => {
    const open = vi.fn(() => true);
    const remove = vi.fn();
    const note = { rowKey: 1, columnKey: 'name', text: 'a' };
    const notes = (writable: boolean, readOnly = false) => ({
      resolveTarget: (cell: { row: number; col: number }) => ({
        cell,
        rowKey: 1,
        columnKey: 'name',
        note: cell.row === 0 ? { ...note, readOnly } : undefined,
      }),
      isWritable: () => writable,
      open,
      remove,
    });
    const state = { selection: null, activeCell: null };
    const writable = setup({ notes: notes(true) });
    expect(asAction(writable.menu.expand('note', cellParams(1, 0), state))).toMatchObject({
      label: 'メモを追加',
      shortcut: 'Shift+F2',
    });
    const edit = writable.menu.expand('note', cellParams(0, 0), state);
    expect(edit.map((item) => (item as GridContextMenuActionItem).label)).toEqual(['メモを編集', 'メモを削除']);
    asAction(edit, 1).onSelect();
    expect(remove).toHaveBeenCalledWith({ row: 0, col: 0 });

    expect(asAction(setup({ notes: notes(true, true) }).menu.expand('note', cellParams(0, 0), state)).label).toBe('メモを見る');
    const viewOnly = setup({ notes: notes(false) });
    expect(asAction(viewOnly.menu.expand('note', cellParams(0, 0), state)).label).toBe('メモを見る');
    expect(asAction(viewOnly.menu.expand('note', cellParams(1, 0), state))).toMatchObject({ label: 'メモを見る', disabled: true });
  });

  it('使える項目の決め方(serverSide は挿入と削除なし・ツリーは挿入と削除なし・グループ化は挿入なし・読み取り専用)', () => {
    const base = {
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
    };
    expect(resolveStandardContextMenuAvailability({ ...base, isServerSide: true })).toMatchObject({
      write: true,
      insertRows: false,
      deleteRows: false,
    });
    expect(resolveStandardContextMenuAvailability({ ...base, treeData: true })).toMatchObject({ insertRows: false, deleteRows: false });
    expect(resolveStandardContextMenuAvailability({ ...base, grouping: true })).toMatchObject({ insertRows: false, deleteRows: true });
    expect(resolveStandardContextMenuAvailability({ ...base, hasCreateRow: false })).toMatchObject({ insertRows: false });
    expect(resolveStandardContextMenuAvailability({ ...base, readOnly: true, changeTracking: true })).toMatchObject({
      write: false,
      insertRows: false,
      deleteRows: false,
      revert: false,
    });
  });
});