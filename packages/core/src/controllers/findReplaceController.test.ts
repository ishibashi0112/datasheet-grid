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

const setup = (options?: { readOnlyAll?: boolean; selection?: FindScope | null; canEditCell?: (rowIndex: number) => boolean }) => {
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
});