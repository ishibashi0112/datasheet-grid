// 追加(1.17.0 / 2 つの条件): 2 つ目の条件(second)と text / date の条件の種類(mode)の判定・要約・状態の扱い。
import { describe, expect, it } from 'vitest';

import type { ColumnFilterValue, GridColumn } from '../model/gridTypes.unbound';
import {
  hasFirstColumnFilterCondition,
  isColumnFilterSecondShape,
  readColumnFilterSecond,
  readTextFilterMode,
} from './columnFilterConditions';
import {
  columnFilterUsesNumericKey,
  columnFiltersUseRelativeDate,
  createSourceOrder,
  filterOrderByColumns,
  isActiveColumnFilterValue,
  resolveRelativeDateFilterKey,
} from './filtering';
import { describeColumnFilterValue } from './filterSummary';
import { cloneColumnFilterValue, isSameColumnFilterValue, migrateGridState } from './gridState';
import { localeTextEn } from '../locales/en';

type Row = { id: number; price: number | null; name: string; day: string };

const rows: Row[] = [
  { id: 1, price: 500, name: 'ボールペン', day: '2026-12-01' },
  { id: 2, price: 1000, name: 'ノート A5', day: '2026-12-05' },
  { id: 3, price: 30000, name: 'ペン立て', day: '2026-12-10' },
  { id: 4, price: 60000, name: 'ノート PC', day: '2026-11-30' },
  { id: 5, price: null, name: '', day: '' },
];

const columns: GridColumn<Row>[] = [
  { key: 'price', title: '単価', width: 100 },
  { key: 'name', title: '品目', width: 100 },
  { key: 'day', title: '日付', width: 100 },
];

const ids = (columnFilters: Record<string, ColumnFilterValue>, now?: Date): number[] =>
  Array.from(filterOrderByColumns(rows, createSourceOrder(rows.length), columns, columnFilters, undefined, now)).map(
    (index) => rows[index]!.id,
  );

describe('2 つ目の条件の読み方', () => {
  it('形が合い 1 つ目があるときだけ読む', () => {
    const second = { join: 'and', condition: { mode: 'comparison', operator: '<', value: 50000 } } as const;
    expect(readColumnFilterSecond({ kind: 'number', raw: '1000 以上', parsed: { mode: 'comparison', operator: '>=', value: 1000 }, second })).toEqual(second);
    // 1 つ目が無い
    expect(readColumnFilterSecond({ kind: 'numberSet', condition: null, set: { values: ['1'] }, second })).toBeNull();
    // 形が合わない(数の列に文字の条件)
    expect(
      readColumnFilterSecond({
        kind: 'number',
        raw: '1',
        parsed: null,
        second: { join: 'and', condition: { mode: 'contains', value: 'x' } },
      } as unknown as ColumnFilterValue),
    ).toBeNull();
    // つなぎが読めない
    expect(isColumnFilterSecondShape('number', { join: 'xor', condition: { mode: 'blank' } })).toBe(false);
    // 2 つ目を持たない種類
    expect(readColumnFilterSecond({ kind: 'select', value: 'a', second } as unknown as ColumnFilterValue)).toBeNull();
  });

  it('text / date の mode は省くか読めない値なら「含む」、空白は値が空でも条件', () => {
    expect(readTextFilterMode({ kind: 'text', value: 'a' })).toBe('contains');
    expect(readTextFilterMode({ kind: 'text', value: 'a', mode: 'xx' as 'equals' })).toBe('contains');
    expect(hasFirstColumnFilterCondition({ kind: 'text', value: '', mode: 'blank' })).toBe(true);
    expect(hasFirstColumnFilterCondition({ kind: 'text', value: '  ' })).toBe(false);
    expect(isActiveColumnFilterValue({ kind: 'date', value: '', mode: 'notBlank' })).toBe(true);
    expect(isActiveColumnFilterValue({ kind: 'date', value: '', mode: 'equals' })).toBe(false);
  });
});

describe('2 つの条件の判定', () => {
  it('number: かつ / または', () => {
    const first = { mode: 'comparison', operator: '>=', value: 1000 } as const;
    expect(
      ids({ price: { kind: 'number', raw: '1000 以上', parsed: first, second: { join: 'and', condition: { mode: 'comparison', operator: '<', value: 50000 } } } }),
    ).toEqual([2, 3]);
    expect(
      ids({
        price: {
          kind: 'number',
          raw: '1000 未満',
          parsed: { mode: 'comparison', operator: '<', value: 1000 },
          second: { join: 'or', condition: { mode: 'comparison', operator: '>=', value: 50000 } },
        },
      }),
    ).toEqual([1, 4]);
    // 2 つ目が空白(値の無い条件)
    expect(
      ids({
        price: { kind: 'number', raw: '1000 未満', parsed: { mode: 'comparison', operator: '<', value: 1000 }, second: { join: 'or', condition: { mode: 'blank' } } },
      }),
    ).toEqual([1, 5]);
  });

  it('number: 読めない式(含む)の 1 つ目にもつなぐ', () => {
    expect(ids({ price: { kind: 'number', raw: '000', parsed: null, second: { join: 'or', condition: { mode: 'comparison', operator: '=', value: 500 } } } })).toEqual([
      2, 3, 4, 1,
    ].sort((a, b) => a - b));
  });

  it('numberKey の近道は 2 つ目の比較でも作る', () => {
    expect(
      columnFilterUsesNumericKey({
        kind: 'number',
        raw: '(空白)',
        parsed: { mode: 'blank' },
        second: { join: 'or', condition: { mode: 'comparison', operator: '>', value: 1 } },
      }),
    ).toBe(true);
    expect(columnFilterUsesNumericKey({ kind: 'number', raw: '(空白)', parsed: { mode: 'blank' } })).toBe(false);
    // numericKey ありとなしで同じ
    const filter: ColumnFilterValue = {
      kind: 'numberSet',
      condition: { mode: 'blank' },
      set: null,
      second: { join: 'or', condition: { mode: 'range', min: 900, max: 40000 } },
    };
    const key = Float64Array.from(rows, (row) => (row.price === null ? Number.NaN : row.price));
    const withKey = filterOrderByColumns(rows, createSourceOrder(rows.length), columns, { price: filter }, new Map([['price', key]]));
    expect(Array.from(withKey)).toEqual(Array.from(filterOrderByColumns(rows, createSourceOrder(rows.length), columns, { price: filter })));
    expect(Array.from(withKey).map((index) => rows[index]!.id)).toEqual([2, 3, 5]);
  });

  it('複合: (1 つ目 または 2 つ目) かつ 選んだ値', () => {
    expect(
      ids({
        price: {
          kind: 'numberSet',
          condition: { mode: 'comparison', operator: '<', value: 1000 },
          set: { values: ['500', '60000', '1000'] },
          second: { join: 'or', condition: { mode: 'comparison', operator: '>=', value: 50000 } },
        },
      }),
    ).toEqual([1, 4]);
    expect(
      ids({
        name: {
          kind: 'textSet',
          condition: { mode: 'startsWith', value: 'ノート' },
          set: null,
          second: { join: 'and', condition: { mode: 'endsWith', value: 'pc' } },
        },
      }),
    ).toEqual([4]);
  });

  it('text / date: mode と 2 つ目', () => {
    expect(ids({ name: { kind: 'text', value: 'ノート a5', mode: 'equals' } })).toEqual([2]);
    expect(ids({ name: { kind: 'text', value: 'ペン', mode: 'startsWith' } })).toEqual([3]);
    expect(ids({ name: { kind: 'text', value: '', mode: 'blank' } })).toEqual([5]);
    expect(ids({ name: { kind: 'text', value: 'ペン', second: { join: 'or', condition: { mode: 'equals', value: 'ノート pc' } } } })).toEqual([1, 3, 4]);
    expect(ids({ day: { kind: 'date', value: '2026-12', second: { join: 'and', condition: { mode: 'notBlank' } } } })).toEqual([1, 2, 3]);
    // 1 つ目が空の 2 つ目は読まない(絞らない)
    expect(ids({ name: { kind: 'text', value: '', second: { join: 'and', condition: { mode: 'equals', value: 'x' } } } })).toEqual([1, 2, 3, 4, 5]);
  });

  it('dateSet: 2 つ目のプリセットも日付が変わったら決め直す', () => {
    const now = new Date(2026, 11, 5, 12);
    const filter: ColumnFilterValue = {
      kind: 'dateSet',
      condition: { mode: 'onOrBefore', value: '2026-11-30' },
      set: null,
      second: { join: 'or', condition: { mode: 'preset', preset: 'today' } },
    };
    expect(ids({ day: filter }, now)).toEqual([2, 4]);
    expect(columnFiltersUseRelativeDate({ day: filter })).toBe(true);
    expect(resolveRelativeDateFilterKey(columns, { day: filter }, '2026-12-05')).toContain('day#2=');
    expect(resolveRelativeDateFilterKey(columns, { day: filter }, '2026-12-05')).not.toBe(
      resolveRelativeDateFilterKey(columns, { day: filter }, '2026-12-06'),
    );
    // 1 つ目だけの列は 1.16 と同じキーの形
    expect(
      resolveRelativeDateFilterKey(columns, { day: { kind: 'dateSet', condition: { mode: 'preset', preset: 'today' }, set: null } }, '2026-12-05'),
    ).toBe('day={"mode":"range","from":"2026-12-05","to":"2026-12-05"}');
  });

  it('filterFn の列は記述子をそのまま渡す', () => {
    const seen: unknown[] = [];
    const custom: GridColumn<Row>[] = [{ key: 'price', title: '単価', width: 100, filterFn: (_row, value) => (seen.push(value), true) }];
    const filter: ColumnFilterValue = { kind: 'number', raw: '1', parsed: null, second: { join: 'or', condition: { mode: 'blank' } } };
    filterOrderByColumns(rows, createSourceOrder(1), custom, { price: filter });
    expect(seen[0]).toBe(filter);
  });
});

describe('要約', () => {
  it('かつ / または、選んだ値もある「または」だけ括弧', () => {
    expect(
      describeColumnFilterValue({
        kind: 'number',
        raw: '1000 以上',
        parsed: { mode: 'comparison', operator: '>=', value: 1000 },
        second: { join: 'and', condition: { mode: 'comparison', operator: '<', value: 50000 } },
      }),
    ).toBe('1000 以上 かつ 50000 未満');
    expect(
      describeColumnFilterValue({
        kind: 'numberSet',
        condition: { mode: 'comparison', operator: '<', value: 1000 },
        set: { values: ['1', '2', '3'] },
        second: { join: 'or', condition: { mode: 'comparison', operator: '>=', value: 50000 } },
      }),
    ).toBe('(1000 未満 または 50000 以上) かつ 3 件を選択');
    expect(
      describeColumnFilterValue({
        kind: 'textSet',
        condition: { mode: 'contains', value: 'ペン' },
        set: { values: ['a', 'b', 'c'] },
        second: { join: 'and', condition: { mode: 'startsWith', value: 'ノート' } },
      }),
    ).toBe('"ペン" を含む かつ "ノート" で始まる かつ 3 件を選択');
    expect(
      describeColumnFilterValue({ kind: 'text', value: 'ペン', second: { join: 'or', condition: { mode: 'startsWith', value: 'ノート' } } }),
    ).toBe('"ペン" を含む または "ノート" で始まる');
    expect(describeColumnFilterValue({ kind: 'text', value: '', mode: 'notBlank' })).toBe('(空白でない)');
    expect(describeColumnFilterValue({ kind: 'date', value: 'x', mode: 'equals' })).toBe('"x" に等しい');
    // mode の無い「含む」は今までと同じ
    expect(describeColumnFilterValue({ kind: 'text', value: ' ペン ' })).toBe('"ペン" を含む');
  });

  it('英語', () => {
    expect(
      describeColumnFilterValue(
        {
          kind: 'dateSet',
          condition: { mode: 'onOrAfter', value: '2026-12-01' },
          set: { values: ['2026-12-05'] },
          second: { join: 'or', condition: { mode: 'blank' } },
        },
        { texts: localeTextEn },
      ),
    ).toBe('(On or after 2026-12-01 or (Blank)) and "2026-12-05"');
  });
});

describe('状態', () => {
  const value: ColumnFilterValue = {
    kind: 'textSet',
    condition: { mode: 'contains', value: 'a' },
    set: null,
    second: { join: 'or', condition: { mode: 'equals', value: 'b' } },
  };

  it('複製は 2 つ目も 1 段深く', () => {
    const copy = cloneColumnFilterValue(value);
    expect(copy).toEqual(value);
    expect(copy).not.toBe(value);
    expect((copy as typeof value & { second: object }).second).not.toBe((value as { second: object }).second);
    expect((copy as { second: { condition: object } }).second.condition).not.toBe((value as { second: { condition: object } }).second.condition);
  });

  it('等しさは 2 つ目と mode も比べる', () => {
    expect(isSameColumnFilterValue(value, cloneColumnFilterValue(value))).toBe(true);
    expect(isSameColumnFilterValue(value, { ...value, second: { join: 'and', condition: { mode: 'equals', value: 'b' } } })).toBe(false);
    expect(isSameColumnFilterValue(value, { ...value, second: undefined })).toBe(false);
    expect(isSameColumnFilterValue({ kind: 'text', value: 'a' }, { kind: 'text', value: 'a', mode: 'contains' })).toBe(true);
    expect(isSameColumnFilterValue({ kind: 'text', value: 'a' }, { kind: 'text', value: 'a', mode: 'equals' })).toBe(false);
  });

  it('applyState: 形の合わない second と読めない mode だけを捨てる', () => {
    const state = migrateGridState({
      version: 2,
      filters: {
        globalText: '',
        columnFilters: {
          price: { kind: 'number', raw: '1', parsed: null, second: { join: 'and', condition: { mode: 'contains', value: 'x' } } },
          name: { kind: 'text', value: 'a', mode: 'regex', second: { join: 'or', condition: { mode: 'equals', value: 'b' } } },
          day: { kind: 'dateSet', condition: { mode: 'equals', value: '2026-12-01' }, set: null, second: { join: 'and', condition: { mode: 'preset', preset: 'today' } } },
        },
      },
    });
    expect(state.filters.columnFilters.price).toEqual({ kind: 'number', raw: '1', parsed: null });
    expect(state.filters.columnFilters.name).toEqual({ kind: 'text', value: 'a', second: { join: 'or', condition: { mode: 'equals', value: 'b' } } });
    expect(state.filters.columnFilters.day).toEqual({
      kind: 'dateSet',
      condition: { mode: 'equals', value: '2026-12-01' },
      set: null,
      second: { join: 'and', condition: { mode: 'preset', preset: 'today' } },
    });
  });
});