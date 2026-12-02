import { describe, expect, it } from 'vitest';
import type { GridColumn, GridRowKey } from '../model/gridTypes.unbound';
import {
  buildTreeStructure,
  collectClosedAncestorKeys,
  collectClosedTreeRowKeys,
  collectTreeAncestors,
  createTreeOpenResolver,
  describeTreeStructureProblems,
  flattenTree,
  flattenTreeAllOpen,
  layoutTree,
  mapTreeViewRow,
  resolveTreeAggregates,
  resolveTreeVisibility,
  setAllTreeRowsOpenState,
  setTreeRowsOpenState,
  treeOpenStateFromClosedKeys,
} from './treeData';

type Row = { id: string; parent: string | null; name: string; amount?: number | null };

const keyOf = (row: Row) => row.id;
const parentOf = (row: Row) => row.parent;

// A
// ├ B
// │ ├ D(10)
// │ └ E(20)
// └ C(5)
// F
// └ G(7)
const sample = (): Row[] => [
  { id: 'A', parent: null, name: 'A' },
  { id: 'B', parent: 'A', name: 'B' },
  { id: 'C', parent: 'A', name: 'C', amount: 5 },
  { id: 'D', parent: 'B', name: 'D', amount: 10 },
  { id: 'E', parent: 'B', name: 'E', amount: 20 },
  { id: 'F', parent: null, name: 'F' },
  { id: 'G', parent: 'F', name: 'G', amount: 7 },
];

const namesOf = (rows: Row[], order: ArrayLike<number>) => Array.from(order, (index) => rows[index].name);

const allOpen = () => true;

describe('buildTreeStructure', () => {
  it('親・深さ・子の数を作る', () => {
    const rows = sample();
    const s = buildTreeStructure(rows, keyOf, parentOf);
    expect(Array.from(s.parent)).toEqual([-1, 0, 0, 1, 1, -1, 5]);
    expect(Array.from(s.depth)).toEqual([0, 1, 1, 2, 2, 0, 1]);
    expect(Array.from(s.childCount)).toEqual([2, 2, 0, 0, 0, 1, 0]);
    expect(s.missingParentCount).toBe(0);
    expect(s.cycleCount).toBe(0);
  });

  it('親のキーが rows に無い行は一番上に置いて数える', () => {
    const rows: Row[] = [
      { id: 'a', parent: 'zzz', name: 'a' },
      { id: 'b', parent: 'a', name: 'b' },
    ];
    const s = buildTreeStructure(rows, keyOf, parentOf);
    expect(Array.from(s.parent)).toEqual([-1, 0]);
    expect(Array.from(s.depth)).toEqual([0, 1]);
    expect(s.missingParentCount).toBe(1);
  });

  it('親のキーの型だけが行のキーと違う行を数える(数の 1 と文字列の \'1\'。点検 T4-11 / T5-08)', () => {
    type NumRow = { id: number; parent: string | null };
    const rows: NumRow[] = [
      { id: 1, parent: null },
      { id: 2, parent: '1' },
      { id: 3, parent: '9' },
    ];
    const s = buildTreeStructure(
      rows,
      (row) => row.id,
      (row) => row.parent,
    );
    expect(s.missingParentCount).toBe(2);
    expect(s.missingParentTypeMismatchCount).toBe(1);
    const [problem] = describeTreeStructureProblems(s);
    expect(problem?.id).toBe('treeMissingParent');
    expect(problem?.message).toContain('そのうち 1 行は、親のキーの型が行のキーと違います');
    expect(problem?.message).toContain('In 1 of them, the parent key has a different type');
  });

  it('親のキーが空の文字列の行は親なし(見つからない親に数えない。点検 T6-04)', () => {
    const rows: Row[] = [
      { id: 'a', parent: '', name: 'a' },
      { id: 'b', parent: 'a', name: 'b' },
    ];
    const s = buildTreeStructure(rows, keyOf, parentOf);
    expect(Array.from(s.parent)).toEqual([-1, 0]);
    expect(s.missingParentCount).toBe(0);
  });

  it('循環は rows のいちばん前の行で切って一番上に置く', () => {
    const rows: Row[] = [
      { id: 'x', parent: null, name: 'x' },
      { id: 'b', parent: 'c', name: 'b' },
      { id: 'c', parent: 'd', name: 'c' },
      { id: 'd', parent: 'b', name: 'd' },
      { id: 'e', parent: 'd', name: 'e' },
    ];
    const s = buildTreeStructure(rows, keyOf, parentOf);
    expect(s.cycleCount).toBe(1);
    // b(番号 1)が一番上に、d → b、c → d
    expect(s.parent[1]).toBe(-1);
    expect(s.depth[1]).toBe(0);
    expect(s.depth[3]).toBe(1);
    expect(s.depth[2]).toBe(2);
    expect(s.depth[4]).toBe(2);
  });

  it('自分を親にした行も循環として切る', () => {
    const rows: Row[] = [{ id: 'a', parent: 'a', name: 'a' }];
    const s = buildTreeStructure(rows, keyOf, parentOf);
    expect(Array.from(s.parent)).toEqual([-1]);
    expect(s.cycleCount).toBe(1);
  });

  it('同じキーの行は最初の行を親にし、数える', () => {
    const rows: Row[] = [
      { id: 'a', parent: null, name: 'a1' },
      { id: 'a', parent: null, name: 'a2' },
      { id: 'b', parent: 'a', name: 'b' },
    ];
    const s = buildTreeStructure(rows, keyOf, parentOf);
    expect(s.duplicateKeyCount).toBe(1);
    expect(s.parent[2]).toBe(0);
  });

  it('行のオブジェクトが変わってもキーと親が同じなら前の形の配列を使う', () => {
    const rows = sample();
    const s1 = buildTreeStructure(rows, keyOf, parentOf);
    const next = rows.slice();
    next[3] = { ...rows[3], amount: 99 };
    const s2 = buildTreeStructure(next, keyOf, parentOf, s1);
    expect(s2).not.toBe(s1);
    expect(s2.rows).toBe(next);
    expect(s2.parent).toBe(s1.parent);
    expect(s2.keys).toBe(s1.keys);
    // 同じ rows ならそのまま
    expect(buildTreeStructure(next, keyOf, parentOf, s2)).toBe(s2);
  });

  it('親のキーが変わったら作り直す', () => {
    const rows = sample();
    const s1 = buildTreeStructure(rows, keyOf, parentOf);
    const next = rows.slice();
    next[6] = { ...rows[6], parent: 'A' };
    const s2 = buildTreeStructure(next, keyOf, parentOf, s1);
    expect(s2.parent).not.toBe(s1.parent);
    expect(s2.parent[6]).toBe(0);
    expect(s2.childCount[5]).toBe(0);
  });

  it('行のオブジェクトを書き換えて配列だけ作り直しても親の変化を見つける(TDA-5)', () => {
    const rows = sample();
    const s1 = buildTreeStructure(rows, keyOf, parentOf);
    // 同じオブジェクトの親を書き換え、配列だけ写す。
    rows[6].parent = 'A';
    const next = [...rows];
    const s2 = buildTreeStructure(next, keyOf, parentOf, s1);
    expect(s2.parent).not.toBe(s1.parent);
    expect(s2.parent[6]).toBe(0);
  });

  it('深い木(10 万段)でも積み上げで回る', () => {
    const rows: Row[] = [];
    for (let i = 0; i < 100_000; i += 1) {
      rows.push({ id: `n${i}`, parent: i === 0 ? null : `n${i - 1}`, name: `n${i}` });
    }
    const s = buildTreeStructure(rows, keyOf, parentOf);
    expect(s.depth[99_999]).toBe(99_999);
    const v = resolveTreeVisibility(s, null);
    const layout = layoutTree(s, v, v.includedOrder);
    expect(flattenTreeAllOpen(layout).order.length).toBe(100_000);
  });
});

describe('resolveTreeVisibility', () => {
  it('絞り込みが無ければ全部を見せ、末端の行を数える', () => {
    const rows = sample();
    const s = buildTreeStructure(rows, keyOf, parentOf);
    const v = resolveTreeVisibility(s, null);
    expect(v.filtering).toBe(false);
    expect(Array.from(v.includedOrder)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(namesOf(rows, v.matchedLeafOrder)).toEqual(['C', 'D', 'E', 'G']);
    expect(Array.from(v.matchedOrder)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(v.matchedCount).toBe(7);
  });

  it('当たった行とそこまでの親を見せる(当たった末端の行だけを数える)', () => {
    const rows = sample();
    const s = buildTreeStructure(rows, keyOf, parentOf);
    // E だけ当たる
    const v = resolveTreeVisibility(s, Int32Array.from([4]));
    expect(namesOf(rows, v.includedOrder)).toEqual(['A', 'B', 'E']);
    expect(v.matched?.[4]).toBe(1);
    expect(v.matched?.[0]).toBe(0);
    expect(namesOf(rows, v.matchedLeafOrder)).toEqual(['E']);
  });

  it('当たった親の下の行もすべて当たった行として出す(点検 T1-02 / T3-03 / T4-06 の案 A)', () => {
    const rows = sample();
    const s = buildTreeStructure(rows, keyOf, parentOf);
    const v = resolveTreeVisibility(s, Int32Array.from([1]));
    expect(namesOf(rows, v.includedOrder)).toEqual(['A', 'B', 'D', 'E']);
    expect(namesOf(rows, v.matchedLeafOrder)).toEqual(['D', 'E']);
    // A は当たった行の親(当たっていない)、B と下の D / E は当たった行。
    expect(Array.from(v.matched ?? [])).toEqual([0, 1, 0, 1, 1, 0, 0]);
    expect(namesOf(rows, v.matchedOrder)).toEqual(['B', 'D', 'E']);
    expect(v.matchedCount).toBe(3);
  });

  it('子が親より前に並んでいても、当たった祖先の下の行を当たった行にする', () => {
    const rows = [...sample()].reverse();
    const s = buildTreeStructure(rows, keyOf, parentOf);
    const b = rows.findIndex((row) => row.id === 'B');
    const v = resolveTreeVisibility(s, Int32Array.from([b]));
    expect(namesOf(rows, v.includedOrder).sort()).toEqual(['A', 'B', 'D', 'E']);
    expect(namesOf(rows, v.matchedLeafOrder).sort()).toEqual(['D', 'E']);
  });
});

describe('collectClosedAncestorKeys(閉じた親の未保存の点。点検 T1-04 / T3-05)', () => {
  it('行の上にある閉じた親をすべて集め、開いた親と見せない行は数えない', () => {
    const rows = sample();
    const s = buildTreeStructure(rows, keyOf, parentOf);
    const closed = new Set(['A', 'B']);
    const isOpen = (index: number) => !closed.has(s.keys[index] as string);
    // D の上は B(閉じた)と A(閉じた)、G の上は F(開いた)。
    expect([...collectClosedAncestorKeys(s, null, isOpen, ['D', 'G'])].sort()).toEqual(['A', 'B']);
    // 開いた親だけなら空。
    expect(collectClosedAncestorKeys(s, null, () => true, ['D']).size).toBe(0);
    // 絞り込みで見せない行は数えない(D を見せない)。
    const included = new Uint8Array(rows.length).fill(1);
    included[3] = 0;
    expect(collectClosedAncestorKeys(s, included, isOpen, ['D']).size).toBe(0);
    // 無いキーは無視する。
    expect(collectClosedAncestorKeys(s, null, isOpen, ['nope']).size).toBe(0);
  });
});

describe('resolveTreeAggregates', () => {
  const amount: GridColumn<Row> = { key: 'amount', title: 'amount', width: 100, aggFunc: 'sum' };
  const count: GridColumn<Row> = { key: 'name', title: 'name', width: 100, aggFunc: 'count' };

  it('親ごとに末端の行を集計する(親の行自身の値は数えない)', () => {
    const rows = sample();
    rows[1].amount = 1000;
    const s = buildTreeStructure(rows, keyOf, parentOf);
    const v = resolveTreeVisibility(s, null);
    const aggs = resolveTreeAggregates(s, v, [amount, count]);
    expect(aggs.get(0)).toEqual({ amount: 35, name: 3 });
    expect(aggs.get(1)).toEqual({ amount: 30, name: 2 });
    expect(aggs.get(5)).toEqual({ amount: 7, name: 1 });
    expect(aggs.has(3)).toBe(false);
  });

  it('絞り込みの間は当たった末端の行だけを集計する', () => {
    const rows = sample();
    const s = buildTreeStructure(rows, keyOf, parentOf);
    const v = resolveTreeVisibility(s, Int32Array.from([3, 2]));
    const aggs = resolveTreeAggregates(s, v, [amount]);
    expect(aggs.get(0)).toEqual({ amount: 15 });
    expect(aggs.get(1)).toEqual({ amount: 10 });
    expect(aggs.has(5)).toBe(false);
  });

  it('当たった親の集計は下の行すべて、その上の親は当たった行の分だけ', () => {
    const rows = sample();
    const s = buildTreeStructure(rows, keyOf, parentOf);
    const v = resolveTreeVisibility(s, Int32Array.from([1]));
    const aggs = resolveTreeAggregates(s, v, [amount, count]);
    expect(aggs.get(1)).toEqual({ amount: 30, name: 2 });
    expect(aggs.get(0)).toEqual({ amount: 30, name: 2 });
  });

  it('カスタム集計は値と行を受ける', () => {
    const rows = sample();
    const s = buildTreeStructure(rows, keyOf, parentOf);
    const v = resolveTreeVisibility(s, null);
    const custom: GridColumn<Row> = {
      key: 'amount',
      title: 'amount',
      width: 100,
      aggFunc: ({ values, rows: groupRows }) => `${values.join('+')}/${groupRows.map((row) => row.name).join('')}`,
    };
    const aggs = resolveTreeAggregates(s, v, [custom]);
    expect(aggs.get(1)).toEqual({ amount: '10+20/DE' });
    expect(aggs.get(0)).toEqual({ amount: '5+10+20/CDE' });
  });

  it('集計の列が無ければ空', () => {
    const rows = sample();
    const s = buildTreeStructure(rows, keyOf, parentOf);
    expect(resolveTreeAggregates(s, resolveTreeVisibility(s, null), []).size).toBe(0);
  });
});

describe('layoutTree / flattenTree', () => {
  it('rows の順のきょうだいで、親から順に広げる', () => {
    const rows = sample();
    const s = buildTreeStructure(rows, keyOf, parentOf);
    const v = resolveTreeVisibility(s, null);
    const layout = layoutTree(s, v, v.includedOrder);
    const display = flattenTree(layout, allOpen);
    expect(namesOf(rows, display.order)).toEqual(['A', 'B', 'D', 'E', 'C', 'F', 'G']);
    expect(Array.from(display.viewIndexOf)).toEqual([0, 1, 4, 2, 3, 5, 6]);
    expect(layout.posInSet[2]).toBe(2);
    expect(layout.setSize[2]).toBe(2);
    expect(layout.posInSet[5]).toBe(2);
    expect(layout.setSize[5]).toBe(2);
  });

  it('きょうだいの順はソートした順に従う(親は子を連れて動く)', () => {
    const rows = sample();
    const s = buildTreeStructure(rows, keyOf, parentOf);
    const v = resolveTreeVisibility(s, null);
    // 名前の降順: G F E D C B A
    const sorted = Int32Array.from([6, 5, 4, 3, 2, 1, 0]);
    const display = flattenTree(layoutTree(s, v, sorted), allOpen);
    expect(namesOf(rows, display.order)).toEqual(['F', 'G', 'A', 'C', 'B', 'E', 'D']);
  });

  it('閉じた行の子は出さない', () => {
    const rows = sample();
    const s = buildTreeStructure(rows, keyOf, parentOf);
    const v = resolveTreeVisibility(s, null);
    const layout = layoutTree(s, v, v.includedOrder);
    const display = flattenTree(layout, (index) => index !== 1);
    expect(namesOf(rows, display.order)).toEqual(['A', 'B', 'C', 'F', 'G']);
    expect(display.viewIndexOf[3]).toBe(-1);
    expect(display.open[1]).toBe(0);
    expect(display.open[0]).toBe(1);
  });
});

describe('開閉の状態', () => {
  const rows = sample();
  const s = buildTreeStructure(rows, keyOf, parentOf);
  const v = resolveTreeVisibility(s, null);
  const layout = layoutTree(s, v, v.includedOrder);
  const show = (inputs: Parameters<typeof createTreeOpenResolver>[1]) =>
    namesOf(rows, flattenTree(layout, createTreeOpenResolver(s, inputs)).order);

  it('defaultOpenDepth で最初の開閉を決める', () => {
    expect(show({ state: undefined, defaultOpenDepth: 'all', filterSignature: null })).toEqual([
      'A', 'B', 'D', 'E', 'C', 'F', 'G',
    ]);
    expect(show({ state: undefined, defaultOpenDepth: 0, filterSignature: null })).toEqual(['A', 'F']);
    expect(show({ state: undefined, defaultOpenDepth: 1, filterSignature: null })).toEqual(['A', 'B', 'C', 'F', 'G']);
  });

  it('行ごとの開閉・すべて開く / 閉じる', () => {
    let state = setTreeRowsOpenState(undefined, ['B'], false, null);
    expect(show({ state, defaultOpenDepth: 'all', filterSignature: null })).toEqual(['A', 'B', 'C', 'F', 'G']);
    state = setAllTreeRowsOpenState(state, false, null);
    expect(show({ state, defaultOpenDepth: 'all', filterSignature: null })).toEqual(['A', 'F']);
    state = setTreeRowsOpenState(state, ['A'], true, null);
    expect(show({ state, defaultOpenDepth: 'all', filterSignature: null })).toEqual(['A', 'B', 'C', 'F']);
    expect(collectClosedTreeRowKeys(s, { state, defaultOpenDepth: 'all' })).toEqual(['B', 'F']);
  });

  it('同じ値は同じ状態を返す', () => {
    const state = setTreeRowsOpenState(undefined, ['B'], false, null);
    expect(setTreeRowsOpenState(state, ['B'], false, null)).toBe(state);
    const all = setAllTreeRowsOpenState(state, true, null);
    expect(setAllTreeRowsOpenState(all, true, null)).toBe(all);
  });

  it('絞り込みの間は控えへ入れ、条件が変わったら使わない・外すと前の開閉へ戻る', () => {
    const base = setTreeRowsOpenState(undefined, ['A'], false, null);
    const filtered = setTreeRowsOpenState(base, ['F'], false, 'q=g');
    expect(filtered?.overrides.get('A')).toBe(false);
    expect(filtered?.filtered?.overrides.get('F')).toBe(false);
    // 絞り込みの間(同じ条件): F を閉じた
    expect(createTreeOpenResolver(s, { state: filtered, defaultOpenDepth: 'all', filterSignature: 'q=g' })(5)).toBe(false);
    // 条件が変わった: 当たった行までの親は開く
    expect(createTreeOpenResolver(s, { state: filtered, defaultOpenDepth: 'all', filterSignature: 'q=gg' })(5)).toBe(true);
    // 絞り込みを外した: 前の開閉(A は閉じている、F は開いている)
    const resolve = createTreeOpenResolver(s, { state: filtered, defaultOpenDepth: 'all', filterSignature: null });
    expect(resolve(0)).toBe(false);
    expect(resolve(5)).toBe(true);
  });

  it('closedTreeRows から作った状態はほかの行を開く', () => {
    const state = treeOpenStateFromClosedKeys(['B']);
    expect(show({ state, defaultOpenDepth: 0, filterSignature: null })).toEqual(['A', 'B', 'C', 'F', 'G']);
  });
});

describe('mapTreeViewRow / collectTreeAncestors', () => {
  it('閉じて隠れた行は見えている一番近い祖先へ、ほかは同じ行へ', () => {
    const rows = sample();
    const s = buildTreeStructure(rows, keyOf, parentOf);
    const v = resolveTreeVisibility(s, null);
    const layout = layoutTree(s, v, v.includedOrder);
    const before = flattenTree(layout, allOpen);
    // A を閉じる
    const after = flattenTree(layout, (index) => index !== 0);
    // D(前は 2)→ A(0)、F(前は 5)→ 1、G(前は 6)→ 2
    expect(mapTreeViewRow(before, after, 2)).toBe(0);
    expect(mapTreeViewRow(before, after, 5)).toBe(1);
    expect(mapTreeViewRow(before, after, 6)).toBe(2);
    // はみ出しは詰める
    expect(mapTreeViewRow(before, after, 99)).toBe(2);
    expect(collectTreeAncestors(s, 3)).toEqual([1, 0]);
    expect(collectTreeAncestors(s, 0)).toEqual([]);
  });
});

describe('100 万行の木', () => {
  it('組み立てと開閉が終わる', () => {
    const rows: { id: number; parent: number | null }[] = [];
    // 1,000 の一番上 × 10 の中 × 100 の末端 ≒ 1,011,000 行
    let id = 0;
    for (let a = 0; a < 1000; a += 1) {
      const top = id;
      rows.push({ id: id++, parent: null });
      for (let b = 0; b < 10; b += 1) {
        const mid = id;
        rows.push({ id: id++, parent: top });
        for (let c = 0; c < 100; c += 1) {
          rows.push({ id: id++, parent: mid });
        }
      }
    }
    const s = buildTreeStructure(rows, (row) => row.id as GridRowKey, (row) => row.parent);
    const v = resolveTreeVisibility(s, null);
    const layout = layoutTree(s, v, v.includedOrder);
    const display = flattenTree(layout, allOpen);
    expect(display.order.length).toBe(rows.length);
    const closedFirst = flattenTree(layout, (index) => index !== 0);
    expect(closedFirst.order.length).toBe(rows.length - 1010);
  });
});