// 追加(1.15.0 / ページ送り): ページ送りの純ロジック(設定の解決・今のページ・行モデルの包み・ボタンの並び・自動の大きさ・選択の付け替え)。
import { describe, it, expect } from 'vitest';
import type { RowModel } from '../model/gridTypes.unbound';
import {
  DEFAULT_PAGE_SIZE,
  normalizePageSize,
  normalizeStatePage,
  normalizeStatePageSize,
  resolveAutoPageSize,
  resolveLoadingPlaceholderRows,
  resolvePageWindow,
  resolvePagerItems,
  resolvePagerSizerTexts,
  resolveStatePage,
  resolvePaginationOptions,
  shiftSelectionRows,
  toAbsoluteRow,
  toGridPageInfo,
  wrapRowModelForPage,
} from './pagination';
import { isCopiedRangeCurrent } from '../model/gridStore';

type Row = { id: number };
const makeModel = (count: number): RowModel<Row> => {
  const rows = Array.from({ length: count }, (_, index) => ({ id: index + 1 }));
  return {
    getRowCount: () => rows.length,
    getRow: (index) => rows[index] as Row,
    getSourceIndex: (index) => (rows[index] === undefined ? (undefined as unknown as number) : index),
    getRowKey: (index) => rows[index]?.id,
    getLabelRow: (index) => (index === 3 ? { row: rows[3] as Row } : undefined),
  } as RowModel<Row>;
};

describe('resolvePaginationOptions', () => {
  it('false / undefined はページ送りなし、true は既定(50 / [20, 50, 100])', () => {
    expect(resolvePaginationOptions(undefined)).toBeNull();
    expect(resolvePaginationOptions(false)).toBeNull();
    expect(resolvePaginationOptions(true)).toEqual({ pageSize: DEFAULT_PAGE_SIZE, pageSizeOptions: [20, 50, 100], autoPageSize: false });
  });

  it('選択肢は正の整数を小さい順に重ねず、false と autoPageSize は空', () => {
    expect(resolvePaginationOptions({ pageSize: 25.7, pageSizeOptions: [100, 10, 0, -3, 10, 25.5] })).toEqual({
      pageSize: 25,
      pageSizeOptions: [10, 25, 100],
      autoPageSize: false,
    });
    expect(resolvePaginationOptions({ pageSizeOptions: false })?.pageSizeOptions).toEqual([]);
    expect(resolvePaginationOptions({ autoPageSize: true, pageSizeOptions: [5] })?.pageSizeOptions).toEqual([]);
    expect(resolvePaginationOptions({ pageSize: 0 })?.pageSize).toBe(DEFAULT_PAGE_SIZE);
  });

  it('normalizePageSize は 1 未満・数でないものを fallback に', () => {
    expect(normalizePageSize(Number.NaN, 7)).toBe(7);
    expect(normalizePageSize('10', 7)).toBe(7);
    expect(normalizePageSize(0.5, 7)).toBe(7);
    expect(normalizePageSize(3.9, 7)).toBe(3);
  });
});

describe('resolvePageWindow', () => {
  it('ページを範囲の中へ寄せ、最後のページの行の数は残り', () => {
    expect(resolvePageWindow(120, 2, 50)).toEqual({ page: 2, pageCount: 3, pageSize: 50, rowCount: 120, firstRow: 100, count: 20 });
    expect(resolvePageWindow(120, 9, 50).page).toBe(2);
    expect(resolvePageWindow(120, -1, 50).page).toBe(0);
    expect(resolvePageWindow(120, Number.NaN, 50).page).toBe(0);
  });

  it('行が無くてもページは 1 つ(行の数 0)', () => {
    expect(resolvePageWindow(0, 3, 50)).toEqual({ page: 0, pageCount: 1, pageSize: 50, rowCount: 0, firstRow: 0, count: 0 });
  });

  it('公開の形は count を落とす', () => {
    expect(toGridPageInfo(resolvePageWindow(10, 1, 4))).toEqual({ page: 1, pageCount: 3, pageSize: 4, rowCount: 10, firstRow: 4 });
  });
});

describe('wrapRowModelForPage', () => {
  it('ページの中の番号で読み、範囲の外は undefined。pageStart に先頭の行', () => {
    const base = makeModel(10);
    const page = wrapRowModelForPage(base, resolvePageWindow(10, 1, 4));
    expect(page.getRowCount()).toBe(4);
    expect(page.getRow(0)).toEqual({ id: 5 });
    expect(page.getSourceIndex(3)).toBe(7);
    expect(page.getRow(4)).toBeUndefined();
    expect(page.getRow(-1)).toBeUndefined();
    expect(page.getSourceIndex(4)).toBeUndefined();
    expect(page.getRowKey(1)).toBe(6);
    // ページの外のキーは次のページの行を指さない(1.15.0 のレビュー)。
    expect(page.getRowKey(4)).toBeUndefined();
    expect(page.getRowKey(-1)).toBeUndefined();
    expect(page.pageStart).toBe(4);
    // 後ろにまだページがあるか(最後のページだけ貼り付けで行を足す)。
    expect(page.pageHasMore).toBe(true);
    expect(wrapRowModelForPage(base, resolvePageWindow(10, 2, 4)).pageHasMore).toBe(false);
    expect(toAbsoluteRow(page, 2)).toBe(6);
    expect(toAbsoluteRow(base, 2)).toBe(2);
  });

  it('省略できる読み口はあるものだけ、ページの中の番号で', () => {
    const base = makeModel(10);
    const first = wrapRowModelForPage(base, resolvePageWindow(10, 0, 4));
    expect(first.getLabelRow?.(3)).toEqual({ row: { id: 4 } });
    expect(first.getLabelRow?.(4)).toBeUndefined();
    expect(first.getGroupRow).toBeUndefined();
    const second = wrapRowModelForPage(base, resolvePageWindow(10, 1, 4));
    expect(second.getLabelRow?.(3)).toBeUndefined();
    expect(second.newRow).toBeUndefined();
  });
});

describe('resolvePagerItems', () => {
  it('7 ページ以下は全部、それより多いときはいつも 7 つの枠', () => {
    expect(resolvePagerItems(0, 1)).toEqual([0]);
    expect(resolvePagerItems(3, 7)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(resolvePagerItems(0, 25)).toEqual([0, 1, 2, 3, 4, null, 24]);
    expect(resolvePagerItems(3, 25)).toEqual([0, 1, 2, 3, 4, null, 24]);
    expect(resolvePagerItems(4, 25)).toEqual([0, null, 3, 4, 5, null, 24]);
    expect(resolvePagerItems(21, 25)).toEqual([0, null, 20, 21, 22, 23, 24]);
    expect(resolvePagerItems(24, 25)).toEqual([0, null, 20, 21, 22, 23, 24]);
    expect(resolvePagerItems(99, 25)).toEqual([0, null, 20, 21, 22, 23, 24]);
  });
});

describe('自動の大きさと骨組みの行', () => {
  it('resolveAutoPageSize は収まる行の数(少なくとも 1)、高さが無ければ null', () => {
    expect(resolveAutoPageSize(300, 32)).toBe(9);
    expect(resolveAutoPageSize(10, 32)).toBe(1);
    expect(resolveAutoPageSize(0, 32)).toBeNull();
    expect(resolveAutoPageSize(300, 0)).toBeNull();
  });

  it('resolveLoadingPlaceholderRows は切り上げ、高さが無ければ 10', () => {
    expect(resolveLoadingPlaceholderRows(300, 32)).toBe(10);
    expect(resolveLoadingPlaceholderRows(320, 32)).toBe(10);
    expect(resolveLoadingPlaceholderRows(321, 32)).toBe(11);
    expect(resolveLoadingPlaceholderRows(0, 32)).toBe(10);
  });
});

describe('shiftSelectionRows', () => {
  it('アクティブセルとセルの範囲・行の範囲をずらし、行の数で寄せる', () => {
    const state = {
      activeCell: { row: 2, col: 1 },
      selection: { type: 'cell' as const, range: { start: { row: 2, col: 1 }, end: { row: 5, col: 2 } } },
    };
    expect(shiftSelectionRows(state, 10)).toEqual({
      activeCell: { row: 12, col: 1 },
      selection: { type: 'cell', range: { start: { row: 12, col: 1 }, end: { row: 15, col: 2 } } },
    });
    expect(shiftSelectionRows(state, -3, 3)).toEqual({
      activeCell: { row: 0, col: 1 },
      selection: { type: 'cell', range: { start: { row: 0, col: 1 }, end: { row: 2, col: 2 } } },
    });
    const rowSelection = { activeCell: null, selection: { type: 'row' as const, startRow: 1, endRow: 3 } };
    expect(shiftSelectionRows(rowSelection, 4).selection).toEqual({ type: 'row', startRow: 5, endRow: 7 });
    expect(shiftSelectionRows(state, 0)).toBe(state);
  });
});

describe('保存した状態のページ', () => {
  it('page は 0 以上の整数(ほかは 0)、pageSize は 1 以上の整数(ほかは undefined)', () => {
    expect(normalizeStatePage(2.8)).toBe(2);
    expect(normalizeStatePage(-1)).toBe(0);
    expect(normalizeStatePage('3')).toBe(0);
    expect(normalizeStatePageSize(20.4)).toBe(20);
    expect(normalizeStatePageSize(0)).toBeUndefined();
    expect(normalizeStatePageSize(undefined)).toBeUndefined();
  });
});

describe('実アプリの点検の修正(1.15.0)', () => {
  it('ページ送りの幅の見本は一番長い行の範囲と「最後 / 最後」、番号の桁はページの数の桁(PG2-04 / PG3-02)', () => {
    const texts = { pageRange: '{from}–{to} / {total} 行', pageRangeEmpty: '0 行', pageOfPages: '{page} / {pageCount}' };
    expect(resolvePagerSizerTexts({ pageCount: 25, rowCount: 1234 }, texts)).toEqual({
      range: '1234–1234 / 1234 行',
      status: '25 / 25',
      digits: 2,
    });
    expect(resolvePagerSizerTexts({ pageCount: 1, rowCount: 0 }, texts)).toEqual({ range: '0 行', status: '1 / 1', digits: 1 });
  });

  it('状態で数えるページは、行が 0 の間は store に残しているページ(PG1-04 ほか)', () => {
    expect(resolveStatePage(null)).toBeUndefined();
    expect(resolveStatePage({ ...resolvePageWindow(100, 3, 10) })).toBe(3);
    expect(resolveStatePage({ ...resolvePageWindow(0, 3, 10), keptPage: 3 })).toBe(3);
    expect(resolveStatePage(resolvePageWindow(0, 3, 10))).toBe(0);
  });

  it('切り取りの点線はほかのページへ替えたら今のものとしない(PG1-02 / PG1-03)', () => {
    const view = { sort: [], filters: {}, collapsedGroupKeys: null, viewRowCount: 10, columns: [] };
    const copied = {
      selection: { type: 'cell' as const, range: { start: { row: 1, col: 1 }, end: { row: 2, col: 1 } } },
      view: { ...view, pageStart: 10 },
    };
    expect(isCopiedRangeCurrent(copied, { ...view, pageStart: 10 })).toBe(true);
    expect(isCopiedRangeCurrent(copied, { ...view, pageStart: 20 })).toBe(false);
    // ページ送りの無い表(pageStart 無し)は今までどおり。
    expect(isCopiedRangeCurrent({ ...copied, view }, view)).toBe(true);
  });
});