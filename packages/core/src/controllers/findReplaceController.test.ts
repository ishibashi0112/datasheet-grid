// 追加(1.12.0 / 検索と置換): findReplaceController のテストです(検索のコントローラとつないで、書いた行を返し直す)。
import { describe, expect, it, vi } from 'vitest';
import { createFindController, type FindScope } from './findController';
import { createFindReplaceController, resolveFindScopeFromSelection } from './findReplaceController';
import type { GridColumn, GridSelection, RowModel } from '../model/gridTypes.unbound';

type Row = { id: number; name: string; origin: string; client: string; price: number };
const ORIGINS = [
  { value: 'osaka', label: '大阪倉庫' },
  { value: 'kansai', label: '関西倉庫' },
];
const columns: GridColumn<Row>[] = [
  { key: 'name', title: '品名', width: 100, validationMode: 'reject', validate: ({ value }) => (String(value).length > 10 ? '長すぎます' : true) },
  { key: 'origin', title: '出荷元', width: 100, editor: { type: 'select', options: ORIGINS }, valueFormatter: ({ value }) => ORIGINS.find((o) => o.value === value)?.label ?? '' },
  { key: 'client', title: '取引先', width: 100, readOnly: true },
  { key: 'price', title: '単価', width: 100, editor: { type: 'number' } },
];
const seed: Row[] = [
  { id: 1, name: '大阪 たこ焼き', origin: 'osaka', client: '大阪商事', price: 480 },
  { id: 2, name: '北海道 じゃがいも', origin: 'kansai', client: '東京物産', price: 1280 },
  { id: 3, name: '大阪産 玉ねぎ', origin: 'osaka', client: '関西食品', price: 2350 },
  { id: 4, name: '大阪 豚まん 大阪', origin: 'kansai', client: '大阪フーズ', price: 980 },
];
const makeRowModel = (rows: Row[]): RowModel<Row> => ({
  getRow: (i) => rows[i],
  getRowCount: () => rows.length,
  getSourceIndex: (i) => i,
  getRowKey: (i) => rows[i]?.id ?? i,
});
const flush = async () => {
  for (let i = 0; i < 8; i += 1) {
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
  }
};

// 表の代わり: commitRows で受けた行をすぐ両方のコントローラへ渡し直します(親が描き直したのと同じ)。
const toSelection = (scope: FindScope | null): GridSelection =>
  scope === null
    ? null
    : { type: 'cell', range: { start: { row: scope.startRow, col: scope.startCol }, end: { row: scope.endRow, col: scope.endCol } } };

const setup = (options?: {
  readOnlyAll?: boolean;
  selection?: FindScope | null;
  canEditCell?: (rowIndex: number) => boolean;
  ranges?: () => NonNullable<GridSelection>[];
}) => {
  let rows = seed;
  let selection: GridSelection = toSelection(options?.selection ?? null);
  const find = createFindController<Row>();
  const replace = createFindReplaceController<Row>();
  const onNavigate = vi.fn();
  const commits: Row[][] = [];
  const feed = () => {
    const rowModel = makeRowModel(rows);
    find.update({ enabled: true, rowModel, columns, caseSensitive: false, onNavigate, scope: replace.getSnapshot().scope });
    replace.update({
      enabled: true,
      find,
      rows,
      rowModel,
      columns,
      caseSensitive: false,
      readOnly: options?.readOnlyAll ?? false,
      canEditCell: options?.canEditCell,
      commitRows: (next) => {
        commits.push(next);
        rows = next;
        feed();
      },
      getSelection: () => selection,
      getSelectionRanges: options?.ranges,
      viewRowCount: rows.length,
      viewSignature: [],
    });
  };
  feed();
  replace.subscribe(feed);
  return {
    find,
    replace,
    onNavigate,
    commits,
    rows: () => rows,
    select: (next: FindScope | null) => {
      selection = toSelection(next);
    },
  };
};

describe('findReplaceController', () => {
  it('すべて置換は 1 回の commitRows で、変えられないセルを飛ばして数える', async () => {
    const t = setup();
    t.replace.open(true, '大阪');
    await flush();
    expect(t.find.getSnapshot().matches).toHaveLength(8);
    t.replace.setReplacement('関西');
    const result = await t.replace.replaceAll();
    // 品名 4(4 行目は 2 か所)+ 出荷元 2 = 6 を置換、取引先 2 は readOnly で飛ばす。
    expect(result).toEqual({ replaced: 6, skipped: 2 });
    expect(t.commits).toHaveLength(1);
    expect(t.rows().map((r) => [r.name, r.origin, r.client])).toEqual([
      ['関西 たこ焼き', 'kansai', '大阪商事'],
      ['北海道 じゃがいも', 'kansai', '東京物産'],
      ['関西産 玉ねぎ', 'kansai', '関西食品'],
      ['関西 豚まん 関西', 'kansai', '大阪フーズ'],
    ]);
    expect(t.replace.getSnapshot()).toMatchObject({ running: false, notice: { kind: 'result', replaced: 6, skipped: 2 } });
    await flush();
    // 残った当たりは飛ばしたセル(取引先)だけ。
    expect(t.find.getSnapshot().matches.map((m) => m.columnKey)).toEqual(['client', 'client']);
  });

  it('置換(1 件ずつ)はカレントのセルの当たりをすべて置き換え、そのセルより後ろのヒットへ移る', async () => {
    const t = setup();
    t.replace.open(true, '大阪');
    await flush();
    t.replace.setReplacement('関西');
    expect(t.replace.replaceCurrent()).toEqual({ replaced: 1, skipped: 0 });
    await flush();
    const s = t.find.getSnapshot();
    // 次は 1 行目の出荷元(大阪倉庫)。
    expect(s.matches[s.currentIndex ?? -1]).toMatchObject({ rowIndex: 0, columnKey: 'origin' });
    expect(t.onNavigate).toHaveBeenLastCalledWith(0, 1, 'step');
    // 取引先(readOnly)は飛ばして次のセルへ(書かない)。
    expect(t.replace.replaceCurrent()).toEqual({ replaced: 1, skipped: 0 });
    await flush();
    expect(t.replace.replaceCurrent()).toEqual({ replaced: 0, skipped: 1 });
    expect(t.replace.getSnapshot().notice).toEqual({ kind: 'cellSkipped', reason: 'readOnly' });
    const after = t.find.getSnapshot();
    expect(after.matches[after.currentIndex ?? -1]).toMatchObject({ rowIndex: 2, columnKey: 'name' });
    expect(t.commits).toHaveLength(2);
  });

  it('入力の検査で断られる値・候補に無い名前は飛ばす', async () => {
    const t = setup();
    t.replace.open(true, '大阪');
    await flush();
    expect(await t.replace.replaceAll('大阪府の長い名前')).toEqual({ replaced: 0, skipped: 8 });
    expect(t.commits).toHaveLength(0);
    t.find.setQuery('倉庫');
    await flush();
    expect(await t.replace.replaceAll('センター')).toEqual({ replaced: 0, skipped: 4 });
  });

  it('「選んだ範囲だけ」は 2 つ以上のセルの選択が要り、範囲の中だけを探して置換する', async () => {
    const t = setup();
    t.replace.open(true, '大阪');
    await flush();
    expect(t.replace.setScopeEnabled(true)).toBe(false);
    expect(t.replace.getSnapshot().notice).toEqual({ kind: 'scopeNeedsRange' });
    t.select({ startRow: 2, endRow: 3, startCol: 0, endCol: 0 });
    expect(t.replace.setScopeEnabled(true)).toBe(true);
    await flush();
    expect(t.find.getSnapshot().matches.map((m) => m.rowIndex)).toEqual([2, 3, 3]);
    expect(await t.replace.replaceAll('関西')).toEqual({ replaced: 3, skipped: 0 });
    expect(t.rows()[0]?.name).toBe('大阪 たこ焼き');
    expect(t.rows()[3]?.name).toBe('関西 豚まん 関西');
  });

  it('1.19.0: 範囲が 2 つ以上なら、すべての範囲(1 セルの範囲も)を表の順で探して置換する', async () => {
    const ranges: NonNullable<GridSelection>[] = [
      { type: 'cell', range: { start: { row: 0, col: 0 }, end: { row: 0, col: 0 } } },
      { type: 'cell', range: { start: { row: 2, col: 0 }, end: { row: 3, col: 1 } } },
    ];
    const t = setup({ selection: { startRow: 2, endRow: 3, startCol: 0, endCol: 1 }, ranges: () => ranges });
    t.replace.open(true, '大阪');
    await flush();
    expect(t.replace.setScopeEnabled(true)).toBe(true);
    await flush();
    const scope = t.replace.getSnapshot().scope;
    expect(scope?.parts).toHaveLength(2);
    expect(t.find.getSnapshot().matches.map((m) => [m.rowIndex, m.columnKey])).toEqual([
      [0, 'name'],
      [2, 'name'],
      [2, 'origin'],
      [3, 'name'],
      [3, 'name'],
    ]);
    // 1 行目の出荷元(範囲の外)は書かない。
    expect(await t.replace.replaceAll('関西')).toEqual({ replaced: 5, skipped: 0 });
    expect(t.rows()[0]).toMatchObject({ name: '関西 たこ焼き', origin: 'osaka' });
    expect(t.rows()[1]?.name).toBe('北海道 じゃがいも');
  });

  it('1.19.0: 検索を開いた時点の 2 つ以上の範囲を覚え、当たりへ移って 1 セルになっても「選んだ範囲だけ」はすべての範囲', async () => {
    let ranges: NonNullable<GridSelection>[] = [
      { type: 'cell', range: { start: { row: 0, col: 0 }, end: { row: 0, col: 0 } } },
      { type: 'cell', range: { start: { row: 2, col: 0 }, end: { row: 3, col: 0 } } },
    ];
    const t = setup({ selection: { startRow: 2, endRow: 3, startCol: 0, endCol: 0 }, ranges: () => ranges });
    t.replace.open(true, '大阪');
    await flush();
    // 最初の当たり(1 行目の品名)へ移って、選択はそのセルだけになった。
    const first = t.find.getSnapshot();
    expect(first.matches[first.currentIndex ?? -1]).toMatchObject({ rowIndex: 0, columnKey: 'name' });
    t.select({ startRow: 0, endRow: 0, startCol: 0, endCol: 0 });
    ranges = [];
    expect(t.replace.setScopeEnabled(true)).toBe(true);
    await flush();
    expect(t.replace.getSnapshot().scope?.parts).toHaveLength(2);
    expect(t.find.getSnapshot().matches.map((m) => m.rowIndex)).toEqual([0, 2, 3, 3]);
  });

  it('使えないとき(enabled: false)は何もしない。検索を閉じると範囲と知らせを外す', async () => {
    const t = setup();
    t.replace.open(true, '大阪');
    await flush();
    t.select({ startRow: 0, endRow: 1, startCol: 0, endCol: 1 });
    t.replace.setScopeEnabled(true);
    expect(t.replace.getSnapshot().scope).not.toBeNull();
    t.find.close();
    expect(t.replace.getSnapshot()).toMatchObject({ scope: null, notice: null });
    const off = createFindReplaceController<Row>();
    const find = createFindController<Row>();
    off.update({
      enabled: false,
      find,
      rows: seed,
      rowModel: makeRowModel(seed),
      columns,
      caseSensitive: false,
      readOnly: false,
      canEditCell: undefined,
      commitRows: () => {
        throw new Error('書かない');
      },
      getSelection: () => null,
      viewRowCount: seed.length,
      viewSignature: [],
    });
    expect(off.replaceCurrent('x')).toEqual({ replaced: 0, skipped: 0 });
    expect(await off.replaceAll('x')).toEqual({ replaced: 0, skipped: 0 });
  });

  it('canEditCell は表のビューの行と行のキーで呼び、false のセルは飛ばす', async () => {
    const canEditCell = vi.fn((rowIndex: number) => rowIndex !== 0);
    const t = setup({ canEditCell });
    t.replace.open(true, '大阪');
    await flush();
    // 品名 4 + 出荷元 2 = 6 のうち 1 行目の 2 つ(品名・出荷元)は書けない、取引先 2 は readOnly。
    expect(await t.replace.replaceAll('関西')).toEqual({ replaced: 4, skipped: 4 });
    expect(canEditCell).toHaveBeenCalledWith(0, 0, seed[0], columns[0], { sourceRowIndex: 0, rowKey: 1 });
  });

  it('選択の範囲: 行の選択は全部の列、列の選択は全部の行', () => {
    expect(resolveFindScopeFromSelection({ type: 'row', startRow: 3, endRow: 1 }, 10, 4)).toEqual({ startRow: 1, endRow: 3, startCol: 0, endCol: 3 });
    expect(resolveFindScopeFromSelection({ type: 'col', startCol: 2, endCol: 2 }, 10, 4)).toEqual({ startRow: 0, endRow: 9, startCol: 2, endCol: 2 });
    expect(resolveFindScopeFromSelection(null, 10, 4)).toBeNull();
  });

  it('表の見え方が変わったら範囲を外す', async () => {
    const t = setup({ selection: { startRow: 0, endRow: 1, startCol: 0, endCol: 1 } });
    t.replace.open(true, '大阪');
    await flush();
    t.replace.setScopeEnabled(true);
    const base = {
      enabled: true,
      find: t.find,
      rows: seed,
      rowModel: makeRowModel(seed),
      columns,
      caseSensitive: false,
      readOnly: false,
      canEditCell: undefined,
      commitRows: () => {},
      getSelection: () => null,
      viewRowCount: seed.length,
    };
    t.replace.update({ ...base, viewSignature: ['sort-a'] });
    expect(t.replace.getSnapshot().scope).toBeNull();
  });

  // 追加(1.12.0 のレビュー): 表のビュー(絞り込み・並べ替え)を通した行モデル。commitRows で受けた行は deferFeed のときは
  //   すぐには渡し直さない(親がまだ描いていない = 同じ処理の中で続けて呼ばれた)。
  const setupView = (options: {
    rows?: Row[];
    keep?: (row: Row) => boolean;
    order?: (a: Row, b: Row) => number;
    selection?: FindScope | null;
    deferFeed?: boolean;
  }) => {
    let rows = options.rows ?? seed;
    let selection: GridSelection = toSelection(options.selection ?? null);
    const find = createFindController<Row>();
    const replace = createFindReplaceController<Row>();
    const commits: Row[][] = [];
    const onNavigate = vi.fn();
    const feed = () => {
      const order = rows.map((_, i) => i).filter((i) => options.keep?.(rows[i]!) ?? true);
      if (options.order) {
        order.sort((a, b) => options.order!(rows[a]!, rows[b]!));
      }
      const viewRows = rows;
      const rowModel: RowModel<Row> = {
        getRow: (i) => viewRows[order[i]!],
        getRowCount: () => order.length,
        getSourceIndex: (i) => order[i],
        getRowKey: (i) => viewRows[order[i]!]?.id ?? -1,
      };
      find.update({ enabled: true, rowModel, columns, caseSensitive: false, onNavigate, scope: replace.getSnapshot().scope });
      replace.update({
        enabled: true,
        find,
        rows,
        rowModel,
        columns,
        caseSensitive: false,
        readOnly: false,
        canEditCell: undefined,
        commitRows: (next) => {
          commits.push(next);
          rows = next;
          if (!options.deferFeed) {
            feed();
          }
        },
        getSelection: () => selection,
        viewRowCount: order.length,
        viewSignature: [],
      });
    };
    feed();
    replace.subscribe(feed);
    return {
      find,
      replace,
      commits,
      feed,
      rows: () => rows,
      select: (next: FindScope | null) => {
        selection = toSelection(next);
      },
    };
  };

  it('範囲は入れたときの行のキーで覚え、置換した行が絞り込みから外れても下の行を範囲に入れない', async () => {
    // 品名に「済」が入った行は絞り込みで隠れる。範囲は 1〜2 行目(id 1, 2)の品名。
    const t = setupView({ keep: (row) => !row.name.includes('済'), selection: { startRow: 0, endRow: 1, startCol: 0, endCol: 0 } });
    t.replace.open(true, '大阪');
    await flush();
    expect(t.replace.setScopeEnabled(true)).toBe(true);
    await flush();
    expect(t.find.getSnapshot().matches.map((m) => m.rowIndex)).toEqual([0]);
    expect(t.replace.replaceCurrent('済')).toEqual({ replaced: 1, skipped: 0 });
    await flush();
    // id 1 は隠れ、id 2 が 0 行目へ詰まる。範囲は id 2 の行だけ(id 3 の「大阪産」は範囲の外)。
    expect(t.replace.getSnapshot().scope).toMatchObject({ startRow: 0, endRow: 0, startCol: 0, endCol: 0 });
    expect(t.find.getSnapshot().matches).toHaveLength(0);
    expect(await t.replace.replaceAll('済')).toEqual({ replaced: 0, skipped: 0 });
    expect(t.rows()[2]?.name).toBe('大阪産 玉ねぎ');
  });

  it('範囲の行が続かなくなったら行の集まりで覚え、範囲の行が 1 つも残らなければ外す', async () => {
    const t = setupView({ keep: (row) => !row.name.includes('済'), selection: { startRow: 0, endRow: 2, startCol: 0, endCol: 0 } });
    t.replace.open(true, '北海道');
    await flush();
    t.replace.setScopeEnabled(true);
    await flush();
    // 2 行目(id 2)だけ隠すと、範囲は 0 行目と 1 行目(id 1, id 3)。続いたまま。
    expect(t.replace.replaceCurrent('済')).toEqual({ replaced: 1, skipped: 0 });
    await flush();
    expect(t.replace.getSnapshot().scope).toMatchObject({ startRow: 0, endRow: 1 });
    expect(t.replace.getSnapshot().scope?.rows).toBeUndefined();
  });

  it('並べ替えた表で、置換で行が動いても次の当たりを飛ばさない', async () => {
    // 品名の符号の順 = [id 2 北海道, id 1 大阪 た, id 4 大阪 豚, id 3 大阪産]。id 1 の品名を「ん たこ焼き」にすると先頭へ動く。
    const t = setupView({ order: (a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0) });
    t.replace.open(true, '大阪');
    await flush();
    const before = t.find.getSnapshot();
    expect(before.matches[before.currentIndex ?? -1]).toMatchObject({ rowIndex: 1, columnKey: 'name' });
    t.replace.setReplacement('ん');
    expect(t.replace.replaceCurrent()).toEqual({ replaced: 1, skipped: 0 });
    await flush();
    // 次は同じ行(id 1。今は 0 行目)の出荷元(前は 2 行目の id 4 へ飛んでいた)。
    const after = t.find.getSnapshot();
    expect(after.matches[after.currentIndex ?? -1]).toMatchObject({ rowIndex: 0, columnKey: 'origin' });
  });

  it('親がまだ描いていない間に続けて置換すると、前の置換の上に書く(前の置換を消さない)', async () => {
    const t = setupView({ deferFeed: true });
    t.replace.open(true, '大阪');
    await flush();
    t.replace.setReplacement('関西');
    expect(t.replace.replaceCurrent()).toEqual({ replaced: 1, skipped: 0 });
    // まだ描いていない(rows を渡し直していない)。カレントは置換したセルのまま → 次へ進めてから置換。
    expect(t.replace.replaceCurrent()).toEqual({ replaced: 1, skipped: 0 });
    expect(t.commits).toHaveLength(2);
    const last = t.commits[1]!;
    expect(last[0]).toMatchObject({ name: '関西 たこ焼き', origin: 'kansai' });
    t.feed();
    await flush();
    expect(t.rows()[0]).toMatchObject({ name: '関西 たこ焼き', origin: 'kansai' });
  });

  it('すべて置換の途中で範囲が外れたら(見え方が変わった)何も書かずにやめる', async () => {
    const t = setup({ selection: { startRow: 0, endRow: 1, startCol: 0, endCol: 1 } });
    t.replace.open(true, '大阪');
    await flush();
    t.replace.setScopeEnabled(true);
    const pending = t.replace.replaceAll('関西');
    t.replace.update({
      enabled: true,
      find: t.find,
      rows: t.rows(),
      rowModel: makeRowModel(t.rows()),
      columns,
      caseSensitive: false,
      readOnly: false,
      canEditCell: undefined,
      commitRows: (next) => {
        t.commits.push(next);
      },
      getSelection: () => null,
      viewRowCount: t.rows().length,
      viewSignature: ['sort-a'],
    });
    expect(await pending).toEqual({ replaced: 0, skipped: 0 });
    expect(t.commits).toHaveLength(0);
    expect(t.replace.getSnapshot()).toMatchObject({ scope: null, running: false });
  });

  it('すべて置換の間に行が変わり続けたら 3 回でやめて知らせる', async () => {
    const big: Row[] = Array.from({ length: 20000 }, (_, i) => ({ id: i, name: `大阪 ${i}`, origin: 'osaka', client: '', price: 0 }));
    const t = setupView({ rows: big });
    t.replace.open(true, '大阪');
    await flush();
    const timer = setInterval(() => {
      // 外から rows を差し替え続ける(中身は同じ)。
      t.replace.update({
        enabled: true,
        find: t.find,
        rows: [...big],
        rowModel: makeRowModel(big),
        columns,
        caseSensitive: false,
        readOnly: false,
        canEditCell: undefined,
        commitRows: () => {},
        getSelection: () => null,
        viewRowCount: big.length,
        viewSignature: [],
      });
    }, 0);
    try {
      expect(await t.replace.replaceAll('関西')).toEqual({ replaced: 0, skipped: 0 });
      expect(t.replace.getSnapshot().notice).toEqual({ kind: 'interrupted' });
      expect(t.commits).toHaveLength(0);
    } finally {
      clearInterval(timer);
    }
  });
});