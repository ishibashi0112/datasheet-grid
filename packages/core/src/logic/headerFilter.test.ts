// 追加(1.17.0 / 見出しのフィルター欄): 欄の式の読み方と、記述子 ↔ 欄の文字。
import { describe, expect, it } from 'vitest';

import type { ColumnFilterValue } from '../model/gridTypes.unbound';
import {
  describeHeaderFilterChoice,
  describeHeaderFilterView,
  headerFilterTextOf,
  parseHeaderDateExpression,
  parseHeaderNumberExpression,
  readHeaderFilterInput,
  resolveHeaderFilterField,
  type HeaderFilterReadInput,
} from './headerFilter';
import { localeTextEn } from '../locales/en';

const today = new Date(2026, 11, 7, 12);

describe('数の式', () => {
  it.each([
    ['1000', { mode: 'comparison', operator: '=', value: 1000 }],
    ['=1000', { mode: 'comparison', operator: '=', value: 1000 }],
    ['>1000', { mode: 'comparison', operator: '>', value: 1000 }],
    ['>= 1000', { mode: 'comparison', operator: '>=', value: 1000 }],
    ['<5', { mode: 'comparison', operator: '<', value: 5 }],
    ['<=5', { mode: 'comparison', operator: '<=', value: 5 }],
    ['!=0', { mode: 'comparison', operator: '!=', value: 0 }],
    ['<>0', { mode: 'comparison', operator: '!=', value: 0 }],
    ['≠0', { mode: 'comparison', operator: '!=', value: 0 }],
    ['≧10', { mode: 'comparison', operator: '>=', value: 10 }],
    ['＞＝１，０００', { mode: 'comparison', operator: '>=', value: 1000 }],
    ['1,000,000', { mode: 'comparison', operator: '=', value: 1000000 }],
    ['-5', { mode: 'comparison', operator: '=', value: -5 }],
    ['ー５', { mode: 'comparison', operator: '=', value: -5 }],
    ['1.5', { mode: 'comparison', operator: '=', value: 1.5 }],
    ['10..20', { mode: 'range', min: 10, max: 20 }],
    ['20..10', { mode: 'range', min: 10, max: 20 }],
    ['-10..-5', { mode: 'range', min: -10, max: -5 }],
    ['10〜20', { mode: 'range', min: 10, max: 20 }],
    ['１０。。２０', { mode: 'range', min: 10, max: 20 }],
    ['10..', { mode: 'comparison', operator: '>=', value: 10 }],
    ['..20', { mode: 'comparison', operator: '<=', value: 20 }],
  ])('%s', (text, expected) => {
    expect(parseHeaderNumberExpression(text)).toEqual(expected);
  });

  it('空は null、読めない式は invalid', () => {
    expect(parseHeaderNumberExpression('  ')).toBeNull();
    for (const text of ['abc', '>', '1..x', '..', '>=abc', '10-20', '0x10x']) {
      expect(parseHeaderNumberExpression(text)).toBe('invalid');
    }
  });
});

describe('日付の式', () => {
  it.each([
    ['2026-12-01', { mode: 'equals', value: '2026-12-01' }],
    ['2026/12/1', { mode: 'equals', value: '2026-12-01' }],
    ['12/5', { mode: 'equals', value: '2026-12-05' }],
    ['>=2026-12-01', { mode: 'onOrAfter', value: '2026-12-01' }],
    ['<=12/31', { mode: 'onOrBefore', value: '2026-12-31' }],
    ['!=2026-12-01', { mode: 'notEquals', value: '2026-12-01' }],
    ['2026-12-01..2026-12-31', { mode: 'range', from: '2026-12-01', to: '2026-12-31' }],
    ['12/31..12/1', { mode: 'range', from: '2026-12-01', to: '2026-12-31' }],
    ['2026-12-01..', { mode: 'onOrAfter', value: '2026-12-01' }],
    ['＞＝２０２６－１２－０１', { mode: 'onOrAfter', value: '2026-12-01' }],
  ])('%s', (text, expected) => {
    expect(parseHeaderDateExpression(text, today)).toEqual(expected);
  });

  it('> と < と読めない日付は invalid', () => {
    expect(parseHeaderDateExpression('', today)).toBeNull();
    for (const text of ['>2026-12-01', '<2026-12-01', 'あした', '2026-13-40', '..']) {
      expect(parseHeaderDateExpression(text, today)).toBe('invalid');
    }
  });
});

describe('記述子 → 欄', () => {
  it('種類ごとの欄', () => {
    expect(resolveHeaderFilterField('text')).toBe('text');
    expect(resolveHeaderFilterField('date')).toBe('text');
    expect(resolveHeaderFilterField('custom')).toBe('text');
    expect(resolveHeaderFilterField('textSet')).toBe('text');
    expect(resolveHeaderFilterField('numberSet')).toBe('number');
    expect(resolveHeaderFilterField('dateSet')).toBe('date');
    expect(resolveHeaderFilterField('set')).toBe('choice');
    expect(resolveHeaderFilterField('select')).toBe('choice');
  });

  it('式の欄(ボタンなし)', () => {
    expect(headerFilterTextOf(undefined, 'number', false)).toBe('');
    expect(headerFilterTextOf({ kind: 'number', raw: '1000 以上', parsed: { mode: 'comparison', operator: '>=', value: 1000 } }, 'number', false)).toBe('>=1000');
    expect(headerFilterTextOf({ kind: 'number', raw: '1000 に等しい', parsed: { mode: 'comparison', operator: '=', value: 1000 } }, 'number', false)).toBe('1000');
    expect(headerFilterTextOf({ kind: 'numberSet', condition: { mode: 'range', min: 1, max: 2 }, set: { values: ['1'] } }, 'number', false)).toBe('1..2');
    expect(headerFilterTextOf({ kind: 'numberSet', condition: null, set: { values: ['1'] } }, 'number', false)).toBe('');
    expect(headerFilterTextOf({ kind: 'dateSet', condition: { mode: 'notEquals', value: '2026-12-01' }, set: null }, 'date', false)).toBe('!=2026-12-01');
    expect(headerFilterTextOf({ kind: 'text', value: 'ペン' }, 'text', false)).toBe('ペン');
    expect(headerFilterTextOf({ kind: 'textSet', condition: { mode: 'contains', value: 'a' }, set: null }, 'text', false)).toBe('a');
    expect(headerFilterTextOf({ kind: 'custom', value: 'x' }, 'text', false)).toBe('x');
  });

  it('欄で表せない条件は要約', () => {
    const summaries: [ColumnFilterValue, 'text' | 'number' | 'date', boolean][] = [
      [{ kind: 'number', raw: '1', parsed: { mode: 'comparison', operator: '=', value: 1 }, second: { join: 'and', condition: { mode: 'blank' } } }, 'number', true],
      [{ kind: 'number', raw: '(空白)', parsed: { mode: 'blank' } }, 'number', false],
      [{ kind: 'number', raw: 'abc', parsed: null }, 'number', false],
      [{ kind: 'dateSet', condition: { mode: 'preset', preset: 'today' }, set: null }, 'date', true],
      [{ kind: 'text', value: 'a', mode: 'equals' }, 'text', false],
      [{ kind: 'textSet', condition: { mode: 'startsWith', value: 'a' }, set: null }, 'text', false],
      [{ kind: 'set', values: ['a'] }, 'text', false],
      [{ kind: 'custom', value: { any: 1 } }, 'text', false],
      [{ kind: 'text', value: 'a' }, 'number', false],
    ];
    for (const [value, field, withOperators] of summaries) {
      expect(describeHeaderFilterView(value, field, withOperators)).toEqual({ type: 'summary' });
    }
  });

  it('条件のボタンの欄は値だけ', () => {
    expect(describeHeaderFilterView(undefined, 'number', true)).toEqual({ type: 'input', text: '', operator: 'eq' });
    expect(describeHeaderFilterView(undefined, 'text', true)).toEqual({ type: 'input', text: '', operator: 'contains' });
    expect(describeHeaderFilterView(undefined, 'date', true)).toEqual({ type: 'input', text: '', operator: 'equals' });
    expect(
      describeHeaderFilterView({ kind: 'number', raw: '', parsed: { mode: 'comparison', operator: '>=', value: 1000 } }, 'number', true),
    ).toEqual({ type: 'input', text: '1000', operator: 'gte' });
    expect(describeHeaderFilterView({ kind: 'number', raw: '', parsed: { mode: 'range', min: 1, max: 5 } }, 'number', true)).toEqual({
      type: 'input',
      text: '1..5',
      operator: 'between',
    });
    expect(describeHeaderFilterView({ kind: 'text', value: '', mode: 'blank' }, 'text', true)).toEqual({ type: 'input', text: '', operator: 'blank' });
    expect(describeHeaderFilterView({ kind: 'date', value: 'x', mode: 'endsWith' }, 'text', true)).toEqual({ type: 'input', text: 'x', operator: 'endsWith' });
    expect(describeHeaderFilterView({ kind: 'dateSet', condition: { mode: 'onOrBefore', value: '2026-12-01' }, set: null }, 'date', true)).toEqual({
      type: 'input',
      text: '2026-12-01',
      operator: 'onOrBefore',
    });
  });
});

describe('欄 → 記述子', () => {
  const read = (input: Partial<HeaderFilterReadInput> & Pick<HeaderFilterReadInput, 'field' | 'filterType' | 'text'>) =>
    readHeaderFilterInput({ operator: null, current: undefined, today, ...input });

  it('数(number): raw はフィルター画面と同じ文', () => {
    expect(read({ field: 'number', filterType: 'number', text: '>=1000' })).toEqual({
      type: 'set',
      value: { kind: 'number', raw: '1000 以上', parsed: { mode: 'comparison', operator: '>=', value: 1000 } },
    });
    expect(read({ field: 'number', filterType: 'number', text: '10..20', texts: localeTextEn })).toEqual({
      type: 'set',
      value: { kind: 'number', raw: '10 – 20', parsed: { mode: 'range', min: 10, max: 20 } },
    });
    expect(read({ field: 'number', filterType: 'number', text: '' })).toEqual({ type: 'clear' });
    expect(read({ field: 'number', filterType: 'number', text: 'x' })).toEqual({ type: 'invalid' });
  });

  it('複合は条件だけを書き、選んだ値を残す(空にすると条件だけ外す)', () => {
    const current: ColumnFilterValue = { kind: 'numberSet', condition: { mode: 'blank' }, set: { values: ['1', '2'] } };
    expect(read({ field: 'number', filterType: 'numberSet', text: '<5', current })).toEqual({
      type: 'set',
      value: { kind: 'numberSet', condition: { mode: 'comparison', operator: '<', value: 5 }, set: { values: ['1', '2'] } },
    });
    expect(read({ field: 'number', filterType: 'numberSet', text: '', current })).toEqual({
      type: 'set',
      value: { kind: 'numberSet', condition: null, set: { values: ['1', '2'] } },
    });
    expect(read({ field: 'number', filterType: 'numberSet', text: '', current: { kind: 'numberSet', condition: { mode: 'blank' }, set: null } })).toEqual({
      type: 'clear',
    });
    expect(read({ field: 'text', filterType: 'textSet', text: ' ペン ' })).toEqual({
      type: 'set',
      value: { kind: 'textSet', condition: { mode: 'contains', value: 'ペン' }, set: null },
    });
    expect(read({ field: 'date', filterType: 'dateSet', text: '>=12/1' })).toEqual({
      type: 'set',
      value: { kind: 'dateSet', condition: { mode: 'onOrAfter', value: '2026-12-01' }, set: null },
    });
  });

  it('文字・日付の部分一致・custom', () => {
    expect(read({ field: 'text', filterType: 'text', text: ' ペン ' })).toEqual({ type: 'set', value: { kind: 'text', value: 'ペン' } });
    expect(read({ field: 'text', filterType: 'date', text: '2026-12' })).toEqual({ type: 'set', value: { kind: 'date', value: '2026-12' } });
    expect(read({ field: 'text', filterType: 'custom', text: 'x' })).toEqual({ type: 'set', value: { kind: 'custom', value: 'x' } });
    expect(read({ field: 'text', filterType: 'text', text: '  ' })).toEqual({ type: 'clear' });
  });

  it('条件のボタン: 値だけ打つ・記号や範囲を打てばそちら・空白は値を読まない', () => {
    expect(read({ field: 'number', filterType: 'number', operator: 'gte', text: '1000' })).toEqual({
      type: 'set',
      value: { kind: 'number', raw: '1000 以上', parsed: { mode: 'comparison', operator: '>=', value: 1000 } },
    });
    expect(read({ field: 'number', filterType: 'number', operator: 'gte', text: '<5' })).toMatchObject({
      value: { parsed: { mode: 'comparison', operator: '<', value: 5 } },
    });
    expect(read({ field: 'number', filterType: 'number', operator: 'between', text: '1..5' })).toMatchObject({ value: { parsed: { mode: 'range', min: 1, max: 5 } } });
    expect(read({ field: 'number', filterType: 'number', operator: 'between', text: '5' })).toEqual({ type: 'invalid' });
    expect(read({ field: 'number', filterType: 'number', operator: 'blank', text: '' })).toEqual({
      type: 'set',
      value: { kind: 'number', raw: '(空白)', parsed: { mode: 'blank' } },
    });
    expect(read({ field: 'text', filterType: 'text', operator: 'equals', text: 'a' })).toEqual({ type: 'set', value: { kind: 'text', value: 'a', mode: 'equals' } });
    expect(read({ field: 'text', filterType: 'text', operator: 'contains', text: 'a' })).toEqual({ type: 'set', value: { kind: 'text', value: 'a' } });
    expect(read({ field: 'text', filterType: 'date', operator: 'notBlank', text: 'ignored' })).toEqual({
      type: 'set',
      value: { kind: 'date', value: '', mode: 'notBlank' },
    });
    expect(read({ field: 'date', filterType: 'dateSet', operator: 'onOrBefore', text: '12/31' })).toEqual({
      type: 'set',
      value: { kind: 'dateSet', condition: { mode: 'onOrBefore', value: '2026-12-31' }, set: null },
    });
    expect(read({ field: 'date', filterType: 'dateSet', operator: 'range', text: '12/31' })).toEqual({ type: 'invalid' });
  });

  it('書き直した欄の文字をもう一度読むと同じ記述子', () => {
    const values: [ColumnFilterValue, 'number' | 'date' | 'text', 'number' | 'dateSet' | 'text'][] = [
      [{ kind: 'number', raw: '1000 以上', parsed: { mode: 'comparison', operator: '>=', value: 1000 } }, 'number', 'number'],
      [{ kind: 'number', raw: '1 〜 2', parsed: { mode: 'range', min: 1, max: 2 } }, 'number', 'number'],
      [{ kind: 'number', raw: '0 に等しくない', parsed: { mode: 'comparison', operator: '!=', value: 0 } }, 'number', 'number'],
      [{ kind: 'dateSet', condition: { mode: 'range', from: '2026-01-01', to: '2026-02-01' }, set: null }, 'date', 'dateSet'],
      [{ kind: 'text', value: 'a' }, 'text', 'text'],
    ];
    for (const withOperators of [false, true]) {
      for (const [value, field, filterType] of values) {
        const view = describeHeaderFilterView(value, field, withOperators);
        expect(view.type).toBe('input');
        if (view.type !== 'input') continue;
        expect(read({ field, filterType, operator: view.operator, text: view.text })).toEqual({ type: 'set', value });
      }
    }
  });
});

describe('選ぶ型の列の要約', () => {
  const texts = {
    headerFilterAll: 'すべて',
    formatSelected: (count: number) => `${count} 件`,
    describe: () => '2 件を除外',
    labelOf: (value: string) => (value === 'a' ? 'エー' : undefined),
  };
  it('すべて / 選んだ名前 / 件数 / 除外は要約', () => {
    expect(describeHeaderFilterChoice(undefined, texts)).toBe('すべて');
    expect(describeHeaderFilterChoice({ kind: 'select', value: 'a' }, texts)).toBe('エー');
    expect(describeHeaderFilterChoice({ kind: 'select', value: 'b' }, texts)).toBe('b');
    expect(describeHeaderFilterChoice({ kind: 'set', values: ['a', 'b', 'c'] }, texts)).toBe('3 件');
    expect(describeHeaderFilterChoice({ kind: 'set', mode: 'exclude', values: ['a', 'b'] }, texts)).toBe('2 件を除外');
  });
});