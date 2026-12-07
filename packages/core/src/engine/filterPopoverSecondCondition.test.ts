// 追加(1.17.0 / 2 つの条件): フィルター画面の 2 つ目の条件(下書き・適用・複合のすぐ適用・1 つ目を消したら上げる・候補の連動)。
import { describe, expect, it, vi } from 'vitest';

import type { ColumnFilterValue, GridColumn } from '../model/gridTypes.unbound';
import type { GridUiAction } from '../model/gridActions';
import {
  createFilterPopoverCommands,
  createFilterPopoverDerivedResolver,
  type FilterPopoverCommandsArgs,
  type FilterPopoverStateLike,
} from './filterPopoverCommands';
import {
  buildNumberColumnFilterValueFromDrafts,
  buildTextLikeColumnFilterValueFromDrafts,
  createSecondConditionDraft,
  readSecondConditionDraft,
  textLikeValueToConditionDraft,
  type FilterSecondConditionDraft,
} from '../logic/filterConditionDrafts';
import { resolveColumnFilterConditions, usesTextFilterOperators } from '../logic/columnFilterConditions';
import { filterOptionsByNumberCondition } from '../logic/numberFilterCondition';
import { filterOptionsByTextCondition } from '../logic/textFilterCondition';
import { filterOptionsByDateCondition } from '../logic/dateFilterCondition';
import { localeTextEn } from '../locales/en';

type Row = { name: string; amount: number; day: string };

const second = (patch: Partial<FilterSecondConditionDraft>): FilterSecondConditionDraft => ({
  join: 'and',
  number: null,
  text: null,
  date: null,
  ...patch,
});

describe('下書きから記述子', () => {
  it('number: 2 つ目が空なら 1 つ目だけ・1 つ目が空なら 2 つ目を上げる・raw は 1 つ目の文', () => {
    const first = { operator: 'gte' as const, value1: '1000', value2: '' };
    expect(buildNumberColumnFilterValueFromDrafts(first, null)).toEqual({
      kind: 'number',
      raw: '1000 以上',
      parsed: { mode: 'comparison', operator: '>=', value: 1000 },
    });
    expect(buildNumberColumnFilterValueFromDrafts(first, second({ number: { operator: 'lt', value1: '', value2: '' } }))).toEqual({
      kind: 'number',
      raw: '1000 以上',
      parsed: { mode: 'comparison', operator: '>=', value: 1000 },
    });
    expect(
      buildNumberColumnFilterValueFromDrafts(first, second({ join: 'or', number: { operator: 'lt', value1: '50000', value2: '' } }), localeTextEn),
    ).toEqual({
      kind: 'number',
      raw: '≥ 1000',
      parsed: { mode: 'comparison', operator: '>=', value: 1000 },
      second: { join: 'or', condition: { mode: 'comparison', operator: '<', value: 50000 } },
    });
    expect(
      buildNumberColumnFilterValueFromDrafts({ operator: 'gte', value1: '', value2: '' }, second({ number: { operator: 'blank', value1: '', value2: '' } })),
    ).toEqual({ kind: 'number', raw: '(空白)', parsed: { mode: 'blank' } });
    expect(buildNumberColumnFilterValueFromDrafts({ operator: 'gte', value1: '', value2: '' }, null)).toBeNull();
  });

  it('text / date: 「含む」は mode を書かない', () => {
    expect(buildTextLikeColumnFilterValueFromDrafts('text', { operator: 'contains', value: ' ペン ' }, null)).toEqual({ kind: 'text', value: 'ペン' });
    expect(
      buildTextLikeColumnFilterValueFromDrafts(
        'date',
        { operator: 'startsWith', value: '2026-12' },
        second({ join: 'or', text: { operator: 'blank', value: '' } }),
      ),
    ).toEqual({ kind: 'date', value: '2026-12', mode: 'startsWith', second: { join: 'or', condition: { mode: 'blank' } } });
    expect(buildTextLikeColumnFilterValueFromDrafts('text', { operator: 'equals', value: '' }, second({ text: { operator: 'contains', value: 'x' } }))).toEqual({
      kind: 'text',
      value: 'x',
    });
  });

  it('記述子から下書き(開いたとき)', () => {
    expect(
      readSecondConditionDraft('numberSet', {
        kind: 'numberSet',
        condition: { mode: 'comparison', operator: '>', value: 1 },
        set: null,
        second: { join: 'or', condition: { mode: 'range', min: 5, max: 9 } },
      }),
    ).toEqual(second({ join: 'or', number: { operator: 'between', value1: '5', value2: '9' } }));
    expect(
      readSecondConditionDraft('dateSet', {
        kind: 'dateSet',
        condition: { mode: 'onOrAfter', value: '2026-12-01' },
        set: null,
        second: { join: 'and', condition: { mode: 'preset', preset: 'today' } },
      }),
    ).toMatchObject({ join: 'and', date: { preset: 'today' } });
    // 列の種類と記述子の種類が違う・1 つ目が無い・2 つ目が無い。
    const numberValue: ColumnFilterValue = {
      kind: 'number',
      raw: '1',
      parsed: { mode: 'comparison', operator: '=', value: 1 },
      second: { join: 'and', condition: { mode: 'blank' } },
    };
    expect(readSecondConditionDraft('numberSet', numberValue)).toBeNull();
    expect(readSecondConditionDraft('number', { ...numberValue, raw: '', parsed: null })).toBeNull();
    // raw が空でも parsed があれば 1 つ目はある(1.17.0 の実アプリの点検 HF1-03 / HF3-01。applyState で raw を省いた形)。
    expect(readSecondConditionDraft('number', { ...numberValue, raw: '' })).toMatchObject({ join: 'and' });
    expect(readSecondConditionDraft('text', { kind: 'text', value: 'a' })).toBeNull();
    expect(textLikeValueToConditionDraft({ kind: 'text', value: '', mode: 'notBlank' })).toEqual({ operator: 'notBlank', value: '' });
    expect(textLikeValueToConditionDraft(undefined)).toEqual({ operator: 'contains', value: '' });
    expect(createSecondConditionDraft('text')).toEqual(second({ text: { operator: 'contains', value: '' } }));
  });

  it('条件の選択を出す text / date の列・置ける条件の数', () => {
    expect(usesTextFilterOperators({ kind: 'text', value: 'a' })).toBe(false);
    expect(usesTextFilterOperators({ kind: 'text', value: 'a', mode: 'equals' })).toBe(true);
    expect(usesTextFilterOperators({ kind: 'date', value: 'a', second: { join: 'or', condition: { mode: 'blank' } } })).toBe(true);
    expect(usesTextFilterOperators({ kind: 'textSet', condition: null, set: null })).toBe(false);
    expect(resolveColumnFilterConditions('number', undefined, 2)).toBe(2);
    expect(resolveColumnFilterConditions('number', 1, 2)).toBe(1);
    expect(resolveColumnFilterConditions('text', 2, undefined)).toBe(2);
    expect(resolveColumnFilterConditions('select', 2, 2)).toBe(1);
    expect(resolveColumnFilterConditions('set', 2, 2)).toBe(1);
    expect(resolveColumnFilterConditions('custom', 2, 2)).toBe(1);
  });
});

describe('候補の連動', () => {
  const options = ['', '5', '50', '500', '5000'].map((value) => ({ label: value, value }));
  it('2 つを合わせた条件で絞る', () => {
    expect(
      filterOptionsByNumberCondition(options, { mode: 'comparison', operator: '<', value: 10 }, {
        join: 'or',
        condition: { mode: 'comparison', operator: '>', value: 1000 },
      }).map((option) => option.value),
    ).toEqual(['5', '5000']);
    expect(
      filterOptionsByNumberCondition(options, { mode: 'comparison', operator: '>', value: 10 }, {
        join: 'and',
        condition: { mode: 'comparison', operator: '<', value: 1000 },
      }).map((option) => option.value),
    ).toEqual(['50', '500']);
    const texts = ['ペン', 'ノート', 'ペンケース', ''].map((value) => ({ label: value, value }));
    expect(
      filterOptionsByTextCondition(texts, { mode: 'equals', value: 'ペン' }, { join: 'or', condition: { mode: 'blank' } }).map((option) => option.value),
    ).toEqual(['ペン', '']);
    const days = ['2026-12-01', '2026-12-07', ''].map((value) => ({ label: value, value }));
    expect(
      filterOptionsByDateCondition(days, { mode: 'equals', value: '2026-12-01' }, new Date(2026, 11, 7), undefined, {
        join: 'or',
        condition: { mode: 'preset', preset: 'today' },
      }).map((option) => option.value),
    ).toEqual(['2026-12-01', '2026-12-07']);
  });
});

const columns: Record<string, GridColumn<Row>> = {
  amount: { key: 'amount', title: '金額', width: 100, filterType: 'numberSet' },
  price: { key: 'amount', title: '金額', width: 100, filterType: 'number' },
  name: { key: 'name', title: '名前', width: 100, filterType: 'text' },
  day: { key: 'day', title: '日付', width: 100, filterType: 'dateSet' },
};

const setup = (
  columnName: keyof typeof columns,
  state: Partial<FilterPopoverStateLike>,
  filters: Record<string, ColumnFilterValue> = {},
) => {
  const column = columns[columnName]!;
  const filterType = column.filterType as 'numberSet' | 'number' | 'text' | 'dateSet';
  const derived = createFilterPopoverDerivedResolver<Row>()({
    openedFilterColumn: column,
    openedFilterType: filterType,
    openedFilterSelectOptions: [],
    openedFilterAllValues: new Set(),
    columnFilters: filters,
  });
  const actions: GridUiAction[] = [];
  let popoverState: FilterPopoverStateLike = { columnKey: column.key, draftValue: '', numberDraft: null, ...state };
  const commands = createFilterPopoverCommands<Row>();
  const close = vi.fn();
  const sync = () => commands.update(args());
  const args = (): FilterPopoverCommandsArgs<Row> => ({
    filterPopoverState: popoverState,
    openedFilterColumn: column,
    openedFilterType: filterType,
    columnFilters: filters,
    derived,
    dispatch: (action) => {
      actions.push(action);
    },
    closeColumnFilterPopover: close,
    updateNumberDraft: (draft) => {
      popoverState = { ...popoverState, numberDraft: draft };
      sync();
    },
    updateTextDraft: (draft) => {
      popoverState = { ...popoverState, textDraft: draft };
      sync();
    },
    updateDateDraft: (draft) => {
      popoverState = { ...popoverState, dateDraft: draft };
      sync();
    },
    updateSecondDraft: (next) => {
      popoverState = { ...popoverState, second: next };
      sync();
    },
    patchDrafts: (patch) => {
      popoverState = { ...popoverState, ...patch };
      sync();
    },
  });
  sync();
  return { commands, actions, state: () => popoverState, close };
};

describe('フィルター画面のコマンド', () => {
  it('number: 「＋ 条件を追加」は下書きだけ・適用で 2 つ目も書く', () => {
    const t = setup('price', { numberDraft: { operator: 'gte', value1: '1000', value2: '' } });
    t.commands.handleSecondConditionAdd();
    expect(t.state().second).toEqual(second({ number: { operator: 'gte', value1: '', value2: '' } }));
    expect(t.actions).toEqual([]);
    t.commands.handleSecondConditionChange(second({ join: 'and', number: { operator: 'lt', value1: '50000', value2: '' } }));
    expect(t.actions).toEqual([]);
    t.commands.applyFilterPopoverValue();
    expect(t.actions).toEqual([
      {
        type: 'filter/setColumn',
        columnKey: 'amount',
        value: {
          kind: 'number',
          raw: '1000 以上',
          parsed: { mode: 'comparison', operator: '>=', value: 1000 },
          second: { join: 'and', condition: { mode: 'comparison', operator: '<', value: 50000 } },
        },
      },
    ]);
    expect(t.close).toHaveBeenCalled();
  });

  it('text: 条件の選択の列は mode と 2 つ目を書く・どちらも空なら外す', () => {
    const t = setup('name', {
      textDraft: { operator: 'equals', value: 'ペン' },
      second: second({ join: 'or', text: { operator: 'startsWith', value: 'ノート' } }),
    });
    t.commands.applyFilterPopoverValue();
    expect(t.actions.at(-1)).toEqual({
      type: 'filter/setColumn',
      columnKey: 'name',
      value: { kind: 'text', value: 'ペン', mode: 'equals', second: { join: 'or', condition: { mode: 'startsWith', value: 'ノート' } } },
    });
    const empty = setup('name', { textDraft: { operator: 'contains', value: '' } });
    empty.commands.applyFilterPopoverValue();
    expect(empty.actions).toEqual([{ type: 'filter/clearColumn', columnKey: 'name' }]);
    // 条件の選択を出さない text の列は今までどおり(入力欄の文字)。
    const plain = setup('name', { draftValue: ' a ' });
    plain.commands.applyFilterPopoverValue();
    expect(plain.actions).toEqual([{ type: 'filter/setColumn', columnKey: 'name', value: { kind: 'text', value: 'a' } }]);
  });

  it('複合: 2 つ目を変えるとすぐ適用し、選んだ値も残す・× で 2 つ目を外す', () => {
    const filters: Record<string, ColumnFilterValue> = {
      amount: { kind: 'numberSet', condition: { mode: 'comparison', operator: '<', value: 10 }, set: { values: ['5'] } },
    };
    const t = setup('amount', { numberDraft: { operator: 'lt', value1: '10', value2: '' } }, filters);
    t.commands.handleSecondConditionAdd();
    expect(t.actions).toEqual([]);
    t.commands.handleSecondConditionChange(second({ join: 'or', number: { operator: 'gt', value1: '1000', value2: '' } }), { commit: false });
    expect(t.actions).toEqual([]);
    t.commands.handleSecondConditionChange(second({ join: 'or', number: { operator: 'gt', value1: '1000', value2: '' } }));
    expect(t.actions.at(-1)).toEqual({
      type: 'filter/setColumn',
      columnKey: 'amount',
      value: {
        kind: 'numberSet',
        condition: { mode: 'comparison', operator: '<', value: 10 },
        set: { values: ['5'] },
        second: { join: 'or', condition: { mode: 'comparison', operator: '>', value: 1000 } },
      },
    });
    // 1 つ目を変えても 2 つ目は残る。
    t.commands.handleNumberConditionDraftChange({ operator: 'lt', value1: '20', value2: '' });
    expect(t.actions.at(-1)).toMatchObject({ value: { condition: { value: 20 }, second: { join: 'or' } } });
    t.commands.handleSecondConditionRemove();
    expect(t.state().second).toBeNull();
    expect(t.actions.at(-1)).toEqual({
      type: 'filter/setColumn',
      columnKey: 'amount',
      value: { kind: 'numberSet', condition: { mode: 'comparison', operator: '<', value: 20 }, set: { values: ['5'] } },
    });
  });

  it('複合: 1 つ目を消したら 2 つ目を 1 つ目へ上げる', () => {
    const filters: Record<string, ColumnFilterValue> = {
      day: {
        kind: 'dateSet',
        condition: { mode: 'onOrAfter', value: '2026-12-01' },
        set: null,
        second: { join: 'and', condition: { mode: 'preset', preset: 'thisMonth' } },
      },
    };
    const t = setup(
      'day',
      {
        dateDraft: { operator: 'onOrAfter', value1: '2026-12-01', value2: '', preset: null },
        second: second({ date: { operator: 'range', value1: '', value2: '', preset: 'thisMonth' } }),
      },
      filters,
    );
    t.commands.handleComboConditionClear();
    expect(t.state().dateDraft).toEqual({ operator: 'range', value1: '', value2: '', preset: 'thisMonth' });
    expect(t.state().second).toBeNull();
    expect(t.actions.at(-1)).toEqual({
      type: 'filter/setColumn',
      columnKey: 'day',
      value: { kind: 'dateSet', condition: { mode: 'preset', preset: 'thisMonth' }, set: null },
    });
  });

  it('複合: 値を選び直しても 2 つ目を残す・クリアは 2 つ目も消す', () => {
    const filters: Record<string, ColumnFilterValue> = {
      amount: {
        kind: 'numberSet',
        condition: { mode: 'comparison', operator: '<', value: 10 },
        set: null,
        second: { join: 'or', condition: { mode: 'blank' } },
      },
    };
    const t = setup('amount', { second: second({ join: 'or', number: { operator: 'blank', value1: '', value2: '' } }) }, filters);
    t.commands.handleComboSelectionClear();
    expect(t.actions.at(-1)).toEqual({ type: 'filter/setColumn', columnKey: 'amount', value: filters.amount });
    t.commands.clearSetFilterPopoverValue();
    expect(t.actions.at(-1)).toEqual({ type: 'filter/clearColumn', columnKey: 'amount' });
    expect(t.state().second).toBeNull();
  });
});