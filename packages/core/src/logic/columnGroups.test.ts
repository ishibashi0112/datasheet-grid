import { describe, expect, it, vi } from 'vitest';
import type { GridColumn, GridColumnGroup, GridUiState } from '../model/gridTypes.unbound';
import { createInitialGridUiState } from '../model/gridReducer';
import {
  buildColumnGroupExportRows,
  buildColumnGroupTree,
  columnHeaderSpanRows,
  computeColumnBlockReorderedKeys,
  createColumnChooserDropClamp,
  createColumnGroupResize,
  followColumnKeysAfterColumnGroupChange,
  placeUnpinnedColumnInGroup,
  resolveColumnGroupDistinctTitles,
  resolveColumnMenuGroupToggles,
  resolveCollapsedColumnKeys,
  resolveColumnDragItem,
  resolveColumnGroupCells,
  resolveColumnGroupDragItem,
  resolveColumnGroupDropPlacement,
  resolveColumnGroupMemberWidths,
  warnUnknownColumnGroupKeys,
  type ColumnGroupDragItem,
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

// 置ける slot だけを見る(置く位置 anchorKey は別のテスト)。
const slotOf = (
  tree: ColumnGroupTree,
  item: ColumnGroupDragItem,
  entryKeys: string[],
  slot: number,
  min: number,
  max: number,
  paneKeys?: string[],
): number | null => resolveColumnGroupDropPlacement(tree, item, entryKeys, slot, min, max, paneKeys)?.slot ?? null;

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

  it('列定義に無い列を知らせる(同じ警告は 1 回だけ)', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    warnUnknownColumnGroupKeys(definitions, [col('apr'), col('may')]);
    warnUnknownColumnGroupKeys([...definitions], [col('apr'), col('may')]);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain('`oct`');
    warnUnknownColumnGroupKeys(definitions, ['apr', 'may', 'oct', 'nov', 'aTotal', 'b1', 'b2'].map((key) => col(key)));
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('列定義にある列だけを木に入れる(書き間違いの列だけのグループで段を増やさない)', () => {
    const tree = buildColumnGroupTree(
      [
        { key: 'g', title: 'G', children: ['a', 'typo'] },
        { key: 'deep', title: 'D', children: [{ key: 'inner', title: 'I', children: ['missing'] }] },
      ],
      new Set(['a', 'b']),
    );
    expect(tree?.depth).toBe(1);
    expect(tree?.groups.get('g')?.leafKeys).toEqual(['a']);
    expect(tree?.groups.has('deep')).toBe(false);
    expect(tree?.pathByColumn.has('typo')).toBe(false);
  });

  it('同じ文の警告は 1 回だけ(定義をインラインで渡して描くたびに木を作り直しても)', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const defs = (): GridColumnGroup[] => [
      { key: 'dupe', title: 'A', children: ['x'] },
      { key: 'dupe', title: 'B', children: ['y'] },
    ];
    buildColumnGroupTree(defs());
    buildColumnGroupTree(defs());
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
});

describe('閉じても隠す列が無いグループ(G6-03)', () => {
  it('列が 1 つ / keep がすべての列のグループは開閉できないものとして扱う', () => {
    const tree = treeOf([
      { key: 'one', title: '1 列', collapsible: true, children: ['a'] },
      { key: 'all', title: 'すべて残す', collapsible: { keep: ['b', 'c'] }, children: ['b', 'c'] },
      { key: 'two', title: '2 列', collapsible: true, children: ['d', 'e'] },
    ]);
    expect(tree.groups.get('one')?.collapsible).toBe(false);
    expect(tree.groups.get('all')?.collapsible).toBe(false);
    expect(tree.groups.get('two')?.collapsible).toBe(true);
    expect(tree.hasCollapsible).toBe(true);
    expect(treeOf([{ key: 'one', title: '1 列', collapsible: true, children: ['a'] }]).hasCollapsible).toBe(false);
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

  it('keep の無いグループの先頭は画面の並び(左の固定 → 中央 → 右の固定)', () => {
    // 列定義では apr が先だが、may を左に固定しているので画面では may が先頭。
    const pinned = columns.map((column) => (column.key === 'may' ? { ...column, pinned: 'left' as const } : column));
    expect([...(resolveCollapsedColumnKeys(treeOf(), new Set(['whA']), pinned) ?? [])].sort()).toEqual([
      'aTotal',
      'apr',
      'nov',
      'oct',
    ]);
  });
});

describe('followColumnKeysAfterColumnGroupChange', () => {
  // 1.6.0 の実アプリの点検 G1-01 ほか: 開閉の前後でアクティブセルと選択を列の key に付けていく。
  const open = ['name', 'apr', 'may', 'oct', 'nov', 'aTotal', 'b1', 'b2'];
  const closedA = ['name', 'apr', 'b1', 'b2'];
  const stateWith = (patch: Partial<GridUiState>, closed: string[] = ['whA']): GridUiState => ({
    ...createInitialGridUiState(),
    closedColumnGroupKeys: new Set(closed),
    ...patch,
  });
  const follow = (state: GridUiState, prev: string[], next: string[]) =>
    followColumnKeysAfterColumnGroupChange(treeOf(), state, prev, next);

  it('残る列はその列の新しい位置へ、隠れた列はそのグループが残す列へ', () => {
    // b1(6)は閉じると 2 へ。
    expect(follow(stateWith({ activeCell: { row: 3, col: 6 } }), open, closedA).activeCell).toEqual({ row: 3, col: 2 });
    // aTotal(5)は隠れる → 倉庫A が残す apr(1)へ。
    expect(follow(stateWith({ activeCell: { row: 3, col: 5 } }), open, closedA).activeCell).toEqual({ row: 3, col: 1 });
    // 開くとき: b1(2)は 6 へ。
    expect(follow(stateWith({ activeCell: { row: 0, col: 2 } }, []), closedA, open).activeCell).toEqual({ row: 0, col: 6 });
  });

  it('選択は選んでいた列のうち残った列の両端までで、選んでいない列を入れない', () => {
    // may(2)〜b1(6)を選んでいて倉庫A を閉じる: 残るのは b1 だけ(apr は選んでいない)。
    const state = stateWith({
      activeCell: { row: 0, col: 2 },
      selection: { type: 'cell', range: { start: { row: 0, col: 2 }, end: { row: 4, col: 6 } } },
    });
    const next = follow(state, open, closedA);
    expect(next.selection).toEqual({ type: 'cell', range: { start: { row: 0, col: 2 }, end: { row: 4, col: 2 } } });
    expect(next.activeCell).toEqual({ row: 0, col: 2 });
    // 開くと間の列が出るので広がる(向きはそのまま)。
    const reversed = stateWith(
      { selection: { type: 'col', startCol: 3, endCol: 1 }, activeCell: { row: 0, col: 3 } },
      [],
    );
    expect(follow(reversed, ['name', 'apr', 'b1', 'b2'], open).selection).toEqual({ type: 'col', startCol: 7, endCol: 1 });
  });

  it('選んでいた列がすべて隠れたら、両端をそれぞれそのグループが残す列へ', () => {
    const state = stateWith({ selection: { type: 'col', startCol: 3, endCol: 5 }, activeCell: { row: 0, col: 3 } });
    const next = follow(state, open, closedA);
    expect(next.selection).toEqual({ type: 'col', startCol: 1, endCol: 1 });
    expect(next.activeCell).toEqual({ row: 0, col: 1 });
  });

  it('編集中のセルは列が残れば付いていき、隠れたらそのまま(編集の終わり方は editController が決める)', () => {
    const editing = stateWith({ activeCell: { row: 1, col: 6 }, editingCell: { row: 1, col: 6 } });
    expect(follow(editing, open, closedA).editingCell).toEqual({ row: 1, col: 2 });
    const hidden = stateWith({ activeCell: { row: 1, col: 4 }, editingCell: { row: 1, col: 4 } });
    expect(follow(hidden, open, closedA).editingCell).toEqual({ row: 1, col: 4 });
  });

  it('動かすものが無ければ同じ state を返す', () => {
    const state = stateWith({ activeCell: { row: 0, col: 0 } });
    expect(follow(state, open, closedA)).toBe(state);
    const empty = stateWith({});
    expect(follow(empty, open, closedA)).toBe(empty);
  });
});

describe('placeUnpinnedColumnInGroup(G3-04)', () => {
  const columnsOf = (spec: string) =>
    spec.split(' ').map((token) => {
      const [key, pinned] = token.split(':');
      return { key: key!, pinned: pinned as 'left' | 'right' | undefined };
    });
  const keysOf = (columns: { key: string; pinned?: unknown }[]) =>
    columns.map((column) => `${column.key}${column.pinned ? `:${column.pinned}` : ''}`).join(' ');

  it('固定を外した列を、同じグループの中央の列の定義の順の位置へ', () => {
    // may を左へ固定していた(配列の先頭)。外すと apr の後ろ(oct の前)へ。
    const columns = columnsOf('may name apr oct nov aTotal b1 b2');
    expect(keysOf(placeUnpinnedColumnInGroup(treeOf(), columns, 'may'))).toBe('name apr may oct nov aTotal b1 b2');
    // 後ろの列がどれも固定なら、前の列の後ろへ。
    const tail = columnsOf('b2 name apr may oct nov aTotal b1');
    expect(keysOf(placeUnpinnedColumnInGroup(treeOf(), tail, 'b2'))).toBe('name apr may oct nov aTotal b1 b2');
  });

  it('同じグループの列が中央に無い / グループに入っていない / まだ固定なら columns のまま', () => {
    const allPinned = columnsOf('b1 b2:left name');
    expect(placeUnpinnedColumnInGroup(treeOf(), allPinned, 'b1')).toBe(allPinned);
    const name = columnsOf('name apr may');
    expect(placeUnpinnedColumnInGroup(treeOf(), name, 'name')).toBe(name);
    const pinned = columnsOf('may:left apr');
    expect(placeUnpinnedColumnInGroup(treeOf(), pinned, 'may')).toBe(pinned);
    const already = columnsOf('apr may oct');
    expect(placeUnpinnedColumnInGroup(treeOf(), already, 'may')).toBe(already);
  });
});

describe('resolveColumnGroupDistinctTitles(G2-03)', () => {
  const tree = treeOf([
    {
      key: 'tokyo',
      title: '東京',
      children: [
        { key: 'tq1', title: 'Q1', children: ['tq1v', 'tq1b'] },
        { key: 'tq2', title: 'Q2', children: ['tq2v'] },
      ],
    },
    { key: 'osaka', title: '大阪', children: [{ key: 'oq1', title: 'Q1', children: ['oq1v'] }] },
  ]);
  const columns = [
    { key: 'name', title: '差' },
    { key: 'tq1v', title: '差' },
    { key: 'tq1b', title: '予算' },
    { key: 'tq2v', title: '差' },
    { key: 'oq1v', title: '差' },
    { key: 'other', title: '通期' },
  ];

  it('同じ名前の列だけ、見分けられるところまでグループの名前を前に付ける', () => {
    const titles = resolveColumnGroupDistinctTitles(tree, columns);
    expect(titles && Object.fromEntries(titles)).toEqual({
      tq1v: '東京 › Q1 › 差',
      tq2v: 'Q2 › 差',
      oq1v: '大阪 › Q1 › 差',
    });
  });

  it('同じ名前が無い / グループの段が無いときは null', () => {
    expect(resolveColumnGroupDistinctTitles(tree, [{ key: 'tq1v', title: '差' }, { key: 'tq1b', title: '予算' }])).toBeNull();
    expect(resolveColumnGroupDistinctTitles(null, columns)).toBeNull();
  });
});

describe('resolveColumnMenuGroupToggles(G5-02)', () => {
  it('開閉できるグループを外側から並べ、閉じているもので止める', () => {
    expect(resolveColumnMenuGroupToggles(treeOf(), new Set(), 'oct')).toEqual([
      { key: 'whA', title: '倉庫A', open: true },
      { key: 'h2', title: '下期', open: true },
    ]);
    expect(resolveColumnMenuGroupToggles(treeOf(), new Set(['whA']), 'oct')).toEqual([
      { key: 'whA', title: '倉庫A', open: false },
    ]);
    expect(resolveColumnMenuGroupToggles(treeOf(), new Set(), 'b1')).toEqual([]);
    expect(resolveColumnMenuGroupToggles(treeOf(), new Set(), 'name')).toEqual([]);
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
    expect(slotOf(tree, item, keys, 3, 0, keys.length)).toBe(3);
    // 下期の中(oct と nov の間)へは置けない → 近い所(上期の最後 = 3)へ。
    expect(slotOf(tree, item, keys, 4, 0, keys.length)).toBe(3);
    // 倉庫B の中へも置けない。
    expect(slotOf(tree, item, keys, 7, 0, keys.length)).toBe(3);
    // グループの外(name の前)へも置けない。
    expect(slotOf(tree, item, keys, 0, 0, keys.length)).toBe(1);
  });

  it('グループに入らない列は、ほかのグループの途中へは置けない', () => {
    const tree = treeOf();
    const item = resolveColumnDragItem(tree, 'name');
    expect(slotOf(tree, item, keys, 3, 0, keys.length)).toBe(1);
    expect(slotOf(tree, item, keys, 6, 0, keys.length)).toBe(6);
    expect(slotOf(tree, item, keys, 8, 0, keys.length)).toBe(8);
  });

  it('同じグループの列がこのペインに無ければ(固定の境目をまたぐ)どこでも', () => {
    const tree = treeOf();
    const item = resolveColumnDragItem(tree, 'apr');
    const leftKeys = ['b1', 'b2', 'name'];
    expect(slotOf(tree, item, leftKeys, 1, 0, leftKeys.length)).toBe(0);
    expect(slotOf(tree, item, leftKeys, 3, 0, leftKeys.length)).toBe(3);
  });

  it('グループは兄弟のグループの途中へは置けず、親の中でだけ動く', () => {
    const tree = treeOf();
    const columns = keys.map((key) => col(key));
    const item = resolveColumnGroupDragItem(tree, 'h2', columns, 'center');
    expect(item?.keys).toEqual(new Set(['oct', 'nov']));
    if (!item) return;
    // 上期の途中(apr と may の間)は不可 → 上期の前(1)。
    expect(slotOf(tree, item, keys, 2, 0, keys.length)).toBe(1);
    // 倉庫A の外(倉庫B の後)は不可 → 倉庫A の最後(aTotal の後 = 6)。
    expect(slotOf(tree, item, keys, 8, 0, keys.length)).toBe(6);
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
    expect(slotOf(tree, item, leftKeys, 0, 0, leftKeys.length)).toBe(2);
    expect(slotOf(tree, item, leftKeys, 4, 0, leftKeys.length)).toBe(3);
  });

  it('画面に出ていない列(非表示・閉じて隠した列)の前後も見て置く位置を決める', () => {
    const tree = treeOf([
      { key: 'x', title: 'X', children: ['x1', 'x2'] },
      { key: 'y', title: 'Y', children: ['y0', 'y1'] },
    ]);
    // 全列: x1 x2 y0(非表示) y1 z。画面: x1 x2 y1 z。z を x2 と y1 の間(slot 2)へ。
    const entryKeys = ['x1', 'x2', 'y1', 'z'];
    const paneKeys = ['x1', 'x2', 'y0', 'y1', 'z'];
    const item = resolveColumnDragItem(tree, 'z');
    // y1 の手前は y の途中(y0 と y1 の間)になるので、y0 の手前へ入れる。
    expect(resolveColumnGroupDropPlacement(tree, item, entryKeys, 2, 0, entryKeys.length, paneKeys)).toEqual({
      slot: 2,
      anchorKey: 'y0',
    });
    // 隠れた列を見ないと y1 の手前(y の途中)になっていた。
    expect(resolveColumnGroupDropPlacement(tree, item, entryKeys, 2, 0, entryKeys.length)).toEqual({ slot: 2, anchorKey: 'y1' });
    // x2 が非表示で x1 だけ見えているとき、y1 を x の外(x1 と z の間 = 画面の slot 1)へ動かすと y0 の隣(y0 の後 = z の手前)。
    const hiddenX2 = ['x1', 'y1', 'z'];
    const y1 = resolveColumnDragItem(tree, 'y1');
    expect(resolveColumnGroupDropPlacement(tree, y1, hiddenX2, 1, 0, hiddenX2.length, paneKeys)).toEqual({
      slot: 1,
      anchorKey: 'z',
    });
  });

  it('グループは key で比べる(定義をインラインで渡して木を作り直しても置ける)', () => {
    const before = treeOf();
    const after = treeOf(structuredClone(definitions));
    const item = resolveColumnDragItem(before, 'apr');
    expect(slotOf(after, item, keys, 3, 0, keys.length)).toBe(3);
    expect(slotOf(after, item, keys, 0, 0, keys.length)).toBe(1);
  });

  it('置ける所が無ければ null', () => {
    const tree = treeOf();
    const item = resolveColumnDragItem(tree, 'apr');
    expect(slotOf(tree, item, keys, 7, 6, 8)).toBeNull();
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