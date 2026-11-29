import { describe, it, expect } from 'vitest';

import {
  GRID_STATE_VERSION,
  buildGridState,
  cloneColumnFilterValue,
  migrateGridState,
  isSameGridState,
  decideStateChangeEmit,
  extractColumnState,
  applyColumnState,
  migrateGridStatePatch,
  dropUnknownColumnKeys,
  resolveClosedColumnGroupsForState,
} from './gridState';
import { buildColumnGroupTree } from './columnGroups';
import type {
  ColumnFilterValue,
  GridColumn,
  GridColumnState,
  GridFilterState,
  GridSortState,
  ParsedNumberFilter,
} from '../model/gridTypes.unbound';

const emptyFilters = (): GridFilterState => ({
  globalText: '',
  columnFilters: {},
});

describe('cloneColumnFilterValue', () => {
  it('set: values 配列を複製する(複製の mutate は元へ波及しない)', () => {
    const original: ColumnFilterValue = { kind: 'set', values: ['a', 'b'] };
    const cloned = cloneColumnFilterValue(original);
    expect(cloned).toEqual(original);
    expect(cloned).not.toBe(original);
    if (cloned.kind === 'set') {
      expect(cloned.values).not.toBe(original.kind === 'set' ? original.values : undefined);
      cloned.values.push('c');
    }
    expect(original).toEqual({ kind: 'set', values: ['a', 'b'] });
  });

  it('number: parsed(入れ子)も複製する', () => {
    const original: ColumnFilterValue = {
      kind: 'number',
      raw: '>5',
      parsed: { mode: 'comparison', operator: '>', value: 5 },
    };
    const cloned = cloneColumnFilterValue(original);
    expect(cloned).toEqual(original);
    if (cloned.kind === 'number' && original.kind === 'number') {
      expect(cloned.parsed).not.toBe(original.parsed);
    }
  });

  it('number: parsed=null はそのまま', () => {
    const original: ColumnFilterValue = {
      kind: 'number',
      raw: 'foo',
      parsed: null,
    };
    const cloned = cloneColumnFilterValue(original);
    expect(cloned).toEqual(original);
    if (cloned.kind === 'number') {
      expect(cloned.parsed).toBeNull();
    }
  });

  // 追加(filter-ext B): numberSet は condition(入れ子)と set.values(配列)を複製します。
  it('numberSet: condition / set.values とも複製する', () => {
    const original: ColumnFilterValue = {
      kind: 'numberSet',
      condition: { mode: 'comparison', operator: '>=', value: 10 },
      set: { mode: 'exclude', values: ['12'] },
    };
    const cloned = cloneColumnFilterValue(original);
    expect(cloned).toEqual(original);
    if (cloned.kind === 'numberSet' && original.kind === 'numberSet') {
      expect(cloned.condition).not.toBe(original.condition);
      expect(cloned.set).not.toBe(original.set);
      expect(cloned.set?.values).not.toBe(original.set?.values);
    }
    // 片方 null もそのまま維持されます。
    const partial: ColumnFilterValue = {
      kind: 'numberSet',
      condition: null,
      set: { values: ['a'] },
    };
    expect(cloneColumnFilterValue(partial)).toEqual(partial);
  });

  it('text / date / select: 値は等価で別オブジェクト', () => {
    const text: ColumnFilterValue = { kind: 'text', value: 'abc' };
    const date: ColumnFilterValue = { kind: 'date', value: '2024' };
    const select: ColumnFilterValue = { kind: 'select', value: 'X' };
    expect(cloneColumnFilterValue(text)).toEqual(text);
    expect(cloneColumnFilterValue(text)).not.toBe(text);
    expect(cloneColumnFilterValue(date)).toEqual(date);
    expect(cloneColumnFilterValue(select)).toEqual(select);
  });

  it('custom: value(unknown)は参照共有のまま', () => {
    const nested = { deep: 1 };
    const original: ColumnFilterValue = { kind: 'custom', value: nested };
    const cloned = cloneColumnFilterValue(original);
    expect(cloned).toEqual(original);
    if (cloned.kind === 'custom') {
      // value は深いコピーをしない契約なので同一参照。
      expect(cloned.value).toBe(nested);
    }
  });
});

describe('buildGridState', () => {
  it('version を現行スキーマ番号で焼く', () => {
    const state = buildGridState({}, emptyFilters(), []);
    expect(state.version).toBe(GRID_STATE_VERSION);
  });

  it('columnWidths を複製する(返り値の mutate は元へ波及しない)', () => {
    const widths = { a: 100, b: 200 };
    const state = buildGridState(widths, emptyFilters(), []);
    expect(state.columnWidths).toEqual(widths);
    expect(state.columnWidths).not.toBe(widths);
    state.columnWidths.a = 999;
    expect(widths.a).toBe(100);
  });

  it('filters を複製する(globalText / columnFilters / 値まで切り離す)', () => {
    const filters: GridFilterState = {
      globalText: 'q',
      columnFilters: {
        s: { kind: 'set', values: ['x'] },
        t: { kind: 'text', value: 'abc' },
      },
    };
    const state = buildGridState({}, filters, []);
    expect(state.filters).toEqual(filters);
    expect(state.filters).not.toBe(filters);
    expect(state.filters.columnFilters).not.toBe(filters.columnFilters);
    expect(state.filters.columnFilters.s).not.toBe(filters.columnFilters.s);
    // 返り値の値を mutate しても元へ波及しない。
    const cloned = state.filters.columnFilters.s;
    if (cloned.kind === 'set') {
      cloned.values.push('y');
    }
    expect(filters.columnFilters.s).toEqual({ kind: 'set', values: ['x'] });
  });

  it('sort エントリを複製する', () => {
    const sort: GridSortState = [{ columnKey: 'a', direction: 'asc' }];
    const state = buildGridState({}, emptyFilters(), sort);
    expect(state.sort).toEqual(sort);
    expect(state.sort).not.toBe(sort);
    expect(state.sort[0]).not.toBe(sort[0]);
  });

  it('version を明示指定できる', () => {
    const state = buildGridState({}, emptyFilters(), [], [], 7);
    expect(state.version).toBe(7);
  });

  it('追加(v2): columns(列メタ)を複製して含める', () => {
    const columns: GridColumnState[] = [
      { key: 'a', visible: false },
      { key: 'b', pinned: 'left' },
    ];
    const state = buildGridState({}, emptyFilters(), [], columns);
    expect(state.columns).toEqual(columns);
    expect(state.columns).not.toBe(columns);
    expect(state.columns?.[0]).not.toBe(columns[0]);
    // 返り値の mutate は元へ波及しない。
    state.columns?.push({ key: 'c' });
    expect(columns).toHaveLength(2);
  });

  it('追加(v2): columns 省略時は空配列', () => {
    const state = buildGridState({}, emptyFilters(), []);
    expect(state.columns).toEqual([]);
  });
  it('buildGridState の出力を round-trip できる', () => {
    const filters: GridFilterState = {
      globalText: 'q',
      columnFilters: {
        s: { kind: 'set', values: ['x', 'y'] },
        n: { kind: 'number', raw: '>5', parsed: { mode: 'comparison', operator: '>', value: 5 } },
      },
    };
    const sort: GridSortState = [
      { columnKey: 'a', direction: 'asc' },
      { columnKey: 'b', direction: 'desc' },
    ];
    const built = buildGridState({ a: 120 }, filters, sort);
    const migrated = migrateGridState(built);
    expect(migrated).toEqual(built);
  });

  it('非オブジェクト入力は空状態(現行 version)へ畳む', () => {
    const expected = {
      version: GRID_STATE_VERSION,
      columnWidths: {},
      filters: { globalText: '', columnFilters: {} },
      sort: [],
    };
    expect(migrateGridState(null)).toEqual(expected);
    expect(migrateGridState(undefined)).toEqual(expected);
    expect(migrateGridState('nope')).toEqual(expected);
    expect(migrateGridState(42)).toEqual(expected);
  });

  it('columnWidths は有限数値のみ採用する', () => {
    const migrated = migrateGridState({
      columnWidths: { a: 100, b: 'x', c: NaN, d: Infinity, e: 50 },
    });
    expect(migrated.columnWidths).toEqual({ a: 100, e: 50 });
    // 追加(audit L-17): 負の幅は捨て、0 は採用する(minWidth: 0 の列を縮めた幅として往復しうる)。
    expect(migrateGridState({ columnWidths: { a: 0, b: -50 } }).columnWidths).toEqual({ a: 0 });
  });

  it('filters: globalText 非 string は空に、columnFilters は kind 必須', () => {
    const migrated = migrateGridState({
      filters: {
        globalText: 123,
        columnFilters: {
          ok: { kind: 'text', value: 'abc' },
          noKind: { value: 'abc' },
          notObj: 'abc',
        },
      },
    });
    expect(migrated.filters.globalText).toBe('');
    expect(Object.keys(migrated.filters.columnFilters)).toEqual(['ok']);
    expect(migrated.filters.columnFilters.ok).toEqual({ kind: 'text', value: 'abc' });
  });

  // 追加(1.0 前の最終チェック FC-06): 絞り込みが読むフィールドの型まで見て、壊れた値は捨てる(グリッドを落とさない)。
  it('filters: kind ごとの形が壊れた値は捨て、正しい値はそのまま採用する', () => {
    const valid = {
      text: { kind: 'text', value: 'abc' },
      date: { kind: 'date', value: '2026-11-05' },
      select: { kind: 'select', value: 'x' },
      set: { kind: 'set', mode: 'exclude', values: ['a', ''] },
      number: { kind: 'number', raw: '>= 3', parsed: { mode: 'comparison', operator: '>=', value: 3 } },
      numberRange: { kind: 'number', raw: '1..2', parsed: { mode: 'range', min: 1, max: 2 } },
      numberBlank: { kind: 'number', raw: '', parsed: null },
      numberSet: { kind: 'numberSet', condition: { mode: 'blank' }, set: { values: ['1'] } },
      textSet: { kind: 'textSet', condition: { mode: 'contains', value: 'a' }, set: null },
      dateSet: { kind: 'dateSet', condition: { mode: 'preset', preset: 'today' }, set: null },
      dateRange: { kind: 'dateSet', condition: { mode: 'range', from: '2026-01-01', to: '2026-02-01' }, set: null },
      custom: { kind: 'custom', value: { anything: 1 } },
    };
    const broken = {
      textNoValue: { kind: 'text' },
      textNumber: { kind: 'text', value: 5 },
      dateNull: { kind: 'date', value: null },
      selectNoValue: { kind: 'select' },
      setNumbers: { kind: 'set', values: [1, 2] },
      setMode: { kind: 'set', mode: 'only', values: ['a'] },
      numberNoRaw: { kind: 'number', parsed: null },
      numberBadOperator: { kind: 'number', raw: 'x', parsed: { mode: 'comparison', operator: '~', value: 1 } },
      numberNaN: { kind: 'number', raw: 'x', parsed: { mode: 'comparison', operator: '>', value: 'x' } },
      numberRangeBad: { kind: 'number', raw: 'x', parsed: { mode: 'range', min: 1 } },
      numberUnknownMode: { kind: 'number', raw: 'x', parsed: { mode: 'between' } },
      textSetBadCondition: { kind: 'textSet', condition: { mode: 'contains' }, set: null },
      dateSetBadCondition: { kind: 'dateSet', condition: { mode: 'range', from: 1, to: 2 }, set: null },
      numberSetBadSet: { kind: 'numberSet', condition: null, set: { values: [1] } },
    };
    const migrated = migrateGridState({ filters: { globalText: '', columnFilters: { ...valid, ...broken } } });
    expect(Object.keys(migrated.filters.columnFilters).sort()).toEqual(Object.keys(valid).sort());
    expect(migrated.filters.columnFilters.number).toEqual(valid.number);
  });

  it('filters 欠損 / columnFilters 非オブジェクトは既定へ', () => {
    expect(migrateGridState({}).filters).toEqual({ globalText: '', columnFilters: {} });
    expect(
      migrateGridState({ filters: { columnFilters: 5 } }).filters,
    ).toEqual({ globalText: '', columnFilters: {} });
  });

  it('sort: 配列以外は []、無効エントリは捨てる', () => {
    expect(migrateGridState({ sort: 'x' }).sort).toEqual([]);
    const migrated = migrateGridState({
      sort: [
        { columnKey: 'a', direction: 'asc' },
        { columnKey: 'b', direction: 'sideways' },
        { direction: 'asc' },
        { columnKey: 'c', direction: 'desc' },
        null,
      ],
    });
    expect(migrated.sort).toEqual([
      { columnKey: 'a', direction: 'asc' },
      { columnKey: 'c', direction: 'desc' },
    ]);
  });

  it('version は入力値に関わらず現行へ揃える', () => {
    expect(migrateGridState({ version: 999 }).version).toBe(GRID_STATE_VERSION);
  });

  it('返り値は入力と参照を共有しない(入力 mutate は出力へ波及しない)', () => {
    const input = {
      version: 1,
      columnWidths: { a: 100 },
      filters: { globalText: 'q', columnFilters: { s: { kind: 'set', values: ['x'] } } },
      sort: [{ columnKey: 'a', direction: 'asc' }],
    };
    const migrated = migrateGridState(input);
    // 入力側を書き換える。
    input.columnWidths.a = 999;
    (input.filters.columnFilters.s as { values: string[] }).values.push('y');
    input.sort.push({ columnKey: 'z', direction: 'desc' });
    expect(migrated.columnWidths).toEqual({ a: 100 });
    expect(migrated.filters.columnFilters.s).toEqual({ kind: 'set', values: ['x'] });
    expect(migrated.sort).toEqual([{ columnKey: 'a', direction: 'asc' }]);
  });

  it('追加(v2): columns 無し(v1 保存値)は undefined になる(後方互換)', () => {
    const migrated = migrateGridState({
      version: 1,
      columnWidths: { a: 100 },
      filters: { globalText: '', columnFilters: {} },
      sort: [],
    });
    expect(migrated.columns).toBeUndefined();
  });

  it('追加(v2): columns を正規化する(key 必須・visible は boolean のみ・pinned は left/right のみ)', () => {
    const migrated = migrateGridState({
      version: 2,
      columnWidths: {},
      filters: { globalText: '', columnFilters: {} },
      sort: [],
      columns: [
        { key: 'a', visible: false, pinned: 'left' },
        { key: 'b', visible: 'yes', pinned: 'middle' }, // visible/pinned 不正 → 当該フィールドは省略
        { key: 'c' },
        { visible: true }, // key 無し → drop
        'broken', // オブジェクトでない → drop
      ],
    });
    expect(migrated.columns).toEqual([
      { key: 'a', visible: false, pinned: 'left' },
      { key: 'b' },
      { key: 'c' },
    ]);
  });

  it('追加(v2): columns が配列でない(string 等)は undefined・空配列 / 全無効は空配列を保持', () => {
    // 配列でない → undefined(列メタ未適用)。
    expect(
      migrateGridState({ version: 2, columns: 'x' }).columns,
    ).toBeUndefined();
    // 空配列 → 空配列(present だが列メタ無し。buildGridState 出力との往復一致のため潰さない)。
    expect(migrateGridState({ version: 2, columns: [] }).columns).toEqual([]);
    // 全無効エントリ → フィルター後の空配列(配列ではあるので [] を返す)。
    expect(
      migrateGridState({ version: 2, columns: [{ noKey: 1 }, 42] }).columns,
    ).toEqual([]);
  });

  // 追加(段階 2 の確かめ直し S-N2): 手で書いた / 壊れた保存値で同じ key が 2 回あると、applyState / restoreColumnsFromState が
  //   その列を二重に返し、見出しも本体も同じ列が 2 列並んでいた(React の key 重複の警告も出る)。最初の 1 つだけ使う。
  it('columns に同じ key が重なっていたら最初の 1 つだけ使う', () => {
    const migrated = migrateGridState({
      version: 2,
      columns: [
        { key: 'qty' },
        { key: 'name', pinned: 'left' },
        { key: 'qty', visible: false },
        { key: 'date' },
      ],
    });
    expect(migrated.columns).toEqual([{ key: 'qty' }, { key: 'name', pinned: 'left' }, { key: 'date' }]);
  });

  it('追加(v2): columns の返り値は入力と参照を共有しない', () => {
    const input = {
      version: 2,
      columns: [{ key: 'a', visible: false }],
    };
    const migrated = migrateGridState(input);
    input.columns[0].visible = true;
    expect(migrated.columns).toEqual([{ key: 'a', visible: false }]);
  });
});
// テスト用: GridState を手早く組み立てるヘルパ(columnWidths / columnFilters / sort / globalText)。
const st = (
  columnWidths: Record<string, number> = {},
  columnFilters: Record<string, ColumnFilterValue> = {},
  sort: GridSortState = [],
  globalText = '',
) => buildGridState(columnWidths, { globalText, columnFilters }, sort);

describe('isSameGridState', () => {
  it('同一内容は true', () => {
    expect(isSameGridState(st({ a: 100 }), st({ a: 100 }))).toBe(true);
  });

  it('version 違いは false', () => {
    const a = buildGridState({}, emptyFilters(), [], [], 1);
    const b = buildGridState({}, emptyFilters(), [], [], 2);
    expect(isSameGridState(a, b)).toBe(false);
  });

  it('columnWidths: 値違い / キー集合違いは false', () => {
    expect(isSameGridState(st({ a: 100 }), st({ a: 120 }))).toBe(false);
    expect(isSameGridState(st({ a: 100 }), st({ a: 100, b: 50 }))).toBe(false);
    expect(isSameGridState(st({ a: 100 }), st({ b: 100 }))).toBe(false);
  });

  it('globalText 違いは false', () => {
    expect(isSameGridState(st({}, {}, [], 'x'), st({}, {}, [], 'y'))).toBe(false);
  });

  it('set フィルター: values / mode を比較', () => {
    expect(
      isSameGridState(
        st({}, { c: { kind: 'set', values: ['a', 'b'] } }),
        st({}, { c: { kind: 'set', values: ['a', 'b'] } }),
      ),
    ).toBe(true);
    expect(
      isSameGridState(
        st({}, { c: { kind: 'set', values: ['a'] } }),
        st({}, { c: { kind: 'set', values: ['a', 'b'] } }),
      ),
    ).toBe(false);
    // mode 既定(include)vs 明示 include は等価。
    expect(
      isSameGridState(
        st({}, { c: { kind: 'set', values: ['a'] } }),
        st({}, { c: { kind: 'set', mode: 'include', values: ['a'] } }),
      ),
    ).toBe(true);
    // include vs exclude は不等。
    expect(
      isSameGridState(
        st({}, { c: { kind: 'set', mode: 'include', values: ['a'] } }),
        st({}, { c: { kind: 'set', mode: 'exclude', values: ['a'] } }),
      ),
    ).toBe(false);
  });

  it('number フィルター: raw / parsed を比較', () => {
    const mk = (
      raw: string,
      parsed: ParsedNumberFilter | null,
    ): ColumnFilterValue => ({ kind: 'number', raw, parsed });
    expect(
      isSameGridState(
        st({}, { n: mk('>5', { mode: 'comparison', operator: '>', value: 5 }) }),
        st({}, { n: mk('>5', { mode: 'comparison', operator: '>', value: 5 }) }),
      ),
    ).toBe(true);
    expect(
      isSameGridState(
        st({}, { n: mk('>5', { mode: 'comparison', operator: '>', value: 5 }) }),
        st({}, { n: mk('>6', { mode: 'comparison', operator: '>', value: 6 }) }),
      ),
    ).toBe(false);
    // parsed null vs 非 null は不等。
    expect(
      isSameGridState(
        st({}, { n: mk('foo', null) }),
        st({}, { n: mk('foo', { mode: 'comparison', operator: '=', value: 0 }) }),
      ),
    ).toBe(false);
    // range の中身違い。
    expect(
      isSameGridState(
        st({}, { n: mk('1-5', { mode: 'range', min: 1, max: 5 }) }),
        st({}, { n: mk('1-5', { mode: 'range', min: 1, max: 9 }) }),
      ),
    ).toBe(false);
    // 追加(filter-ext A): blank / notBlank は mode 一致のみで等価判定。
    expect(
      isSameGridState(
        st({}, { n: mk('(空白)', { mode: 'blank' }) }),
        st({}, { n: mk('(空白)', { mode: 'blank' }) }),
      ),
    ).toBe(true);
    expect(
      isSameGridState(
        st({}, { n: mk('x', { mode: 'blank' }) }),
        st({}, { n: mk('x', { mode: 'notBlank' }) }),
      ),
    ).toBe(false);
  });

  // 追加(filter-ext B): numberSet は condition + set(mode / values)の構造比較。
  it('numberSet フィルター: condition / set を比較', () => {
    const mkNs = (
      condition: ParsedNumberFilter | null,
      set: { mode?: 'include' | 'exclude'; values: string[] } | null,
    ): ColumnFilterValue => ({ kind: 'numberSet', condition, set });
    const gte10 = { mode: 'comparison', operator: '>=', value: 10 } as const;
    expect(
      isSameGridState(
        st({}, { n: mkNs(gte10, { mode: 'exclude', values: ['12'] }) }),
        st({}, { n: mkNs({ ...gte10 }, { mode: 'exclude', values: ['12'] }) }),
      ),
    ).toBe(true);
    // condition 違い / set values 違い / null と非 null。
    expect(
      isSameGridState(
        st({}, { n: mkNs(gte10, null) }),
        st({}, { n: mkNs({ ...gte10, value: 20 }, null) }),
      ),
    ).toBe(false);
    expect(
      isSameGridState(
        st({}, { n: mkNs(gte10, { values: ['12'] }) }),
        st({}, { n: mkNs(gte10, { values: ['12', '20'] }) }),
      ),
    ).toBe(false);
    expect(
      isSameGridState(
        st({}, { n: mkNs(gte10, null) }),
        st({}, { n: mkNs(gte10, { values: [] }) }),
      ),
    ).toBe(false);
    // set の mode 既定(include)と明示 include は等価。
    expect(
      isSameGridState(
        st({}, { n: mkNs(null, { values: ['a'] }) }),
        st({}, { n: mkNs(null, { mode: 'include', values: ['a'] }) }),
      ),
    ).toBe(true);
  });

  // 追加(filter-ext D): dateSet は condition(preset 含む)+ set の構造比較。
  it('dateSet フィルター: condition(preset / range)を比較', () => {
    const mkDs = (
      condition:
        | { mode: 'preset'; preset: 'today' | 'thisMonth' | 'last30days' }
        | { mode: 'range'; from: string; to: string }
        | null,
    ): ColumnFilterValue => ({ kind: 'dateSet', condition, set: null });
    expect(
      isSameGridState(
        st({}, { d: mkDs({ mode: 'preset', preset: 'today' }) }),
        st({}, { d: mkDs({ mode: 'preset', preset: 'today' }) }),
      ),
    ).toBe(true);
    expect(
      isSameGridState(
        st({}, { d: mkDs({ mode: 'preset', preset: 'today' }) }),
        st({}, { d: mkDs({ mode: 'preset', preset: 'thisMonth' }) }),
      ),
    ).toBe(false);
    expect(
      isSameGridState(
        st({}, { d: mkDs({ mode: 'range', from: '2026-01-01', to: '2026-02-01' }) }),
        st({}, { d: mkDs({ mode: 'range', from: '2026-01-01', to: '2026-03-01' }) }),
      ),
    ).toBe(false);
  });

  // 追加(filter-ext C): textSet も condition + set の構造比較(clone は numberSet と同型)。
  it('textSet フィルター: condition / set を比較', () => {
    const mkTs = (
      condition: { mode: 'contains'; value: string } | null,
      set: { values: string[] } | null,
    ): ColumnFilterValue => ({ kind: 'textSet', condition, set });
    expect(
      isSameGridState(
        st({}, { t: mkTs({ mode: 'contains', value: 'x' }, { values: ['a'] }) }),
        st({}, { t: mkTs({ mode: 'contains', value: 'x' }, { values: ['a'] }) }),
      ),
    ).toBe(true);
    expect(
      isSameGridState(
        st({}, { t: mkTs({ mode: 'contains', value: 'x' }, null) }),
        st({}, { t: mkTs({ mode: 'contains', value: 'y' }, null) }),
      ),
    ).toBe(false);
    // 同キーで kind 違い(numberSet vs textSet)は不等。
    expect(
      isSameGridState(
        st({}, { t: mkTs(null, { values: ['a'] }) }),
        st({}, { t: { kind: 'numberSet', condition: null, set: { values: ['a'] } } }),
      ),
    ).toBe(false);
  });

  it('text/date/select: value を比較、同キー kind 違いは false', () => {
    expect(
      isSameGridState(
        st({}, { t: { kind: 'text', value: 'x' } }),
        st({}, { t: { kind: 'text', value: 'x' } }),
      ),
    ).toBe(true);
    expect(
      isSameGridState(
        st({}, { t: { kind: 'text', value: 'x' } }),
        st({}, { t: { kind: 'text', value: 'y' } }),
      ),
    ).toBe(false);
    expect(
      isSameGridState(
        st({}, { t: { kind: 'text', value: 'x' } }),
        st({}, { t: { kind: 'select', value: 'x' } }),
      ),
    ).toBe(false);
  });

  it('custom: value 参照同一なら true、別参照なら false', () => {
    const shared = { deep: 1 };
    expect(
      isSameGridState(
        st({}, { c: { kind: 'custom', value: shared } }),
        st({}, { c: { kind: 'custom', value: shared } }),
      ),
    ).toBe(true);
    expect(
      isSameGridState(
        st({}, { c: { kind: 'custom', value: { deep: 1 } } }),
        st({}, { c: { kind: 'custom', value: { deep: 1 } } }),
      ),
    ).toBe(false);
  });

  it('columnFilters のキー集合違いは false', () => {
    expect(
      isSameGridState(
        st({}, { a: { kind: 'text', value: 'x' } }),
        st({}, {
          a: { kind: 'text', value: 'x' },
          b: { kind: 'text', value: 'y' },
        }),
      ),
    ).toBe(false);
  });

  it('sort: 長さ / 順序 / direction を比較', () => {
    expect(
      isSameGridState(
        st({}, {}, [{ columnKey: 'a', direction: 'asc' }]),
        st({}, {}, [{ columnKey: 'a', direction: 'asc' }]),
      ),
    ).toBe(true);
    expect(
      isSameGridState(
        st({}, {}, [{ columnKey: 'a', direction: 'asc' }]),
        st({}, {}, [{ columnKey: 'a', direction: 'desc' }]),
      ),
    ).toBe(false);
    expect(
      isSameGridState(
        st({}, {}, [
          { columnKey: 'a', direction: 'asc' },
          { columnKey: 'b', direction: 'asc' },
        ]),
        st({}, {}, [
          { columnKey: 'b', direction: 'asc' },
          { columnKey: 'a', direction: 'asc' },
        ]),
      ),
    ).toBe(false);
    expect(
      isSameGridState(
        st({}, {}, [{ columnKey: 'a', direction: 'asc' }]),
        st({}, {}, []),
      ),
    ).toBe(false);
  });

  it('追加(v2): columns 順序違いは false', () => {
    const a = buildGridState({}, emptyFilters(), [], [{ key: 'a' }, { key: 'b' }]);
    const b = buildGridState({}, emptyFilters(), [], [{ key: 'b' }, { key: 'a' }]);
    expect(isSameGridState(a, b)).toBe(false);
  });

  it('追加(v2): columns の visible / pinned 違いは false', () => {
    const base = (cols: GridColumnState[]) =>
      buildGridState({}, emptyFilters(), [], cols);
    expect(
      isSameGridState(
        base([{ key: 'a', visible: false }]),
        base([{ key: 'a', visible: true }]),
      ),
    ).toBe(false);
    expect(
      isSameGridState(
        base([{ key: 'a', pinned: 'left' }]),
        base([{ key: 'a', pinned: 'right' }]),
      ),
    ).toBe(false);
  });

  it('追加(v2): columns 同一(順序 + visible + pinned 一致)は別配列でも true', () => {
    const cols: GridColumnState[] = [
      { key: 'a', visible: false },
      { key: 'b', pinned: 'left' },
    ];
    const a = buildGridState({}, emptyFilters(), [], cols.map((c) => ({ ...c })));
    const b = buildGridState({}, emptyFilters(), [], cols.map((c) => ({ ...c })));
    expect(isSameGridState(a, b)).toBe(true);
  });

  it('追加(v2): columns 未指定(undefined・v1 migrate)と空配列(buildGridState)は不等', () => {
    const v1 = migrateGridState({
      version: 1,
      columnWidths: {},
      filters: { globalText: '', columnFilters: {} },
      sort: [],
    });
    const built = buildGridState({}, emptyFilters(), []); // columns: []
    expect(v1.columns).toBeUndefined();
    expect(built.columns).toEqual([]);
    expect(isSameGridState(v1, built)).toBe(false);
  });
});

describe('decideStateChangeEmit', () => {
  const A = st({ a: 100 });
  const B = st({ a: 200 });

  it('ドラッグ中は発火せず lastEmitted を据え置く(prevLast を返す)', () => {
    const d = decideStateChangeEmit(A, B, true);
    expect(d.emit).toBe(false);
    expect(d.nextLast).toBe(A);
  });

  it('ドラッグ中は current が prevLast と異なっても保留(中間幅を通知しない)', () => {
    const d = decideStateChangeEmit(A, st({ a: 150 }), true);
    expect(d.emit).toBe(false);
    expect(d.nextLast).toBe(A);
  });

  it('初回(prevLast=null)は発火せず current を記録', () => {
    const d = decideStateChangeEmit(null, A, false);
    expect(d.emit).toBe(false);
    expect(d.nextLast).toBe(A);
  });

  it('前回と同値なら発火せず current を記録', () => {
    const same = st({ a: 100 });
    const d = decideStateChangeEmit(A, same, false);
    expect(d.emit).toBe(false);
    expect(d.nextLast).toBe(same);
  });

  it('変化あり(非ドラッグ)は発火し current を記録', () => {
    const d = decideStateChangeEmit(A, B, false);
    expect(d.emit).toBe(true);
    expect(d.nextLast).toBe(B);
  });
});

// テスト用: GridColumn を手早く生成します(width 既定 100。visible / pinned / flex / 非シリアライズ
//   項目を opts で上書き。key / width は確定値で常に上書きします)。
type TestRow = { id: number };
const col = (
  key: string,
  opts: Partial<GridColumn<TestRow>> = {},
): GridColumn<TestRow> => ({
  ...opts,
  key,
  width: opts.width ?? 100,
});

describe('extractColumnState (追加 v2)', () => {
  it('key / visible / pinned を配列順で抽出する', () => {
    const result = extractColumnState([
      col('a', { visible: false }),
      col('b', { pinned: 'left' }),
      col('c'),
    ]);
    expect(result).toEqual([
      { key: 'a', visible: false },
      { key: 'b', pinned: 'left' },
      { key: 'c' },
    ]);
  });

  it('visible / pinned 未指定のフィールドは省略する(JSON 往復後の形と一致)', () => {
    const [entry] = extractColumnState([col('a')]);
    expect(entry).toEqual({ key: 'a' });
    expect('visible' in entry).toBe(false);
    expect('pinned' in entry).toBe(false);
  });

  it('flex / width は含めない', () => {
    const [entry] = extractColumnState([col('a', { flex: 2, width: 250 })]);
    expect(entry).toEqual({ key: 'a' });
  });
});

describe('applyColumnState (追加 v2)', () => {
  it('保存 key 順に並べ替える(reorder の復元)', () => {
    const current = [col('a'), col('b'), col('c')];
    const result = applyColumnState(
      current,
      [{ key: 'c' }, { key: 'a' }, { key: 'b' }],
      {},
    );
    expect(result.map((c) => c.key)).toEqual(['c', 'a', 'b']);
  });

  it('visible / pinned を適用し、pane 連結正規化する(left→center→right)', () => {
    const current = [col('a'), col('b'), col('c')];
    const result = applyColumnState(
      current,
      [
        { key: 'a', pinned: 'right' },
        { key: 'b' },
        { key: 'c', pinned: 'left' },
      ],
      {},
    );
    // reorderColumnsByPane: left=[c], center=[b], right=[a]
    expect(result.map((c) => c.key)).toEqual(['c', 'b', 'a']);
    expect(result.find((c) => c.key === 'a')?.pinned).toBe('right');
    expect(result.find((c) => c.key === 'c')?.pinned).toBe('left');
    expect(result.find((c) => c.key === 'b')?.pinned).toBeUndefined();
  });

  it('visible=undefined / pinned=undefined も反映する(既定へ戻す)', () => {
    const current = [col('a', { visible: false, pinned: 'left' })];
    const result = applyColumnState(current, [{ key: 'a' }], {});
    expect(result[0].visible).toBeUndefined();
    expect(result[0].pinned).toBeUndefined();
  });

  it('savedWidths を column.width へ焼き込む(非 flex)', () => {
    const current = [col('a', { width: 100 }), col('b', { width: 200 })];
    const result = applyColumnState(current, [{ key: 'a' }, { key: 'b' }], {
      a: 150,
    });
    expect(result.find((c) => c.key === 'a')?.width).toBe(150);
    expect(result.find((c) => c.key === 'b')?.width).toBe(200);
  });

  it('保存にあって現 columns に無い key は drop', () => {
    const current = [col('a'), col('b')];
    const result = applyColumnState(
      current,
      [{ key: 'a' }, { key: 'x' }, { key: 'b' }],
      {},
    );
    expect(result.map((c) => c.key)).toEqual(['a', 'b']);
  });

  it('現 columns にあって保存に無い key は末尾へ追加(相対順を保持)', () => {
    const current = [col('a'), col('b'), col('c')];
    const result = applyColumnState(current, [{ key: 'c' }, { key: 'a' }], {});
    // saved 順 [c, a] の後ろへ未保存の b を追加。
    expect(result.map((c) => c.key)).toEqual(['c', 'a', 'b']);
  });

  it('render fn / title / flex など非シリアライズ項目を引き継ぐ', () => {
    const renderCell = () => null;
    const current = [col('a', { title: 'A', flex: 3, renderCell, visible: true })];
    const result = applyColumnState(current, [{ key: 'a', visible: false }], {});
    expect(result[0].title).toBe('A');
    expect(result[0].flex).toBe(3);
    expect(result[0].renderCell).toBe(renderCell);
    expect(result[0].visible).toBe(false); // 保存値で上書き
  });

  it('変更不要な列(meta 無し + 保存幅無し)は要素参照を保持する', () => {
    const a = col('a');
    const result = applyColumnState([a], [], {});
    // 保存メタ空 → a は新規列扱いで末尾追加。meta 無し + 幅無しなので同一要素参照。
    expect(result[0]).toBe(a);
  });
});

// 追加(audit L-09): 壊れた / 未知の列フィルター値に耐える(捨てる。throw も undefined 格納もしない)。
describe('migrateGridState: 列フィルター値の防御', () => {
  const migrate = (columnFilters: Record<string, unknown>) =>
    migrateGridState({ version: 2, columnWidths: {}, filters: { globalText: '', columnFilters }, sort: [] });

  it('未知の kind は捨て、以後の buildGridState が throw しない', () => {
    const migrated = migrate({ a: { kind: 'futureKind', value: 1 }, b: { kind: 'text', value: 'x' } });
    expect(Object.keys(migrated.filters.columnFilters)).toEqual(['b']);
    expect(() => buildGridState({}, migrated.filters, [], [])).not.toThrow();
  });

  it('values / set.values が配列でない set 系は捨てる', () => {
    const migrated = migrate({
      a: { kind: 'set' },
      b: { kind: 'set', values: 'A' },
      c: { kind: 'numberSet', condition: null, set: {} },
      d: { kind: 'numberSet', condition: null, set: { values: ['1'] } },
      e: { kind: 'set', values: ['A'], mode: 'exclude' },
    });
    expect(Object.keys(migrated.filters.columnFilters).sort()).toEqual(['d', 'e']);
    expect(migrated.filters.columnFilters.e).toEqual({ kind: 'set', values: ['A'], mode: 'exclude' });
  });

  it('kind が無い / オブジェクトでない値は捨てる', () => {
    const migrated = migrate({ a: { foo: 1 }, b: null, c: 'text', d: 5 });
    expect(migrated.filters.columnFilters).toEqual({});
  });
});

// 追加(dogfood DU-06 / DF-04): applyState の部分形と、今の列定義に無い列のキーを捨てる処理です。
describe('migrateGridStatePatch(DU-06)', () => {
  it('渡したスライスだけを持つ(渡さないスライスは undefined = 今のまま)', () => {
    expect(migrateGridStatePatch({ sort: [{ columnKey: 'a', direction: 'asc' }] })).toEqual({
      sort: [{ columnKey: 'a', direction: 'asc' }],
    });
    expect(migrateGridStatePatch({})).toEqual({});
    expect(migrateGridStatePatch(null)).toEqual({});
  });

  it('filters は globalText / columnFilters を別々に見る', () => {
    expect(migrateGridStatePatch({ filters: { globalText: 'x' } })).toEqual({ filters: { globalText: 'x' } });
    expect(
      migrateGridStatePatch({ filters: { columnFilters: { a: { kind: 'text', value: 'v' } } } }),
    ).toEqual({ filters: { columnFilters: { a: { kind: 'text', value: 'v' } } } });
    // 空のオブジェクトは何も変えない。
    expect(migrateGridStatePatch({ filters: {} })).toEqual({});
  });

  it('null など「渡したが形が違う」ものは既定へ戻す(従来どおり)', () => {
    expect(migrateGridStatePatch({ filters: null, sort: null, columnWidths: null })).toEqual({
      columnWidths: {},
      filters: { globalText: '', columnFilters: {} },
      sort: [],
    });
    expect(migrateGridStatePatch({ filters: { globalText: 3, columnFilters: 'x' } })).toEqual({
      filters: { globalText: '', columnFilters: {} },
    });
  });

  it('getState() の値(全スライス)はすべて持つ', () => {
    const full = buildGridState({ a: 100 }, { globalText: 'g', columnFilters: {} }, [], [{ key: 'a' }]);
    expect(migrateGridStatePatch(full)).toEqual({
      columnWidths: { a: 100 },
      filters: { globalText: 'g', columnFilters: {} },
      sort: [],
      columns: [{ key: 'a' }],
    });
  });
});

describe('dropUnknownColumnKeys(DF-04)', () => {
  const known = new Set(['a', 'b']);
  it('無い列の幅 / 列フィルター / ソートを捨て、捨てたキーを返す', () => {
    const result = dropUnknownColumnKeys(
      {
        columnWidths: { a: 100, gone: 50 },
        filters: { globalText: 'g', columnFilters: { gone: { kind: 'text', value: 'x' }, b: { kind: 'text', value: 'y' } } },
        sort: [
          { columnKey: 'gone', direction: 'asc' },
          { columnKey: 'old', direction: 'desc' },
          { columnKey: 'a', direction: 'asc' },
        ],
        columns: [{ key: 'gone' }, { key: 'a' }],
      },
      known,
    );
    expect(result.patch).toEqual({
      columnWidths: { a: 100 },
      filters: { globalText: 'g', columnFilters: { b: { kind: 'text', value: 'y' } } },
      sort: [{ columnKey: 'a', direction: 'asc' }],
      // 列メタは applyColumnState が無い列を捨てるので、ここでは触らない。
      columns: [{ key: 'gone' }, { key: 'a' }],
    });
    expect(result.dropped).toEqual(['gone', 'old']);
  });

  it('渡していないスライスは足さない', () => {
    expect(dropUnknownColumnKeys({ filters: { globalText: 'g' } }, known)).toEqual({
      patch: { filters: { globalText: 'g' } },
      dropped: [],
    });
  });
});
// 追加(1.2.0 / 2026-11-09 実アプリの総点検 H-04): includeGroupingInState のときの列の rowGroup と折りたたんだグループ。
describe('行グルーピングの状態(H-04)', () => {
  const columns: GridColumn<unknown>[] = [
    { key: 'dept', title: '部署', width: 80, rowGroup: true },
    { key: 'team', title: 'チーム', width: 80, rowGroup: false },
    { key: 'name', title: '名前', width: 80 },
  ];

  it('extractColumnState: includeGrouping のときだけ、rowGroup を書いた列に rowGroup を入れる', () => {
    expect(extractColumnState(columns)).toEqual([{ key: 'dept' }, { key: 'team' }, { key: 'name' }]);
    expect(extractColumnState(columns, true)).toEqual([
      { key: 'dept', rowGroup: true },
      { key: 'team', rowGroup: false },
      { key: 'name' },
    ]);
  });

  it('buildGridState: collapsedGroups を渡したときだけ入れる(複製)', () => {
    const keys = new Set(['a', 'b']);
    const state = buildGridState({}, emptyFilters(), [], [], undefined, keys);
    expect(state.collapsedGroups).toEqual(['a', 'b']);
    expect('collapsedGroups' in buildGridState({}, emptyFilters(), [])).toBe(false);
  });

  it('migrateGridState / migrateGridStatePatch: rowGroup は boolean だけ、collapsedGroups は文字列だけを重なりなしで読む', () => {
    const state = migrateGridState({
      columns: [{ key: 'dept', rowGroup: true }, { key: 'team', rowGroup: 'yes' }],
      collapsedGroups: ['x', 1, 'x', 'y'],
    });
    expect(state.columns).toEqual([{ key: 'dept', rowGroup: true }, { key: 'team' }]);
    expect(state.collapsedGroups).toEqual(['x', 'y']);
    expect(migrateGridStatePatch({ collapsedGroups: [] }).collapsedGroups).toEqual([]);
    expect('collapsedGroups' in migrateGridStatePatch({ sort: [] })).toBe(false);
    expect('collapsedGroups' in migrateGridStatePatch({ collapsedGroups: 'x' })).toBe(false);
  });

  it('applyColumnState: 保存に rowGroup がある列だけ戻し、無い列は列定義のまま', () => {
    const next = applyColumnState(columns, [{ key: 'dept', rowGroup: false }, { key: 'team' }, { key: 'name', rowGroup: true }], {});
    expect(next.map((column) => [column.key, column.rowGroup])).toEqual([
      ['dept', false],
      ['team', false],
      ['name', true],
    ]);
  });

  // 追加(1.2.0 の見直し QG-3): 列メニューで「中央の列 → 左固定の列」の順にグループ化した階層(配列 [カテゴリ, 部署(左)])を
  //   戻しても、固定のペインごとの並べ直しで階層が入れ替わらない。グループ元でない列は今までどおりペインごとに並ぶ。
  it('applyColumnState: グループ元の列どうしの順(階層)は固定のペインをまたいでも保存のまま', () => {
    const defs = [
      { key: 'dept', title: '部署', width: 80, pinned: 'left' as const },
      { key: 'cat', title: 'カテゴリ', width: 80 },
      { key: 'name', title: '名前', width: 80 },
      { key: 'memo', title: 'メモ', width: 80, pinned: 'left' as const },
    ];
    const saved = [
      { key: 'cat', rowGroup: true },
      { key: 'name' },
      { key: 'dept', pinned: 'left' as const, rowGroup: true },
      { key: 'memo', pinned: 'left' as const },
    ];
    const next = applyColumnState(defs, saved, {});
    // グループ元の 2 列は元の位置(cat → dept の順)のまま、ほかの列は残りの位置へ固定のペインごと(memo → name)。
    expect(next.map((column) => column.key)).toEqual(['cat', 'memo', 'dept', 'name']);
    expect(next.filter((column) => column.rowGroup === true).map((column) => column.key)).toEqual(['cat', 'dept']);
    // 冪等。
    const again = applyColumnState(next, extractColumnState(next, true), {});
    expect(again.map((column) => column.key)).toEqual(['cat', 'memo', 'dept', 'name']);
  });

  it('isSameGridState: 列の rowGroup と collapsedGroups(順は問わない)も比べる', () => {
    const base = buildGridState({}, emptyFilters(), [], [{ key: 'dept', rowGroup: true }], undefined, ['a', 'b']);
    expect(isSameGridState(base, buildGridState({}, emptyFilters(), [], [{ key: 'dept', rowGroup: true }], undefined, ['b', 'a']))).toBe(true);
    expect(isSameGridState(base, buildGridState({}, emptyFilters(), [], [{ key: 'dept', rowGroup: false }], undefined, ['a', 'b']))).toBe(false);
    expect(isSameGridState(base, buildGridState({}, emptyFilters(), [], [{ key: 'dept', rowGroup: true }], undefined, ['a']))).toBe(false);
    expect(isSameGridState(base, buildGridState({}, emptyFilters(), [], [{ key: 'dept', rowGroup: true }]))).toBe(false);
  });

  // 追加(1.6.0 / 列見出しの多段化)
  it('closedColumnGroups: 渡したときだけ入れ、読むときは文字列だけを重なりなしで、比べるときは順を問わない', () => {
    const state = buildGridState({}, emptyFilters(), [], [], undefined, undefined, ['g1', 'g2']);
    expect(state.closedColumnGroups).toEqual(['g1', 'g2']);
    expect('closedColumnGroups' in buildGridState({}, emptyFilters(), [])).toBe(false);
    expect(migrateGridState({ version: 2, closedColumnGroups: ['x', 1, 'x'] }).closedColumnGroups).toEqual(['x']);
    expect(migrateGridStatePatch({ closedColumnGroups: [] }).closedColumnGroups).toEqual([]);
    expect('closedColumnGroups' in migrateGridStatePatch({ sort: [] })).toBe(false);
    expect(isSameGridState(state, buildGridState({}, emptyFilters(), [], [], undefined, undefined, ['g2', 'g1']))).toBe(true);
    expect(isSameGridState(state, buildGridState({}, emptyFilters(), [], []))).toBe(false);
  });

  it('resolveClosedColumnGroupsForState: 開閉できるグループが無ければ undefined、あれば今の定義の開閉できるグループだけ', () => {
    const tree = buildColumnGroupTree([
      { key: 'a', title: 'A', collapsible: true, children: ['x', 'z'] },
      { key: 'b', title: 'B', children: ['y'] },
    ]);
    expect(resolveClosedColumnGroupsForState(tree, new Set(['a', 'b', 'gone']))).toEqual(['a']);
    expect(resolveClosedColumnGroupsForState(tree, undefined)).toEqual([]);
    expect(resolveClosedColumnGroupsForState(buildColumnGroupTree([{ key: 'b', title: 'B', children: ['y'] }]), new Set(['b']))).toBeUndefined();
    expect(resolveClosedColumnGroupsForState(null, new Set(['a']))).toBeUndefined();
  });
});