// 追加(1.18.0 / 右クリックの「この値で絞り込む」): 列のフィルターの種類ごとの記述子のテストです。
import { describe, expect, it } from 'vitest';
import { buildFilterByValueDescriptor, truncateFilterByValueLabel } from './filterByValue';
import { createSourceOrder, filterOrderByColumns } from './filtering';
import type { ColumnFilterValue, GridColumn } from '../model/gridTypes.unbound';

type Row = { v: unknown };
const column: GridColumn<Row> = { key: 'v', title: 'V', width: 80 };
// 記述子が当たる値(rows の中の位置)。
const matching = (values: unknown[], descriptor: ColumnFilterValue): unknown[] => {
  const rows = values.map((v) => ({ v }));
  const order = filterOrderByColumns(rows, createSourceOrder(rows.length), [column], { v: descriptor });
  return Array.from(order, (index) => values[index]);
};

describe('buildFilterByValueDescriptor', () => {
  it('text / date は「に等しい」、空は「空白」', () => {
    expect(buildFilterByValueDescriptor('text', '東京')).toEqual({
      descriptor: { kind: 'text', value: '東京', mode: 'equals' },
      blank: false,
    });
    expect(buildFilterByValueDescriptor('text', '')).toEqual({
      descriptor: { kind: 'text', value: '', mode: 'blank' },
      blank: true,
    });
    expect(buildFilterByValueDescriptor('date', '2026-12-07')?.descriptor).toEqual({
      kind: 'date',
      value: '2026-12-07',
      mode: 'equals',
    });
  });

  it('number は「= 値」(raw はフィルター画面と同じ書き方)、数でない値は表せない', () => {
    const result = buildFilterByValueDescriptor('number', 1200);
    expect(result?.descriptor).toMatchObject({
      kind: 'number',
      parsed: { mode: 'comparison', operator: '=', value: 1200 },
    });
    expect(typeof (result?.descriptor as { raw: unknown }).raw).toBe('string');
    expect(buildFilterByValueDescriptor('number', null)?.descriptor).toMatchObject({ kind: 'number', parsed: { mode: 'blank' } });
    expect(buildFilterByValueDescriptor('number', 'abc')).toBeNull();
  });

  it('set の種類は選んだ値 1 つ(空は空のキー)', () => {
    expect(buildFilterByValueDescriptor('textSet', 'A')?.descriptor).toEqual({
      kind: 'textSet',
      condition: null,
      set: { values: ['A'] },
    });
    expect(buildFilterByValueDescriptor('numberSet', null)?.descriptor).toEqual({
      kind: 'numberSet',
      condition: null,
      set: { values: [''] },
    });
    expect(buildFilterByValueDescriptor('set', 'x')?.descriptor).toEqual({ kind: 'set', values: ['x'] });
  });

  it('select は値(空は表せない)、複数選択は値が 1 つのときだけ、custom は表せない', () => {
    expect(buildFilterByValueDescriptor('select', 'open')?.descriptor).toEqual({ kind: 'select', value: 'open' });
    expect(buildFilterByValueDescriptor('select', '')).toBeNull();
    expect(buildFilterByValueDescriptor('select', ['a'])?.descriptor).toEqual({ kind: 'select', value: 'a' });
    expect(buildFilterByValueDescriptor('select', ['a', 'b'])).toBeNull();
    expect(buildFilterByValueDescriptor('custom', 'a')).toBeNull();
  });

  it('作った記述子はその値の行に当たる', () => {
    const text = buildFilterByValueDescriptor('text', 'Tokyo');
    expect(text && matching(['Tokyo', 'Tokyo Tower', 'tokyo'], text.descriptor)).toEqual(['Tokyo', 'tokyo']);
    const number = buildFilterByValueDescriptor('number', 5);
    expect(number && matching([5, 6, '5'], number.descriptor)).toEqual([5, '5']);
    const blank = buildFilterByValueDescriptor('text', null);
    expect(blank && matching(['', 'x', null], blank.descriptor)).toEqual(['', null]);
  });
});

describe('truncateFilterByValueLabel', () => {
  it('幅で 20 を超えたら切って … を足す(全角は 10 文字、半角は 20 文字)・改行は空白', () => {
    expect(truncateFilterByValueLabel('一二三四五六七八九十')).toBe('一二三四五六七八九十');
    expect(truncateFilterByValueLabel('一二三四五六七八九十あ')).toBe('一二三四五六七八九十…');
    expect(truncateFilterByValueLabel('item-000003')).toBe('item-000003');
    expect(truncateFilterByValueLabel('abcdefghij0123456789x')).toBe('abcdefghij0123456789…');
    expect(truncateFilterByValueLabel('品番 item-0001')).toBe('品番 item-0001');
    expect(truncateFilterByValueLabel('品番品番 item-0001234')).toBe('品番品番 item-000123…');
    expect(truncateFilterByValueLabel('a\nb')).toBe('a b');
  });
});