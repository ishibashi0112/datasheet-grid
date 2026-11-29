import { describe, expect, it, vi } from 'vitest';
import type { GridColumn, GridColumnGroup } from '../model/gridTypes.unbound';
import {
  buildColumnGroupExportRows,
  buildColumnGroupTree,
  clampColumnGroupDropSlot,
  columnHeaderSpanRows,
  computeColumnBlockReorderedKeys,
  createColumnChooserDropClamp,
  createColumnGroupResize,
  resolveCollapsedColumnKeys,
  resolveColumnDragItem,
  resolveColumnGroupCells,
  resolveColumnGroupDragItem,
  resolveColumnGroupMemberWidths,
  warnUnknownColumnGroupKeys,
  type ColumnGroupTree,
} from './columnGroups';


type Row = Record<string, unknown>;
const col = (key: string, extra: Partial<GridColumn<Row>> = {}): GridColumn<Row> => ({ key, title: key, width: 100, ...extra });

// 倉庫A(上期 [4 月, 5 月], 下期 [10 月]) / 倉庫B [b1, b2] / 単独の列 name。
const definitions: GridColumnGroup[] = [
  {
    key: 'whA',
    title: '倉庫A',
    collapsible: true,
    children: [
      { key: 'h1', title: '上期', children: ['apr', 'may'] },
      { key: 'h2', title: '下期', collapsible: { keep: ['oct'] }, children: ['oct', 'nov'] },
      'aTotal',
    ],
  },
  { key: 'whB', title: '倉庫B', children: ['b1', 'b2'] },
];

const treeOf = (defs: GridColumnGroup[] = definitions): ColumnGroupTree => {
  const tree = buildColumnGroupTree(defs);
  if (tree === null) throw new Error('tree');
  return tree;
};

const entriesOf = (keys: string[], width = 100) =>
  keys.map((key, index) => ({ column: { key }, logicalIndex: index, paneLocalStart: index * width, paneLocalSize: width }));

describe('buildColumnGroupTree', () => {
  it('段の数は定義の深さ、列ごとの祖先は上の段から', () => {
    const tree = treeOf();
    expect(tree.depth).toBe(2);
    expect(tree.pathByColumn.get('apr')?.map((g) => g.key)).toEqual(['whA', 'h1']);
    expect(tree.pathByColumn.get('aTotal')?.map((g) => g.key)).toEqual(['whA']);
    expect(tree.pathByColumn.get('name')).toBeUndefined();
    expect(tree.groups.get('whA')?.leafKeys).toEqual(['apr', 'may', 'oct', 'nov', 'aTotal']);
    expect(tree.hasCollapsible).toBe(true);
  });

  it('空の定義・列の無いグループは段にしない', () => {
    expect(buildColumnGroupTree(undefined)).toBeNull();
    expect(buildColumnGroupTree([])).toBeNull();
    expect(buildColumnGroupTree([{ key: 'g', title: 'G', children: [] }])).toBeNull();
    const tree = treeOf([{ key: 'g', title: 'G', children: ['a', { key: 'empty', title: 'E', children: [] }] }]);
    expect(tree.depth).toBe(1);
    expect(tree.groups.has('empty')).toBe(false);
  });

  it('同じ列・同じ key を 2 度書いたら先の方だけ(開発時に警告)', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const tree = treeOf([
      { key: 'g1', title: 'G1', children: ['a', 'b'] },
      { key: 'g2', title: 'G2', children: ['b', 'c'] },
      { key: 'g1', title: 'again', children: ['d'] },
    ]);
    expect(tree.pathByColumn.get('b')?.[0]?.key).toBe('g1');
    expect(tree.groups.get('g2')?.leafKeys).toEqual(['c']);
    expect(tree.pathByColumn.has('d')).toBe(false);
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });

  it('列定義に無い列を知らせる', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    warnUnknownColumnGroupKeys(treeOf(), [col('apr'), col('may')]);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain('`oct`');
    warn.mockRestore();
  });
});

describe('resolveCollapsedColumnKeys', () => {
  const columns = ['name', 'apr', 'may', 'oct', 'nov', 'aTotal', 'b1', 'b2'].map((key) => col(key));

  it('閉じていなければ null', () => {
    expect(resolveCollapsedColumnKeys(treeOf(), new Set(), columns)).toBeNull();
    expect(resolveCollapsedColumnKeys(null, new Set(['whA']), columns)).toBeNull();
  });

  it('keep の無いグループは今の並びで先頭の 1 列を残す', () => {
    const hidden = resolveCollapsedColumnKeys(treeOf(), new Set(['whA']), columns);
    expect([...(hidden ?? [])].sort()).toEqual(['aTotal', 'may', 'nov', 'oct']);
    // 並びを変えると先頭も変わる。
    const reordered = ['name', 'aTotal', 'apr', 'may', 'oct', 'nov', 'b1', 'b2'].map((key) => col(key));
    expect([...(resolveCollapsedColumnKeys(treeOf(), new Set(['whA']), reordered) ?? [])].sort()).toEqual([
      'apr',
      'may',
      'nov',
      'oct',
    ]);
  });

  it('keep の列を残し、どれも表示していなければ先頭の 1 列', () => {
    expect([...(resolveCollapsedColumnKeys(treeOf(), new Set(['h2']), columns) ?? [])]).toEqual(['nov']);
    const hiddenOct = columns.map((column) => (column.key === 'oct' ? { ...column, visible: false } : column));
    expect(resolveCollapsedColumnKeys(treeOf(), new Set(['h2']), hiddenOct)).toEqual(new Set(['oct']));
  });

  it('外側が閉じている間は内側の開閉は効かない(外側の残す列だけ)', () => {
    const hidden = resolveCollapsedColumnKeys(treeOf(), new Set(['whA', 'h2']), columns);
    expect([...(hidden ?? [])].sort()).toEqual(['aTotal', 'may', 'nov', 'oct']);
  });

  it('開閉できないグループのキーは無視する', () => {
    expect(resolveCollapsedColumnKeys(treeOf(), new Set(['whB', 'h1']), columns)).toBeNull();
  });
});

describe('resolveColumnGroupCells', () => {
  it('段ごとに続いている同じグループを 1 つのセルに', () => {
    const tree = treeOf();
    const cells = resolveColumnGroupCells(tree, entriesOf(['name', 'apr', 'may', 'oct', 'aTotal', 'b1', 'b2']));
    expect(cells.map((cell) => [cell.level, cell.group.key, cell.startIndex, cell.endIndex, cell.start, cell.size])).toEqual([
      [0, 'whA', 1, 4, 100, 400],
      [0, 'whB', 5, 6, 500, 200],
      [1, 'h1', 1, 2, 100, 200],
      [1, 'h2', 3, 3, 300, 100],
    ]);
    expect(cells[0]?.columnKeys).toEqual(['apr', 'may', 'oct', 'aTotal']);
    expect([cells[0]?.firstColIndex, cells[0]?.lastColIndex]).toEqual([1, 4]);
  });

  it('グループの途中に別の列が挟まると分かれる', () => {
    const cells = resolveColumnGroupCells(treeOf(), entriesOf(['apr', 'name', 'may']));
    expect(cells.filter((cell) => cell.level === 0).map((cell) => cell.columnKeys)).toEqual([['apr'], ['may']]);
    expect(new Set(cells.map((cell) => cell.id)).size).toBe(cells.length);
  });

  it('列見出しを伸ばす段の数', () => {
    const tree = treeOf();
    expect(columnHeaderSpanRows(tree, 'name')).toBe(2);
    expect(columnHeaderSpanRows(tree, 'aTotal')).toBe(1);
    expect(columnHeaderSpanRows(tree, 'apr')).toBe(0);
    expect(columnHeaderSpanRows(null, 'apr')).toBe(0);
  });
});

describe('列とグループを引いて動かす', () => {
  const keys = ['name', 'apr', 'may', 'oct', 'nov', 'aTotal', 'b1', 'b2'];

  it('列はグループの中でだけ置ける(外の slot は近い所へ寄せる)', () => {
    const tree = treeOf();
    const item = resolveColumnDragItem(tree, 'apr');
    // 上期の中(apr の前 / may の後)は置ける。
    expect(clampColumnGroupDropSlot(tree, item, keys, 3, 0, keys.length)).toBe(3);
    // 下期の中(oct と nov の間)へは置けない → 近い所(上期の最後 = 3)へ。
    expect(clampColumnGroupDropSlot(tree, item, keys, 4, 0, keys.length)).toBe(3);
    // 倉庫B の中へも置けない。
    expect(clampColumnGroupDropSlot(tree, item, keys, 7, 0, keys.length)).toBe(3);
    // グループの外(name の前)へも置けない。
    expect(clampColumnGroupDropSlot(tree, item, keys, 0, 0, keys.length)).toBe(1);
  });

  it('グループに入らない列は、ほかのグループの途中へは置けない', () => {
    const tree = treeOf();
    const item = resolveColumnDragItem(tree, 'name');
    expect(clampColumnGroupDropSlot(tree, item, keys, 3, 0, keys.length)).toBe(1);
    expect(clampColumnGroupDropSlot(tree, item, keys, 6, 0, keys.length)).toBe(6);
    expect(clampColumnGroupDropSlot(tree, item, keys, 8, 0, keys.length)).toBe(8);
  });

  it('同じグループの列がこのペインに無ければ(固定の境目をまたぐ)どこでも', () => {
    const tree = treeOf();
    const item = resolveColumnDragItem(tree, 'apr');
    const leftKeys = ['b1', 'b2', 'name'];
    expect(clampColumnGroupDropSlot(tree, item, leftKeys, 1, 0, leftKeys.length)).toBe(0);
    expect(clampColumnGroupDropSlot(tree, item, leftKeys, 3, 0, leftKeys.length)).toBe(3);
  });

  it('グループは兄弟のグループの途中へは置けず、親の中でだけ動く', () => {
    const tree = treeOf();
    const columns = keys.map((key) => col(key));
    const item = resolveColumnGroupDragItem(tree, 'h2', columns, 'center');
    expect(item?.keys).toEqual(new Set(['oct', 'nov']));
    if (!item) return;
    // 上期の途中(apr と may の間)は不可 → 上期の前(1)。
    expect(clampColumnGroupDropSlot(tree, item, keys, 2, 0, keys.length)).toBe(1);
    // 倉庫A の外(倉庫B の後)は不可 → 倉庫A の最後(aTotal の後 = 6)。
    expect(clampColumnGroupDropSlot(tree, item, keys, 8, 0, keys.length)).toBe(6);
  });

  it('固定の境目で分かれたグループの片方を、もう片方のあるペインへ動かすと、もう片方の隣へ寄せる', () => {
    const tree = treeOf();
    // 上期(apr / may)のうち apr を左に固定していて、中央の may を左のペインへ引く(左: b1 b2 apr name)。
    const columns = [col('b1', { pinned: 'left' }), col('b2', { pinned: 'left' }), col('apr', { pinned: 'left' }), col('name', { pinned: 'left' }), col('may')];
    const item = resolveColumnGroupDragItem(tree, 'h1', columns, 'center');
    expect(item?.keys).toEqual(new Set(['may']));
    if (!item) return;
    const leftKeys = ['b1', 'b2', 'apr', 'name'];
    // 先頭(倉庫B の前)へは置けず、apr の隣(前 = 2 / 後 = 3)へ寄せる。
    expect(clampColumnGroupDropSlot(tree, item, leftKeys, 0, 0, leftKeys.length)).toBe(2);
    expect(clampColumnGroupDropSlot(tree, item, leftKeys, 4, 0, leftKeys.length)).toBe(3);
  });

  it('置ける所が無ければ null', () => {
    const tree = treeOf();
    const item = resolveColumnDragItem(tree, 'apr');
    expect(clampColumnGroupDropSlot(tree, item, keys, 7, 6, 8)).toBeNull();
  });

  it('グループの列をまとめて動かす(非表示の列も一緒に、元の並びのまま)', () => {
    const columns = [col('name'), col('b1'), col('apr'), col('hidden', { visible: false }), col('may'), col('b2')];
    const tree = treeOf([
      { key: 'g', title: 'G', children: ['apr', 'may', 'hidden'] },
      { key: 'gb', title: 'B', children: ['b1', 'b2'] },
    ]);
    const item = resolveColumnGroupDragItem(tree, 'g', columns, 'center');
    expect(item?.keys).toEqual(new Set(['apr', 'hidden', 'may']));
    expect(computeColumnBlockReorderedKeys(columns, item?.keys ?? new Set(), 'center', 'name')).toEqual([
      'apr',
      'hidden',
      'may',
      'name',
      'b1',
      'b2',
    ]);
    expect(computeColumnBlockReorderedKeys(columns, item?.keys ?? new Set(), 'center', null)).toEqual([
      'name',
      'b1',
      'b2',
      'apr',
      'hidden',
      'may',
    ]);
    // 並びが変わらなければ null。
    expect(
      computeColumnBlockReorderedKeys([col('apr'), col('may'), col('name')], new Set(['apr', 'may']), 'center', 'name'),
    ).toBeNull();
    // 別のペインへ移すときは並びが同じでも返す(固定が変わる)。
    expect(
      computeColumnBlockReorderedKeys([col('apr'), col('may'), col('name')], new Set(['apr', 'may']), 'left', null),
    ).toEqual(['apr', 'may', 'name']);
  });
});

describe('buildColumnGroupExportRows', () => {
  it('出す列の並びで段を組む', () => {
    expect(buildColumnGroupExportRows(treeOf(), ['name', 'apr', 'may', 'b1'])).toEqual([
      [
        { key: 'whA', title: '倉庫A', start: 1, span: 2 },
        { key: 'whB', title: '倉庫B', start: 3, span: 1 },
      ],
      [{ key: 'h1', title: '上期', start: 1, span: 2 }],
    ]);
    expect(buildColumnGroupExportRows(null, ['a'])).toEqual([]);
  });
});

describe('resolveColumnGroupMemberWidths', () => {
  const members = [
    { key: 'a', startWidth: 100, minWidth: 60, maxWidth: Number.POSITIVE_INFINITY },
    { key: 'b', startWidth: 300, minWidth: 60, maxWidth: Number.POSITIVE_INFINITY },
  ];
  it('今の幅の比で広げる(整数 px、合計は狙いどおり)', () => {
    expect(resolveColumnGroupMemberWidths(members, 400, 600)).toEqual({ a: 150, b: 450 });
    const odd = resolveColumnGroupMemberWidths(members, 400, 401);
    expect((odd.a ?? 0) + (odd.b ?? 0)).toBe(401);
  });
  it('下限に当たった分はほかの列で受ける', () => {
    const widths = resolveColumnGroupMemberWidths(members, 400, 200);
    expect(widths.a).toBe(60);
    expect((widths.a ?? 0) + (widths.b ?? 0)).toBe(200);
  });
});

describe('createColumnGroupResize', () => {
  it('中の列の合計と min / max、合計から中の列の幅を決める関数。中の列が無ければ null', () => {
    const resize = createColumnGroupResize([
      { key: 'a', startWidth: 100, minWidth: 60, maxWidth: 200 },
      { key: 'b', startWidth: 300, minWidth: 60, maxWidth: Number.POSITIVE_INFINITY },
    ]);
    expect(resize).toMatchObject({ columnKey: 'b', startWidth: 400, minWidth: 120, maxWidth: Number.POSITIVE_INFINITY });
    // a は上限 200 で止まり、残りは b が受ける。
    expect(resize?.resolveWidths(1000)).toEqual({ a: 200, b: 800 });
    expect(createColumnGroupResize([])).toBeNull();
  });
});

describe('createColumnChooserDropClamp', () => {
  it('ツールパネルで引いた列は自分のグループの中の位置へ寄せる', () => {
    const tree = treeOf([{ key: 'g', title: 'G', children: ['b', 'c'] }]);
    const columns = ['a', 'b', 'c', 'd'].map((key) => col(key));
    const clamp = createColumnChooserDropClamp(tree, columns);
    // c を先頭(a の前)へ引いても g の先頭(b の前 = 1)まで。
    expect(clamp('c', 'center', 0)).toBe(1);
    // グループに入らない a を g の中(b と c の間)へは置けない。近い方の端へ。
    expect([1, 3]).toContain(clamp('a', 'center', 2));
  });
});