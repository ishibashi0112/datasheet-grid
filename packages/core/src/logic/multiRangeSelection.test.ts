// 1.19.0 / 複数の範囲(multiRangeSelection): 帯・つなぎ方・下部バーの数のテストです。
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  classifyRangeClick,
  createSelectionRangesLookup,
  findRangeBand,
  formatSelectionRangesLabel,
  isInRuns,
  mergeRuns,
  planRangeJoin,
  splitRangesIntoBands,
  summarizeSelectionRanges,
  summarizeSelectionRangesForBar,
  toRangeRect,
  toRangeRects,
} from './multiRangeSelection';
import type { GridColumn } from '../model/gridTypes.unbound';
import { createDataRowNumberer } from './gridBarSummary';
import { toExcelColumnName } from '../utils/excelColumnName';
import { DEFAULT_GRID_LOCALE_TEXT } from './localeText';
import { DEFAULT_MULTI_RANGE_SELECTION_LOCALE_TEXT } from './localeTextFeatures';

const cellRange = (r0: number, c0: number, r1: number, c1: number) =>
  ({ type: 'cell', range: { start: { row: r0, col: c0 }, end: { row: r1, col: c1 } } }) as const;

describe('toRangeRect', () => {
  it('行・列の範囲は表の全体の長方形、逆向きの範囲は並べ直す', () => {
    expect(toRangeRect({ type: 'row', startRow: 5, endRow: 2 }, 10, 4)).toEqual({ r0: 2, r1: 5, c0: 0, c1: 3 });
    expect(toRangeRect({ type: 'col', startCol: 1, endCol: 1 }, 10, 4)).toEqual({ r0: 0, r1: 9, c0: 1, c1: 1 });
    expect(toRangeRect(cellRange(3, 3, 1, 0), 10, 4)).toEqual({ r0: 1, r1: 3, c0: 0, c1: 3 });
  });

  it('表からはみ出した所は詰め、表に入らなければ null', () => {
    expect(toRangeRect(cellRange(8, 2, 12, 9), 10, 4)).toEqual({ r0: 8, r1: 9, c0: 2, c1: 3 });
    expect(toRangeRect(cellRange(10, 0, 11, 0), 10, 4)).toBeNull();
    expect(toRangeRect({ type: 'row', startRow: 0, endRow: 0 }, 0, 4)).toBeNull();
  });
});

describe('splitRangesIntoBands', () => {
  it('重なる範囲は 1 回だけになり、帯は行の順・列は左から', () => {
    const rects = toRangeRects([cellRange(0, 0, 3, 1), cellRange(2, 1, 5, 3)], 10, 5);
    expect(splitRangesIntoBands(rects)).toEqual([
      { r0: 0, r1: 1, cols: [[0, 1]] },
      { r0: 2, r1: 3, cols: [[0, 3]] },
      { r0: 4, r1: 5, cols: [[1, 3]] },
    ]);
  });

  it('同じ列の隣り合う帯は 1 つにし、離れた列は別の区間', () => {
    const rects = toRangeRects([cellRange(0, 0, 1, 0), cellRange(2, 0, 3, 0), cellRange(0, 2, 3, 2)], 10, 5);
    expect(splitRangesIntoBands(rects)).toEqual([{ r0: 0, r1: 3, cols: [[0, 0], [2, 2]] }]);
  });

  it('findRangeBand は行の帯を返し、帯の間の行は undefined', () => {
    const bands = splitRangesIntoBands(toRangeRects([cellRange(1, 0, 2, 0), cellRange(6, 1, 8, 1)], 10, 5));
    expect(findRangeBand(bands, 0)).toBeUndefined();
    expect(findRangeBand(bands, 2)?.cols).toEqual([[0, 0]]);
    expect(findRangeBand(bands, 4)).toBeUndefined();
    expect(findRangeBand(bands, 8)?.cols).toEqual([[1, 1]]);
    expect(isInRuns(findRangeBand(bands, 7)!.cols, 1)).toBe(true);
    expect(isInRuns(findRangeBand(bands, 7)!.cols, 0)).toBe(false);
  });
});

describe('planRangeJoin', () => {
  it('同じ行の範囲は左から列をつなぐ(足した順に関係なく)', () => {
    expect(planRangeJoin([cellRange(1, 4, 3, 5), cellRange(1, 0, 3, 1)], 10, 6)).toEqual({
      rowRuns: [[1, 3]],
      colRuns: [[0, 1], [4, 5]],
    });
  });

  it('同じ列の範囲は上から行をつなぐ', () => {
    expect(planRangeJoin([cellRange(6, 2, 7, 2), cellRange(0, 2, 1, 2)], 10, 6)).toEqual({
      rowRuns: [[0, 1], [6, 7]],
      colRuns: [[2, 2]],
    });
  });

  it('行も列も違う・重なる範囲はつなげない', () => {
    expect(planRangeJoin([cellRange(0, 0, 1, 1), cellRange(3, 3, 4, 4)], 10, 6)).toBeNull();
    expect(planRangeJoin([cellRange(0, 0, 1, 2), cellRange(0, 2, 1, 3)], 10, 6)).toBeNull();
  });

  it('行の範囲は表の全体の幅としてつなぐ', () => {
    expect(planRangeJoin([{ type: 'row', startRow: 4, endRow: 4 }, { type: 'row', startRow: 1, endRow: 2 }], 10, 3)).toEqual({
      rowRuns: [[1, 2], [4, 4]],
      colRuns: [[0, 2]],
    });
  });

  it('範囲が 1 つならその範囲、範囲が無ければ null', () => {
    expect(planRangeJoin([cellRange(2, 2, 3, 3)], 10, 6)).toEqual({ rowRuns: [[2, 3]], colRuns: [[2, 3]] });
    expect(planRangeJoin([], 10, 6)).toBeNull();
  });
});

describe('下部バー', () => {
  it('formatSelectionRangesLabel は 3 つまで並べ、残りは「ほか N」', () => {
    const more = (count: number) => `ほか ${count}`;
    expect(formatSelectionRangesLabel(['A1', 'B2:C3'], more)).toBe('A1, B2:C3');
    expect(formatSelectionRangesLabel(['A1', 'B2', 'C3', 'D4', 'E5'], more)).toBe('A1, B2, C3 ほか 2');
  });

  it('summarizeSelectionRanges は重なったセルを 1 回だけ数え、合成列を数えない', () => {
    const columns = [{ key: '__ssg_detail_toggle__' }, { key: 'a' }, { key: 'b' }, { key: 'c' }] as GridColumn<unknown>[];
    const bands = splitRangesIntoBands(toRangeRects([cellRange(0, 0, 3, 2), cellRange(2, 2, 5, 3)], 10, 4));
    const stats = summarizeSelectionRanges(bands, columns, (start, end) => end - start + 1);
    // 0〜1 行: a, b = 4、2〜3 行: a, b, c = 6、4〜5 行: b, c = 4。
    expect(stats).toEqual({ selectedCellCount: 14, selectedRowCount: 6, selectedColumnCount: 3 });
  });

  it('mergeRuns は重なる・隣り合う区間をつなぐ', () => {
    expect(mergeRuns([[5, 6], [0, 1], [2, 3], [9, 9]])).toEqual([[0, 3], [5, 6], [9, 9]]);
  });
});

describe('summarizeSelectionRangesForBar', () => {
  const columns: GridColumn<unknown>[] = ['a', 'b', 'c', 'd'].map((key) => ({ key, title: key, width: 80 }));
  const texts = { ...DEFAULT_GRID_LOCALE_TEXT, ...DEFAULT_MULTI_RANGE_SELECTION_LOCALE_TEXT };
  it('範囲が 1 つなら null(今のバーのまま)。2 つ以上は足した順の番地と、和の数(重なりは 1 回)', () => {
    const numberer = createDataRowNumberer(undefined);
    expect(summarizeSelectionRangesForBar([cellRange(0, 0, 1, 1)], columns, 10, toExcelColumnName, numberer, texts)).toBeNull();
    const summary = summarizeSelectionRangesForBar(
      [cellRange(0, 0, 1, 1), cellRange(1, 1, 2, 2)],
      columns,
      10,
      toExcelColumnName,
      numberer,
      texts,
    );
    expect(summary?.label).toBe('A1:B2, B2:C3');
    expect(summary?.stats).toMatchObject({ selectedCellCount: 7, selectedRowCount: 3 });
    const many = summarizeSelectionRangesForBar(
      [cellRange(0, 0, 0, 0), cellRange(2, 0, 2, 0), cellRange(4, 0, 4, 0), cellRange(6, 0, 6, 0), cellRange(8, 0, 8, 0)],
      columns,
      10,
      toExcelColumnName,
      numberer,
      texts,
    );
    expect(many?.label).toBe('A1, A3, A5 ほか 2');
  });
  // 別視点の見直し QA-1: ページ送りの表では、列の範囲はそのページの行だけを数える(集計・コピーと同じ。前のページの行を数えない)。
  it('rowStart(ページの先頭の通し番号)より前の行を列の範囲に数えない', () => {
    const numberer = createDataRowNumberer(undefined);
    const summary = summarizeSelectionRangesForBar(
      [
        { type: 'col', startCol: 0, endCol: 0 },
        { type: 'col', startCol: 2, endCol: 2 },
      ],
      columns,
      150,
      toExcelColumnName,
      numberer,
      texts,
      100,
    );
    expect(summary?.stats).toMatchObject({ selectedCellCount: 100, selectedRowCount: 50, selectedColumnCount: 2 });
  });
});

describe('classifyRangeClick(範囲を足すクリックか)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });
  it('Windows / Linux は Ctrl で足し、⌘(meta)では足さない', () => {
    vi.stubGlobal('navigator', { platform: 'Win32' });
    expect(classifyRangeClick({ ctrlKey: true })).toBe('add');
    expect(classifyRangeClick({ metaKey: true })).toBeUndefined();
    expect(classifyRangeClick({})).toBeUndefined();
  });
  it("Mac は ⌘ で足し、Ctrl + クリックは右クリック('menu')", () => {
    vi.stubGlobal('navigator', { platform: 'MacIntel' });
    expect(classifyRangeClick({ metaKey: true })).toBe('add');
    expect(classifyRangeClick({ ctrlKey: true })).toBe('menu');
    expect(classifyRangeClick({ ctrlKey: true, metaKey: true })).toBe('add');
    expect(classifyRangeClick({})).toBeUndefined();
  });
});

describe('createSelectionRangesLookup(セルの印の引き方)', () => {
  it('行ごとの列の区間・行の範囲・列の範囲', () => {
    const lookup = createSelectionRangesLookup(
      [cellRange(0, 0, 1, 1), { type: 'row', startRow: 3, endRow: 3 }, { type: 'col', startCol: 4, endCol: 4 }, cellRange(1, 1, 2, 2)],
      6,
      6,
    );
    expect(lookup.colsAt(0)).toEqual([[0, 1], [4, 4]]);
    expect(lookup.colsAt(1)).toEqual([[0, 2], [4, 4]]);
    expect(lookup.colsAt(3)).toEqual([[0, 5]]);
    expect(lookup.colsAt(5)).toEqual([[4, 4]]);
    // 帯が同じなら同じ配列(描いた行を描き直さない)。
    expect(lookup.colsAt(5)).toBe(lookup.colsAt(4));
    expect(lookup.rowSelectedAt(3)).toBe(true);
    expect(lookup.rowSelectedAt(2)).toBe(false);
    expect(lookup.columnRuns).toEqual([[4, 4]]);
  });
});