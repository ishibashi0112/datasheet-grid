import { describe, expect, it, vi } from 'vitest';
import type { GridColumn, GridGroupRow, GridLabelRow, GridTreeRow, RowModel } from '../model/gridTypes.unbound';
import {
  createCellSpanIndex,
  createColSpanCache,
  expandCellRangeBySpans,
  INERT_CELL_SPAN_INDEX,
  isSameSpanValue,
  type CellSpanRect,
} from './cellSpans';
import { DETAIL_TOGGLE_COLUMN_KEY } from './detailRow';

type Row = { id: number; dept: string | null; team: string; name: string; note?: string };

const rowsOf = (depts: (string | null)[]): Row[] =>
  depts.map((dept, index) => ({ id: index + 1, dept, team: `t${index}`, name: `n${index}` }));

const modelOf = (rows: Row[], extra: Partial<RowModel<Row>> = {}): RowModel<Row> => ({
  getRowCount: () => rows.length,
  getRow: (index) => rows[index],
  getSourceIndex: (index) => index,
  getRowKey: (index) => rows[index]?.id ?? index,
  ...extra,
});

const columns = (overrides: Partial<Record<keyof Row, Partial<GridColumn<Row>>>> = {}): GridColumn<Row>[] => [
  { key: 'dept', title: '部署', width: 100, ...overrides.dept },
  { key: 'team', title: 'チーム', width: 100, ...overrides.team },
  { key: 'name', title: '名前', width: 100, ...overrides.name },
  { key: 'note', title: 'メモ', width: 100, ...overrides.note },
];

const spansIn = (index: ReturnType<typeof createCellSpanIndex>, rect: CellSpanRect): CellSpanRect[] => {
  const found: CellSpanRect[] = [];
  index.forEachSpan(rect, (span) => found.push(span));
  return found;
};

describe('createCellSpanIndex(縦の結合)', () => {
  it('spanRows の列で同じ値が続く行を 1 つの結合にする', () => {
    const rows = rowsOf(['A', 'A', 'A', 'B', 'C', 'C']);
    const index = createCellSpanIndex({ rowModel: modelOf(rows), columns: columns({ dept: { spanRows: true } }) });
    expect(index.active).toBe(true);
    expect(index.getSpan(0, 0)).toEqual({ top: 0, bottom: 2, left: 0, right: 0 });
    expect(index.getSpan(2, 0)).toEqual({ top: 0, bottom: 2, left: 0, right: 0 });
    expect(index.getSpan(3, 0)).toBeNull();
    expect(index.getSpan(5, 0)).toEqual({ top: 4, bottom: 5, left: 0, right: 0 });
    expect(index.getSpan(0, 1)).toBeNull();
    expect(index.isCovered(0, 0)).toBe(false);
    expect(index.isCovered(1, 0)).toBe(true);
    expect(spansIn(index, { top: 0, bottom: 5, left: 0, right: 3 })).toEqual([
      { top: 0, bottom: 2, left: 0, right: 0 },
      { top: 4, bottom: 5, left: 0, right: 0 },
    ]);
  });

  it('空の値(null / 空の文字)は既定では結ばない', () => {
    const rows = rowsOf([null, null, '', '', 'A']);
    const index = createCellSpanIndex({ rowModel: modelOf(rows), columns: columns({ dept: { spanRows: true } }) });
    expect(spansIn(index, { top: 0, bottom: 4, left: 0, right: 0 })).toEqual([]);
  });

  it('関数ならその答えで結ぶ(空でも)', () => {
    const rows = rowsOf([null, null, 'A']);
    const rule = vi.fn(() => true);
    const index = createCellSpanIndex({ rowModel: modelOf(rows), columns: columns({ dept: { spanRows: rule } }) });
    expect(index.getSpan(0, 0)).toEqual({ top: 0, bottom: 2, left: 0, right: 0 });
    expect(rule).toHaveBeenCalledWith(
      expect.objectContaining({ valueA: null, valueB: null, rowA: rows[0], rowB: rows[1] }),
    );
  });

  it('Date は時刻で、配列は中身で比べる', () => {
    expect(isSameSpanValue(new Date(2026, 0, 1), new Date(2026, 0, 1))).toBe(true);
    expect(isSameSpanValue(['a', 'b'], ['a', 'b'])).toBe(true);
    expect(isSameSpanValue(['a', 'b'], ['b', 'a'])).toBe(false);
    expect(isSameSpanValue(1, '1')).toBe(false);
  });

  it('グループ行・ラベル行・入力行・展開行を開いた行の後・ツリーの深さの違いで切る', () => {
    const rows = rowsOf(['A', 'A', 'A', 'A', 'A', 'A', 'A', 'A']);
    const groupRow = { groupKey: 'g' } as unknown as GridGroupRow;
    const labelRow = { row: rows[3] } as unknown as GridLabelRow<Row>;
    const model = modelOf(rows, {
      getRow: (i) => (i === 2 || i === 3 || i === 7 ? (undefined as unknown as Row) : rows[i]),
      getGroupRow: (i) => (i === 2 ? groupRow : undefined),
      getLabelRow: (i) => (i === 3 ? labelRow : undefined),
      newRow: { index: 7 } as RowModel<Row>['newRow'],
    });
    const index = createCellSpanIndex({
      rowModel: model,
      columns: columns({ dept: { spanRows: true } }),
      isDetailOpen: (row) => row === 5,
    });
    expect(spansIn(index, { top: 0, bottom: 7, left: 0, right: 0 })).toEqual([
      { top: 0, bottom: 1, left: 0, right: 0 },
      { top: 4, bottom: 5, left: 0, right: 0 },
    ]);
    const tree = createCellSpanIndex({
      rowModel: modelOf(rows.slice(0, 4), {
        getTreeRow: (i) => ({ level: i === 2 ? 1 : 0 }) as GridTreeRow,
      }),
      columns: columns({ dept: { spanRows: true } }),
    });
    expect(spansIn(tree, { top: 0, bottom: 3, left: 0, right: 0 })).toEqual([{ top: 0, bottom: 1, left: 0, right: 0 }]);
  });

  it('ページの境目で切る(全部の行の行モデル)', () => {
    const rows = rowsOf(['A', 'A', 'A', 'A', 'A']);
    const index = createCellSpanIndex({ rowModel: modelOf(rows), columns: columns({ dept: { spanRows: true } }), pageSize: 2 });
    expect(spansIn(index, { top: 0, bottom: 4, left: 0, right: 0 })).toEqual([
      { top: 0, bottom: 1, left: 0, right: 0 },
      { top: 2, bottom: 3, left: 0, right: 0 },
    ]);
  });

  it('木の列と合成列は結ばない', () => {
    const rows = rowsOf(['A', 'A']);
    const index = createCellSpanIndex({
      rowModel: modelOf(rows),
      columns: [
        { key: DETAIL_TOGGLE_COLUMN_KEY, title: '', width: 28, spanRows: true },
        { key: 'dept', title: '部署', width: 100, spanRows: true },
      ],
      treeColumnKey: 'dept',
    });
    expect(index.getSpan(0, 0)).toBeNull();
    expect(index.getSpan(0, 1)).toBeNull();
  });
});

describe('createCellSpanIndex(横の結合)', () => {
  it('colSpan で右の列を使う(見えている列で数え、固定列の境目と合成列で切る)', () => {
    const rows = rowsOf(['A', 'B']);
    const colSpan = vi.fn(({ rowIndex }: { rowIndex: number }) => (rowIndex === 0 ? 3 : 9));
    const cols: GridColumn<Row>[] = [
      { key: 'dept', title: '部署', width: 100, pinned: 'left' },
      { key: 'team', title: 'チーム', width: 100, colSpan },
      { key: 'name', title: '名前', width: 100 },
      { key: 'note', title: 'メモ', width: 100 },
      { key: 'id', title: 'ID', width: 100, pinned: 'right' },
    ];
    const index = createCellSpanIndex({ rowModel: modelOf(rows), columns: cols });
    expect(index.getSpan(0, 1)).toEqual({ top: 0, bottom: 0, left: 1, right: 3 });
    expect(index.getSpan(0, 3)).toEqual({ top: 0, bottom: 0, left: 1, right: 3 });
    expect(index.isCovered(0, 2)).toBe(true);
    // 2 行目は 9 列ぶんを返すが、右固定の手前で切る。
    expect(index.getSpan(1, 1)).toEqual({ top: 1, bottom: 1, left: 1, right: 3 });
    expect(index.getSpan(1, 4)).toBeNull();
  });

  it('2 行以上の縦の結合のセルの手前で切り、縦の結合の中のセルの colSpan は使わない', () => {
    const rows = rowsOf(['A', 'B', 'B']);
    rows[1].name = 'x';
    rows[2].name = 'x';
    const cols = columns({ team: { colSpan: () => 3 }, name: { spanRows: true } });
    const index = createCellSpanIndex({ rowModel: modelOf(rows), columns: cols });
    expect(index.getSpan(0, 1)).toEqual({ top: 0, bottom: 0, left: 1, right: 3 });
    // 行 1〜2 の名前の列は縦に結んでいるので、チームの横の結合はその手前(1 列だけ = 結ばない)。
    expect(index.getSpan(1, 1)).toBeNull();
    expect(index.getSpan(1, 2)).toEqual({ top: 1, bottom: 2, left: 2, right: 2 });
    const both = createCellSpanIndex({
      rowModel: modelOf(rowsOf(['A', 'A', 'B'])),
      columns: columns({ dept: { spanRows: true, colSpan: () => 2 } }),
    });
    expect(both.getSpan(0, 0)).toEqual({ top: 0, bottom: 1, left: 0, right: 0 });
    expect(both.getSpan(2, 0)).toEqual({ top: 2, bottom: 2, left: 0, right: 1 });
  });

  it('答えは colSpan の関数・列の key・行のオブジェクトで覚える(控えを渡したとき)', () => {
    const rows = rowsOf(['A']);
    const colSpan = vi.fn(() => 2);
    const cache = createColSpanCache();
    const cols = columns({ dept: { colSpan } });
    createCellSpanIndex({ rowModel: modelOf(rows), columns: cols, colSpanCache: cache }).getSpan(0, 0);
    createCellSpanIndex({ rowModel: modelOf(rows), columns: cols, colSpanCache: cache }).getSpan(0, 0);
    expect(colSpan).toHaveBeenCalledTimes(1);
    // 列の並びが変わっても同じ答え(聞き直さない)。
    createCellSpanIndex({ rowModel: modelOf(rows), columns: [...cols].reverse(), colSpanCache: cache }).getSpan(0, 3);
    expect(colSpan).toHaveBeenCalledTimes(1);
    // 関数が替わったら聞き直す(列の定義を作り直したとき、前の関数の答えを使わない)。
    const next = vi.fn(() => 3);
    const index = createCellSpanIndex({ rowModel: modelOf(rows), columns: columns({ dept: { colSpan: next } }), colSpanCache: cache });
    expect(index.getSpan(0, 0)).toEqual({ top: 0, bottom: 0, left: 0, right: 2 });
    expect(next).toHaveBeenCalledTimes(1);
    // 行のオブジェクトが替わったら聞き直す。
    createCellSpanIndex({ rowModel: modelOf(rows.map((row) => ({ ...row }))), columns: cols, colSpanCache: cache }).getSpan(0, 0);
    expect(colSpan).toHaveBeenCalledTimes(2);
  });

  it('結合の無い行は答えを 1 回だけ聞き、行ごとの配列を持たない(100 万行の列の選択)', () => {
    const count = 200_000;
    const rows: Row[] = Array.from({ length: count }, (_, index) => ({ id: index, dept: 'x', team: 't', name: 'n' }));
    const colSpan = vi.fn(({ rowIndex }: { rowIndex: number }) => (rowIndex === count - 1 ? 2 : 1));
    const index = createCellSpanIndex({ rowModel: modelOf(rows), columns: columns({ dept: { colSpan } }) });
    // 2 列目だけの列の選択は、最後の行の横の結合で左へ広がる。
    expect(index.expandRect({ top: 0, bottom: count - 1, left: 1, right: 1 })).toEqual({ top: 0, bottom: count - 1, left: 0, right: 1 });
    expect(colSpan).toHaveBeenCalledTimes(count);
    expect(index.expandRect({ top: 0, bottom: count - 1, left: 1, right: 1 })).toEqual({ top: 0, bottom: count - 1, left: 0, right: 1 });
    expect(colSpan).toHaveBeenCalledTimes(count);
  });

  it('ctx の rowIndex は通し番号(ページの先頭を足す)', () => {
    const colSpan = vi.fn(() => 1);
    createCellSpanIndex({
      rowModel: modelOf(rowsOf(['A'])),
      columns: columns({ dept: { colSpan } }),
      rowIndexOffset: 50,
    }).getSpan(0, 0);
    expect(colSpan).toHaveBeenCalledWith(expect.objectContaining({ rowIndex: 50, rowKey: 1, value: 'A' }));
  });
});

describe('expandRect / expandCellRangeBySpans', () => {
  const rows = rowsOf(['A', 'A', 'A', 'B', 'B', 'C']);
  const index = createCellSpanIndex({
    rowModel: modelOf(rows),
    columns: columns({ dept: { spanRows: true }, name: { colSpan: ({ rowIndex }) => (rowIndex === 4 ? 2 : 1) } }),
  });

  it('かかる結合をすべて含むまで広げる(縦 → 横 → 縦)', () => {
    expect(index.expandRect({ top: 1, bottom: 1, left: 0, right: 0 })).toEqual({ top: 0, bottom: 2, left: 0, right: 0 });
    // 名前の列の行 4 は右へ 2 列。部署の B は行 3〜4。
    expect(index.expandRect({ top: 4, bottom: 4, left: 3, right: 3 })).toEqual({ top: 4, bottom: 4, left: 2, right: 3 });
    expect(index.expandRect({ top: 2, bottom: 3, left: 0, right: 0 })).toEqual({ top: 0, bottom: 4, left: 0, right: 0 });
    const same = { top: 5, bottom: 5, left: 0, right: 3 };
    expect(index.expandRect(same)).toBe(same);
  });

  it('範囲の向きを保って広げる', () => {
    const down = { start: { row: 1, col: 0 }, end: { row: 1, col: 1 } };
    expect(expandCellRangeBySpans(index, down)).toEqual({ start: { row: 0, col: 0 }, end: { row: 2, col: 1 } });
    const up = { start: { row: 3, col: 1 }, end: { row: 1, col: 0 } };
    expect(expandCellRangeBySpans(index, up)).toEqual({ start: { row: 4, col: 1 }, end: { row: 0, col: 0 } });
    const none = { start: { row: 5, col: 0 }, end: { row: 5, col: 0 } };
    expect(expandCellRangeBySpans(index, none)).toBe(none);
    expect(expandCellRangeBySpans(INERT_CELL_SPAN_INDEX, down)).toBe(down);
  });

  it('範囲の中の結合を 1 回ずつ回る(左の端にかかる横の結合も)', () => {
    expect(spansIn(index, { top: 0, bottom: 5, left: 3, right: 3 })).toEqual([{ top: 4, bottom: 4, left: 2, right: 3 }]);
    expect(spansIn(index, { top: 3, bottom: 5, left: 0, right: 3 })).toEqual([
      { top: 3, bottom: 4, left: 0, right: 0 },
      { top: 4, bottom: 4, left: 2, right: 3 },
    ]);
  });
});

describe('大きな表', () => {
  it('100 万行 × 1 列の縦の結合を作れる', () => {
    const count = 1_000_000;
    const rows = Array.from({ length: count }, (_, index) => ({
      id: index,
      dept: `d${Math.floor(index / 5)}`,
      team: '',
      name: '',
    }));
    const start = performance.now();
    const index = createCellSpanIndex({ rowModel: modelOf(rows), columns: columns({ dept: { spanRows: true } }) });
    expect(index.getSpan(999_999, 0)).toEqual({ top: 999_995, bottom: 999_999, left: 0, right: 0 });
    const elapsed = performance.now() - start;
    // 目安(CI は遅いので広めに)。
    expect(elapsed).toBeLessThan(2000);
  });
});
describe('spansIn(書式つきのコピー・エクスポートの表の中の結合)', () => {
  it('選んだ行と列の位置で返し、表の外へはみ出す結合は切る', () => {
    const rows = rowsOf(['A', 'A', 'A', 'B', 'B']);
    const index = createCellSpanIndex({
      rowModel: modelOf(rows),
      columns: columns({ dept: { spanRows: true }, team: { colSpan: ({ rowIndex }) => (rowIndex === 4 ? 2 : 1) } }),
    });
    // 1〜4 行目・全部の列: 0〜2 行目の結合は 1〜2 行目(位置 0〜1)に切れる。
    expect(index.spansIn([1, 2, 3, 4], [0, 1, 2, 3])).toEqual([
      { row: 0, col: 0, rowSpan: 2, colSpan: 1 },
      { row: 2, col: 0, rowSpan: 2, colSpan: 1 },
      { row: 3, col: 1, rowSpan: 1, colSpan: 2 },
    ]);
    // 1 行だけ・1 列だけに切れたものは入れない。
    expect(index.spansIn([2, 3], [0, 1])).toEqual([]);
  });

  it('飛ばした行は詰め、表に無い列(-1)と並びの前後する列があってもよい', () => {
    const rows = rowsOf(['A', 'A', 'A']);
    const index = createCellSpanIndex({
      rowModel: modelOf(rows),
      columns: columns({ dept: { spanRows: true }, team: { colSpan: ({ rowIndex }) => (rowIndex === 0 ? 3 : 1) } }),
    });
    // 1 行目を飛ばす・先頭にグループ元の列(-1)・メモの列(3)を外す。
    expect(index.spansIn([0, 2], [-1, 0, 1, 2])).toEqual([
      { row: 0, col: 1, rowSpan: 2, colSpan: 1 },
      { row: 0, col: 2, rowSpan: 1, colSpan: 2 },
    ]);
    // 間の列(1)を外した横の結合は、表で隣り合う所まで。
    expect(index.spansIn([0], [1, 3, 2])).toEqual([]);
  });
});

describe('createCellSpanIndex(別視点のレビューの修正)', () => {
  it('expandRect は渡した矩形より狭くしない(表の外へはみ出した端はそのまま)', () => {
    const rows = rowsOf(['A', 'A', 'B']);
    const index = createCellSpanIndex({ rowModel: modelOf(rows), columns: columns({ dept: { spanRows: true } }) });
    const beyond = { top: 1, bottom: 9, left: 0, right: 1 };
    expect(index.expandRect(beyond)).toEqual({ top: 0, bottom: 9, left: 0, right: 1 });
    const outside = { top: 2, bottom: 9, left: 0, right: 0 };
    expect(index.expandRect(outside)).toBe(outside);
  });

  it('ツリーデータの集計のセル(子を持つ行の aggFunc の列)は結ばない', () => {
    const rows = rowsOf(['A', 'A', 'A', 'A']);
    const tree: Record<number, GridTreeRow> = {
      0: { level: 0, hasChildren: true, open: false, posInSet: 1, setSize: 4, matched: true, aggregates: { dept: 'A' } },
      1: { level: 0, hasChildren: false, open: false, posInSet: 2, setSize: 4, matched: true },
      2: { level: 0, hasChildren: false, open: false, posInSet: 3, setSize: 4, matched: true },
      3: { level: 0, hasChildren: true, open: false, posInSet: 4, setSize: 4, matched: true, aggregates: { team: 1 } },
    };
    const index = createCellSpanIndex({
      rowModel: modelOf(rows, { getTreeRow: (row) => tree[row] }),
      columns: columns({ dept: { spanRows: true }, name: { colSpan: () => 2 } }),
    });
    expect(index.getSpan(0, 0)).toBeNull();
    expect(index.getSpan(1, 0)).toEqual({ top: 1, bottom: 3, left: 0, right: 0 });
    // 集計のセルのある行の横の結合は集計のセルの手前で切る(name → note は越えられる、team の集計は name の右ではない)。
    expect(index.getSpan(3, 2)).toEqual({ top: 3, bottom: 3, left: 2, right: 3 });
    const agg = createCellSpanIndex({
      rowModel: modelOf(rows, { getTreeRow: (row) => (row === 0 ? { ...tree[0], aggregates: { note: 5 } } : tree[row]) }),
      columns: columns({ name: { colSpan: () => 2 } }),
    });
    expect(agg.getSpan(0, 2)).toBeNull();
    expect(agg.getSpan(1, 2)).toEqual({ top: 1, bottom: 1, left: 2, right: 3 });
  });

  it('expandRect は素直に全部を見直した答えと同じ(縦と横の結合が混ざった表で)', () => {
    let seed = 7;
    const random = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    for (let round = 0; round < 40; round += 1) {
      const rowCount = 12;
      const rows: Row[] = Array.from({ length: rowCount }, (_, index) => ({
        id: index,
        dept: random() < 0.6 ? 'A' : 'B',
        team: random() < 0.5 ? 'x' : 'y',
        name: `n${index}`,
        note: random() < 0.3 ? 'wide' : 'n',
      }));
      const index = createCellSpanIndex({
        rowModel: modelOf(rows),
        columns: columns({
          dept: { spanRows: true },
          team: { colSpan: ({ row }) => (row.note === 'wide' ? 3 : 1) },
          name: { spanRows: ({ rowA, rowB }) => rowA.team === rowB.team },
        }),
      });
      const naive = (rect: CellSpanRect): CellSpanRect => {
        let current = { ...rect };
        for (;;) {
          let next = { ...current };
          for (let row = current.top; row <= current.bottom; row += 1) {
            for (let col = current.left; col <= current.right; col += 1) {
              const span = index.getSpan(row, col);
              if (span) {
                next = {
                  top: Math.min(next.top, span.top),
                  bottom: Math.max(next.bottom, span.bottom),
                  left: Math.min(next.left, span.left),
                  right: Math.max(next.right, span.right),
                };
              }
            }
          }
          if (next.top === current.top && next.bottom === current.bottom && next.left === current.left && next.right === current.right) {
            return current;
          }
          current = next;
        }
      };
      for (let probe = 0; probe < 20; probe += 1) {
        const top = Math.floor(random() * rowCount);
        const bottom = Math.min(rowCount - 1, top + Math.floor(random() * 4));
        const left = Math.floor(random() * 4);
        const right = Math.min(3, left + Math.floor(random() * 2));
        const rect = { top, bottom, left, right };
        expect(index.expandRect(rect)).toEqual(naive(rect));
      }
    }
  });
});