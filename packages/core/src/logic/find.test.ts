// 追加(F-2 / セル内検索): 純粋ロジックのテストです。
import { describe, expect, it } from 'vitest';
import {
  buildFindIndex,
  findRangesInCell,
  findRangesInText,
  resolveCurrentAfterRescan,
  resolveFindCellText,
  splitTextByFindRanges,
  stepFindIndex,
  type FindMatch,
} from './find';
import type { GridColumn } from '../model/gridTypes.unbound';

type Row = { name: string; qty: number | null };

describe('findRangesInText', () => {
  it('小文字にすると長さが変わる文字(İ)があっても、元の文字の位置を返す(1.12.0 のレビュー)', () => {
    // 'İ'.toLowerCase() は 2 文字。前は後ろの当たりの位置が 1 つずつずれていた。
    expect(findRangesInText('İstanbul Ankara', 'ankara', false)).toEqual([{ start: 9, length: 6 }]);
    expect(findRangesInText('İİ abc', 'ABC', false)).toEqual([{ start: 3, length: 3 }]);
    // İ そのものを探すと İ の 1 文字。
    expect(findRangesInText('xİy', 'İ', false)).toEqual([{ start: 1, length: 1 }]);
  });

  it('大文字小文字を無視した部分一致で、重ならない全出現位置を返す', () => {
    expect(findRangesInText('電子部品 部品', '部品', false)).toEqual([
      { start: 2, length: 2 },
      { start: 5, length: 2 },
    ]);
    expect(findRangesInText('Alpha ALPHA', 'alpha', false)).toEqual([
      { start: 0, length: 5 },
      { start: 6, length: 5 },
    ]);
    expect(findRangesInText('Alpha ALPHA', 'alpha', true)).toEqual([]);
    expect(findRangesInText('aaaa', 'aa', false)).toEqual([
      { start: 0, length: 2 },
      { start: 2, length: 2 },
    ]);
    expect(findRangesInText('abc', '', false)).toEqual([]);
  });
});

describe('findRangesInCell', () => {
  it('複数選択のチップのセルは名前ごとに探し、区切りと名前の境目には当たらない(1.11.0 の点検 ED3-02)', () => {
    type TagRow = { tags: string[] };
    const column = {
      key: 'tags',
      width: 100,
      editor: {
        type: 'select',
        multiple: true,
        options: [
          { value: 'ui', label: 'UI' },
          { value: 'design', label: '設計、レビュー待ち' },
        ],
      },
    } as GridColumn<TagRow>;
    const row: TagRow = { tags: ['ui', 'design'] };
    const text = resolveFindCellText(column, row);
    expect(text).toBe('UI、設計、レビュー待ち');
    // 名前の中の「、」だけ(値どうしの区切りには当たらない)。
    expect(findRangesInCell(column, row, text, '、', false)).toEqual([{ start: 5, length: 1 }]);
    expect(findRangesInCell(column, row, text, 'UI、', false)).toEqual([]);
    expect(findRangesInCell(column, row, text, '設計', false)).toEqual([{ start: 3, length: 2 }]);
    // 文字の列はそのまま。
    const plain = { key: 'tags', width: 100 } as GridColumn<TagRow>;
    expect(findRangesInCell(plain, { tags: 'UI、設計' as unknown as string[] }, 'UI、設計', 'UI、', false)).toEqual([
      { start: 0, length: 3 },
    ]);
  });
});

describe('resolveFindCellText', () => {
  it('valueFormatter 適用後の文字列(未指定は String、null は空)', () => {
    const plain: GridColumn<Row> = { key: 'qty', title: 'Qty', width: 80 };
    const formatted: GridColumn<Row> = { key: 'qty', title: 'Qty', width: 80, valueFormatter: ({ value }) => `${value}個` };
    expect(resolveFindCellText(plain, { name: 'a', qty: 12 })).toBe('12');
    expect(resolveFindCellText(plain, { name: 'a', qty: null })).toBe('');
    expect(resolveFindCellText(formatted, { name: 'a', qty: 12 })).toBe('12個');
  });

  // 追加(1.0.2 / 2026-11-09 実アプリの総点検 G-16): 状態チップの label で文字を変えたセルは label を探す。
  it('チップの label があれば label(マップ / 関数。label の無いチップと renderCell の列は表示文字列)', () => {
    const position = { rowIndex: 3, sourceRowIndex: 5, rowKey: 'k', colIndex: 0 };
    const mapped: GridColumn<Row> = {
      key: 'name',
      title: 'Name',
      width: 80,
      conditionalFormat: { chips: { FATAL: { tone: 'critical', label: 'FATAL!' }, WARN: 'warning' } },
    };
    expect(resolveFindCellText(mapped, { name: 'FATAL', qty: 1 }, position)).toBe('FATAL!');
    expect(resolveFindCellText(mapped, { name: 'WARN', qty: 1 }, position)).toBe('WARN');
    expect(resolveFindCellText(mapped, { name: 'INFO', qty: 1 }, position)).toBe('INFO');
    // 位置を渡さないとき(チップを見ない呼び出し)は今までどおり
    expect(resolveFindCellText(mapped, { name: 'FATAL', qty: 1 })).toBe('FATAL');
    const seen: unknown[] = [];
    const byFunction: GridColumn<Row> = {
      key: 'qty',
      title: 'Qty',
      width: 80,
      conditionalFormat: {
        chips: (ctx) => {
          seen.push([ctx.rowIndex, ctx.sourceRowIndex, ctx.rowKey, ctx.isActive]);
          return Number(ctx.value) > 10 ? { tone: 'good', label: '多い' } : null;
        },
      },
    };
    expect(resolveFindCellText(byFunction, { name: 'a', qty: 12 }, position)).toBe('多い');
    expect(resolveFindCellText(byFunction, { name: 'a', qty: 3 }, position)).toBe('3');
    expect(seen[0]).toEqual([3, 5, 'k', false]);
    const rendered: GridColumn<Row> = { ...mapped, renderCell: () => null };
    expect(resolveFindCellText(rendered, { name: 'FATAL', qty: 1 }, position)).toBe('FATAL');
  });
});

describe('buildFindIndex / splitTextByFindRanges', () => {
  it('rowIndex → colIndex → 範囲(通し番号付き)を引け、文字列を分割できる', () => {
    const matches: FindMatch[] = [
      { rowIndex: 0, colIndex: 1, columnKey: 'name', start: 2, length: 2 },
      { rowIndex: 0, colIndex: 1, columnKey: 'name', start: 5, length: 2 },
      { rowIndex: 3, colIndex: 0, columnKey: 'id', start: 0, length: 1 },
    ];
    const index = buildFindIndex(matches);
    const ranges = index.get(0)?.get(1);
    expect(ranges).toEqual([
      { start: 2, length: 2, matchIndex: 0 },
      { start: 5, length: 2, matchIndex: 1 },
    ]);
    expect(index.get(3)?.get(0)?.[0].matchIndex).toBe(2);
    expect(index.get(1)).toBeUndefined();
    expect(splitTextByFindRanges('電子部品 部品', ranges!)).toEqual([
      { text: '電子', range: null },
      { text: '部品', range: ranges![0] },
      { text: ' ', range: null },
      { text: '部品', range: ranges![1] },
    ]);
  });
});

describe('resolveCurrentAfterRescan / stepFindIndex', () => {
  it('再走査後は同じヒットを保ち、無ければ先頭。順送りは循環する', () => {
    const matches: FindMatch[] = [
      { rowIndex: 0, colIndex: 0, columnKey: 'a', start: 0, length: 1 },
      { rowIndex: 2, colIndex: 1, columnKey: 'b', start: 3, length: 1 },
    ];
    expect(resolveCurrentAfterRescan(matches, matches[1])).toBe(1);
    expect(resolveCurrentAfterRescan(matches, { rowIndex: 9, colIndex: 9, columnKey: 'x', start: 0, length: 1 })).toBe(0);
    expect(resolveCurrentAfterRescan([], matches[0])).toBeNull();
    expect(stepFindIndex(null, 3, 1)).toBe(0);
    expect(stepFindIndex(null, 3, -1)).toBe(2);
    expect(stepFindIndex(2, 3, 1)).toBe(0);
    expect(stepFindIndex(0, 3, -1)).toBe(2);
    expect(stepFindIndex(0, 0, 1)).toBeNull();
  });
});
