// 追加(1.17.0 / 見出しのフィルター欄): 欄のコントローラ(待ち・Enter・IME・読めない印・書き直し・キー)。
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ColumnFilterValue } from '../model/gridTypes.unbound';
import {
  HEADER_FILTER_DEBOUNCE_MS,
  createHeaderFilterController,
  type HeaderFilterColumnInfo,
  type HeaderFilterControllerArgs,
  type HeaderFilterGridTarget,
  type HeaderFilterKeyEventLike,
  withFocusedHeaderFilterEntry,
} from './headerFilterController';

const columns: HeaderFilterColumnInfo[] = [
  { key: 'name', field: 'text', filterType: 'text', withOperators: false },
  { key: 'price', field: 'number', filterType: 'number', withOperators: false },
  { key: 'status', field: 'choice', filterType: 'select', withOperators: false },
  { key: 'qty', field: 'number', filterType: 'numberSet', withOperators: true },
];

const setup = (initial: Record<string, ColumnFilterValue> = {}, overrides: Partial<HeaderFilterControllerArgs> = {}) => {
  let filters: Record<string, ColumnFilterValue> = { ...initial };
  const calls: string[] = [];
  const focusGrid = vi.fn<(target: HeaderFilterGridTarget) => void>();
  const focusField = vi.fn<(columnKey: string) => void>();
  const openPopover = vi.fn<(columnKey: string) => void>();
  const controller = createHeaderFilterController({ now: () => new Date(2026, 11, 7, 12) });
  const sync = () => controller.update(argsOf());
  const argsOf = (): HeaderFilterControllerArgs => ({
    columns,
    columnFilters: filters,
    setColumnFilter: (columnKey, value) => {
      calls.push(`set ${columnKey}`);
      filters = { ...filters, [columnKey]: value };
      sync();
    },
    clearColumnFilter: (columnKey) => {
      calls.push(`clear ${columnKey}`);
      const next = { ...filters };
      delete next[columnKey];
      filters = next;
      sync();
    },
    focusField,
    focusGrid,
    openPopover,
    ...overrides,
  });
  sync();
  return {
    controller,
    calls,
    focusGrid,
    focusField,
    openPopover,
    filters: () => filters,
    setFilters: (next: Record<string, ColumnFilterValue>) => {
      filters = next;
      sync();
    },
    view: (columnKey: string) => controller.viewOf(columns.find((column) => column.key === columnKey)!),
  };
};

const key = (name: string, init: Partial<HeaderFilterKeyEventLike> = {}): HeaderFilterKeyEventLike & { prevented: boolean } => {
  const event = {
    key: name,
    shiftKey: false,
    altKey: false,
    prevented: false,
    preventDefault: () => {
      event.prevented = true;
    },
    ...init,
  };
  return event;
};

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('打って待つ / Enter', () => {
  it('打ち終えて 300ms 後に適用する(打つたびに待ち直す)', () => {
    const t = setup();
    t.controller.focus('price');
    t.controller.input('price', '>');
    vi.advanceTimersByTime(HEADER_FILTER_DEBOUNCE_MS - 1);
    t.controller.input('price', '>1000');
    vi.advanceTimersByTime(HEADER_FILTER_DEBOUNCE_MS - 1);
    expect(t.calls).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(t.calls).toEqual(['set price']);
    expect(t.filters().price).toEqual({ kind: 'number', raw: '1000 より大きい', parsed: { mode: 'comparison', operator: '>', value: 1000 } });
    // 適用した後もフォーカスのある間は打った文字のまま。
    expect(t.view('price')).toEqual({ type: 'input', text: '>1000', operator: null, invalid: false, active: true });
  });

  it('Enter はすぐ適用して欄に留まる', () => {
    const t = setup();
    t.controller.focus('name');
    t.controller.input('name', 'ペン');
    const event = key('Enter');
    expect(t.controller.keyDown('name', event)).toBe(true);
    expect(event.prevented).toBe(true);
    expect(t.calls).toEqual(['set name']);
    vi.advanceTimersByTime(1000);
    expect(t.calls).toEqual(['set name']);
    expect(t.focusGrid).not.toHaveBeenCalled();
  });

  it('同じ条件なら書かない・空にすると外す', () => {
    const t = setup({ name: { kind: 'text', value: 'ペン' } });
    t.controller.focus('name');
    t.controller.input('name', ' ペン ');
    vi.advanceTimersByTime(HEADER_FILTER_DEBOUNCE_MS);
    expect(t.calls).toEqual([]);
    t.controller.input('name', '');
    vi.advanceTimersByTime(HEADER_FILTER_DEBOUNCE_MS);
    expect(t.calls).toEqual(['clear name']);
    expect(t.filters().name).toBeUndefined();
  });

  it('IME の変換中は適用せず、確定してから待つ', () => {
    const t = setup();
    t.controller.focus('name');
    t.controller.compositionStart('name');
    t.controller.input('name', 'ぺ');
    t.controller.input('name', 'ぺん');
    vi.advanceTimersByTime(1000);
    t.controller.keyDown('name', key('Enter', { isComposing: true }));
    expect(t.calls).toEqual([]);
    t.controller.compositionEnd('name', 'ペン');
    vi.advanceTimersByTime(HEADER_FILTER_DEBOUNCE_MS);
    expect(t.calls).toEqual(['set name']);
    expect(t.filters().name).toEqual({ kind: 'text', value: 'ペン' });
  });
});

describe('読めない式', () => {
  it('適用せず印を付け、離れたら記述子の書き方へ戻す', () => {
    const t = setup({ price: { kind: 'number', raw: '5 以上', parsed: { mode: 'comparison', operator: '>=', value: 5 } } });
    t.controller.focus('price');
    expect(t.view('price')).toMatchObject({ type: 'input', text: '>=5', invalid: false });
    t.controller.input('price', '>=abc');
    vi.advanceTimersByTime(HEADER_FILTER_DEBOUNCE_MS);
    expect(t.calls).toEqual([]);
    expect(t.view('price')).toMatchObject({ type: 'input', text: '>=abc', invalid: true, active: true });
    // 打ち直すと印は消え、読めれば適用する。
    t.controller.input('price', '>=ab');
    expect(t.view('price')).toMatchObject({ invalid: false });
    vi.advanceTimersByTime(HEADER_FILTER_DEBOUNCE_MS);
    expect(t.view('price')).toMatchObject({ invalid: true });
    t.controller.blur('price');
    expect(t.calls).toEqual([]);
    expect(t.view('price')).toEqual({ type: 'input', text: '>=5', operator: null, invalid: false, active: true });
  });
});

describe('離れたとき', () => {
  it('待っている文字を適用し、記述子の書き方へ戻す', () => {
    const t = setup();
    t.controller.focus('price');
    t.controller.input('price', '＝１，０００');
    t.controller.blur('price');
    expect(t.calls).toEqual(['set price']);
    expect(t.view('price')).toEqual({ type: 'input', text: '1000', operator: null, invalid: false, active: true });
    expect(t.controller.getSnapshot()).toEqual({ focusedColumnKey: null, draft: null });
  });

  it('ほかの欄へ移ると前の欄の待っている文字を適用する', () => {
    const t = setup();
    t.controller.focus('name');
    t.controller.input('name', 'a');
    t.controller.focus('price');
    expect(t.calls).toEqual(['set name']);
    vi.advanceTimersByTime(1000);
    expect(t.calls).toEqual(['set name']);
    expect(t.controller.getSnapshot().focusedColumnKey).toBe('price');
  });
});

describe('ほかの所の変更', () => {
  it('打っていなければ書き直し、打っている途中なら書き直さない', () => {
    const t = setup();
    t.controller.focus('price');
    t.setFilters({ price: { kind: 'number', raw: '', parsed: { mode: 'range', min: 1, max: 2 } } });
    expect(t.view('price')).toMatchObject({ type: 'input', text: '1..2' });
    t.controller.input('price', '3');
    t.setFilters({ price: { kind: 'number', raw: '', parsed: { mode: 'comparison', operator: '<', value: 9 } } });
    expect(t.view('price')).toMatchObject({ type: 'input', text: '3' });
    vi.advanceTimersByTime(HEADER_FILTER_DEBOUNCE_MS);
    expect(t.filters().price).toMatchObject({ parsed: { mode: 'comparison', operator: '=', value: 3 } });
  });

  it('欄で表せなくなったら要約(打ちかけを捨てる)', () => {
    const t = setup();
    t.controller.focus('price');
    t.setFilters({
      price: { kind: 'number', raw: '1 より大きい', parsed: { mode: 'comparison', operator: '>', value: 1 }, second: { join: 'or', condition: { mode: 'blank' } } },
    });
    expect(t.view('price')).toEqual({ type: 'summary', active: true });
    expect(t.controller.getSnapshot().draft).toBeNull();
    // 要約の欄には打てない。
    t.controller.input('price', '5');
    vi.advanceTimersByTime(1000);
    expect(t.calls).toEqual([]);
  });

  it('欄が無くなったら打ちかけを捨てる', () => {
    const t = setup();
    t.controller.focus('name');
    t.controller.input('name', 'x');
    t.controller.update({
      columns: columns.filter((column) => column.key !== 'name'),
      columnFilters: {},
      setColumnFilter: () => {},
      clearColumnFilter: () => {},
      focusField: () => {},
      focusGrid: () => {},
      openPopover: () => {},
    });
    vi.advanceTimersByTime(1000);
    expect(t.calls).toEqual([]);
    expect(t.controller.getSnapshot().draft).toBeNull();
  });
});

describe('条件のボタン', () => {
  it('条件を選ぶとすぐ適用し、空白は値を読まない', () => {
    const t = setup({ qty: { kind: 'numberSet', condition: null, set: { values: ['1'] } } });
    expect(t.view('qty')).toMatchObject({ type: 'input', text: '', operator: 'eq' });
    t.controller.focus('qty');
    t.controller.input('qty', '10');
    t.controller.setOperator('qty', 'gte');
    expect(t.filters().qty).toEqual({ kind: 'numberSet', condition: { mode: 'comparison', operator: '>=', value: 10 }, set: { values: ['1'] } });
    t.controller.setOperator('qty', 'blank');
    expect(t.filters().qty).toEqual({ kind: 'numberSet', condition: { mode: 'blank' }, set: { values: ['1'] } });
    expect(t.view('qty')).toMatchObject({ text: '', operator: 'blank' });
    // 空白から値のある条件へ戻すと値は空 = 条件だけ外す(選んだ値は残る)。
    t.controller.setOperator('qty', 'lt');
    expect(t.filters().qty).toEqual({ kind: 'numberSet', condition: null, set: { values: ['1'] } });
    expect(t.controller.getSnapshot().focusedColumnKey).toBe('qty');
  });
});

describe('×', () => {
  it('欄の × は空にする(複合は条件だけ)・空白の条件は既定へ戻す', () => {
    const t = setup({ qty: { kind: 'numberSet', condition: { mode: 'blank' }, set: { values: ['1'] } } });
    t.controller.clear('qty');
    expect(t.filters().qty).toEqual({ kind: 'numberSet', condition: null, set: { values: ['1'] } });
    expect(t.view('qty')).toMatchObject({ text: '', operator: 'eq' });
  });

  it('要約と選ぶ型の × は列のフィルターを外す', () => {
    const t = setup({
      price: { kind: 'number', raw: '(空白)', parsed: { mode: 'blank' } },
      status: { kind: 'select', value: 'a' },
    });
    expect(t.view('price')).toEqual({ type: 'summary', active: true });
    expect(t.view('status')).toEqual({ type: 'choice', active: true });
    t.controller.clear('price');
    t.controller.clear('status');
    expect(t.calls).toEqual(['clear price', 'clear status']);
    expect(t.filters()).toEqual({});
  });
});

describe('キー', () => {
  it('Esc は打ちかけを戻して表へ(アクティブセルはそのまま)', () => {
    const t = setup();
    t.controller.focus('name');
    t.controller.input('name', 'abc');
    expect(t.controller.keyDown('name', key('Escape'))).toBe(true);
    t.controller.blur('name');
    vi.advanceTimersByTime(1000);
    expect(t.calls).toEqual([]);
    expect(t.focusGrid).toHaveBeenCalledWith({ kind: 'keep' });
    expect(t.view('name')).toMatchObject({ text: '' });
  });

  it('↓ は表の 1 行目の同じ列・Alt+↓ はフィルター画面', () => {
    const t = setup();
    t.controller.focus('price');
    t.controller.keyDown('price', key('ArrowDown'));
    expect(t.focusGrid).toHaveBeenCalledWith({ kind: 'column', columnKey: 'price' });
    t.controller.keyDown('price', key('ArrowDown', { altKey: true }));
    expect(t.openPopover).toHaveBeenCalledWith('price');
    expect(t.controller.keyDown('price', key('ArrowDown', { ctrlKey: true }))).toBe(false);
  });

  it('Tab / Shift+Tab は次・前の欄、端では表へ', () => {
    const t = setup();
    t.controller.keyDown('name', key('Tab'));
    expect(t.focusField).toHaveBeenLastCalledWith('price');
    t.controller.keyDown('price', key('Tab'));
    expect(t.focusField).toHaveBeenLastCalledWith('status');
    t.controller.keyDown('qty', key('Tab'));
    expect(t.focusGrid).toHaveBeenLastCalledWith({ kind: 'firstColumn' });
    t.controller.keyDown('price', key('Tab', { shiftKey: true }));
    expect(t.focusField).toHaveBeenLastCalledWith('name');
    t.controller.keyDown('name', key('Tab', { shiftKey: true }));
    expect(t.focusGrid).toHaveBeenLastCalledWith({ kind: 'keep' });
  });

  it('選ぶ型の Enter はフィルター画面・ほかのキーは割り当てない', () => {
    const t = setup();
    expect(t.controller.keyDown('status', key('Enter'))).toBe(true);
    expect(t.openPopover).toHaveBeenCalledWith('status');
    const event = key('a');
    expect(t.controller.keyDown('name', event)).toBe(false);
    expect(event.prevented).toBe(false);
    expect(t.controller.keyDown('name', key('Enter', { ctrlKey: true }))).toBe(false);
  });

  it('表の 1 行目の ↑ は欄のある列なら欄へ', () => {
    const t = setup();
    expect(t.controller.enterFromGrid('price')).toBe(true);
    expect(t.focusField).toHaveBeenCalledWith('price');
    expect(t.controller.enterFromGrid('memo')).toBe(false);
  });
});

describe('片付け', () => {
  it('dispose で待っている適用を止める', () => {
    const t = setup();
    t.controller.focus('name');
    t.controller.input('name', 'x');
    t.controller.dispose();
    vi.advanceTimersByTime(1000);
    expect(t.calls).toEqual([]);
  });
});

// 追加(1.17.0 のレビュー): 列が無くなったときのフォーカスのある欄と、横の仮想化で外れた欄の並び。
describe('見出しのフィルター欄: レビューの修正', () => {
  it('フォーカスのある欄の列が無くなったら、フォーカスのある欄も外す(欄の段を外したときも)', () => {
    const { controller } = setup();
    // 選ぶ型の列(打ちかけの無い欄)にフォーカス。
    controller.focus('status');
    expect(controller.getSnapshot().focusedColumnKey).toBe('status');
    controller.update({
      columns: [],
      columnFilters: {},
      setColumnFilter: () => {},
      clearColumnFilter: () => {},
      focusField: () => {},
      focusGrid: () => {},
      openPopover: () => {},
    });
    expect(controller.getSnapshot()).toEqual({ focusedColumnKey: null, draft: null });
  });

  it('横の仮想化で外れたフォーカスのある欄は、列の並びの位置へ差し込む(末尾へ足さない = レビュー B-1)', () => {
    const entry = (key: string, start: number) => ({ column: { key }, paneLocalStart: start });
    const pane = [entry('a', 0), entry('b', 100), entry('c', 200), entry('d', 300), entry('e', 400)];
    const keys = (list: readonly { column: { key: string } }[]) => list.map((item) => item.column.key);
    expect(keys(withFocusedHeaderFilterEntry(pane.slice(2, 4), pane, 'a'))).toEqual(['a', 'c', 'd']);
    expect(keys(withFocusedHeaderFilterEntry(pane.slice(0, 2), pane, 'e'))).toEqual(['a', 'b', 'e']);
    expect(keys(withFocusedHeaderFilterEntry(pane.slice(1, 4), pane, 'c'))).toEqual(['b', 'c', 'd']);
    expect(withFocusedHeaderFilterEntry(pane.slice(1, 3), pane, null)).toEqual(pane.slice(1, 3));
    expect(keys(withFocusedHeaderFilterEntry(pane.slice(1, 3), pane, 'zz'))).toEqual(['b', 'c']);
  });
});