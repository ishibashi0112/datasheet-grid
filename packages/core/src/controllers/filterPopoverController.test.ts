// 追加(非依存化 ③-16): filterPopoverController のテストです(React 非依存で直接呼ぶ)。
//   hooks/useFilterPopoverController.test.ts(特性テスト 3 件)と対になり、こちらは開いている列の解決
//   (純関数)、update 前の no-op、二重 rAF での入力欄フォーカス、dispose を固定します。
// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createFilterPopoverController,
  resolveOpenedFilterColumn,
} from './filterPopoverController';
import type { ColumnFilterValue, GridColumn } from '../model/gridTypes.unbound';

let rafCallbacks: FrameRequestCallback[] = [];
beforeEach(() => {
  rafCallbacks = [];
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    rafCallbacks.push(cb);
    return rafCallbacks.length;
  });
  vi.stubGlobal('cancelAnimationFrame', () => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});
const flushRaf = () => {
  for (let i = 0; i < 2; i += 1) {
    const pending = rafCallbacks.splice(0);
    for (const cb of pending) cb(0);
  }
};

const columns: GridColumn<unknown>[] = [
  { key: 'name', title: '名前', width: 120, filterType: 'text' },
  { key: 'qty', title: '数量', width: 80, filterType: 'auto' },
];

describe('resolveOpenedFilterColumn', () => {
  it('閉じているときは null、開いた種別が列定義と違えば filterType を上書きした列を返す', () => {
    expect(resolveOpenedFilterColumn(columns, null)).toBeNull();
    const state = {
      columnKey: 'qty',
      filterType: 'number' as const,
      draftValue: '',
      numberDraft: null,
      textDraft: null,
      dateDraft: null,
      filterConditions: 1 as const,
      second: null,
    };
    expect(resolveOpenedFilterColumn(columns, state)).toMatchObject({ key: 'qty', filterType: 'number' });
    expect(resolveOpenedFilterColumn(columns, { ...state, columnKey: 'name', filterType: 'text' })).toBe(columns[0]);
    expect(resolveOpenedFilterColumn(columns, { ...state, columnKey: 'missing' })).toBeNull();
  });
});

describe('createFilterPopoverController', () => {
  it('update 前は開けない。開いて配置が決まると二重 rAF でテキスト入力の末尾へフォーカスし、dispose で後始末する', () => {
    const c = createFilterPopoverController<unknown>();
    c.open(columns[0]);
    expect(c.getSnapshot().state).toBeNull();

    const root = document.createElement('div');
    const cell = document.createElement('div');
    cell.dataset.ssgColKey = 'name';
    root.appendChild(cell);
    document.body.appendChild(root);
    const args = {
      visibleColumns: columns,
      columnFilterValues: {},
      enableColumnFilter: true,
      gridRootRef: { current: root },
    };
    c.update(args);
    c.open(columns[0]);
    expect(c.getSnapshot().state?.columnKey).toBe('name');
    expect(c.getSnapshot().layout).toMatchObject({ width: 240 });

    const panel = document.createElement('div');
    const input = document.createElement('input');
    input.type = 'text';
    input.value = 'abc';
    panel.appendChild(input);
    document.body.appendChild(panel);
    c.panelRef.current = panel;
    c.textInputRef.current = input;
    // レンダー後の update でフォーカスを予約 → 二重 rAF 後に末尾へ。
    c.update(args);
    expect(document.activeElement).not.toBe(input);
    flushRaf();
    expect(document.activeElement).toBe(input);
    expect(input.selectionStart).toBe(3);

    c.updateDraft('zzz');
    expect(c.getSnapshot().state?.draftValue).toBe('zzz');
    c.dispose();
    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    expect(c.getSnapshot().state?.columnKey).toBe('name');
  });

  // 追加(1.0.2 / 2026-11-09 実アプリの総点検 L-10): タッチが主の端末では入力欄ではなくポップオーバーそのものへフォーカスする
  //   (ソフトキーボードが値の一覧を覆わないように)。
  it('pointer: coarse の端末では、開いたときのフォーカスを入力欄ではなくパネルへ置く', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(pointer: coarse)', media: query }));
    const c = createFilterPopoverController<unknown>();
    const root = document.createElement('div');
    const cell = document.createElement('div');
    cell.dataset.ssgColKey = 'name';
    root.appendChild(cell);
    document.body.appendChild(root);
    const args = { visibleColumns: columns, columnFilterValues: {}, enableColumnFilter: true, gridRootRef: { current: root } };
    c.update(args);
    c.open(columns[0]);
    const panel = document.createElement('div');
    panel.tabIndex = -1;
    const input = document.createElement('input');
    input.type = 'text';
    panel.appendChild(input);
    document.body.appendChild(panel);
    c.panelRef.current = panel;
    c.textInputRef.current = input;
    c.update(args);
    flushRaf();
    expect(document.activeElement).toBe(panel);
    c.dispose();
  });

  // 追加(lazy-popups): ポップオーバー部品の遅延読み込み中に開かれた(パネル未描画の)ときは予約せず、
  //   読み込み後の描画で呼ばれる update で予約する(初回オープンでも入力欄へフォーカスが入る)。
  it('パネルが未描画の間はフォーカスを予約せず、描画後の update で予約する', () => {
    const c = createFilterPopoverController<unknown>();
    const root = document.createElement('div');
    const cell = document.createElement('div');
    cell.dataset.ssgColKey = 'name';
    root.appendChild(cell);
    document.body.appendChild(root);
    const args = {
      visibleColumns: columns,
      columnFilterValues: {},
      enableColumnFilter: true,
      gridRootRef: { current: root },
    };
    c.update(args);
    c.open(columns[0]);
    // 部品の読み込み中: パネルが無いまま再描画が続いても予約しない。
    c.update(args);
    expect(rafCallbacks).toHaveLength(0);

    const panel = document.createElement('div');
    const input = document.createElement('input');
    input.type = 'text';
    panel.appendChild(input);
    document.body.appendChild(panel);
    c.panelRef.current = panel;
    c.textInputRef.current = input;
    c.update(args);
    expect(document.activeElement).not.toBe(input);
    flushRaf();
    expect(document.activeElement).toBe(input);
    c.dispose();
  });

  // 追加(lazy-popups): パネルが未描画の間(部品の遅延読み込み中)だけ、window の Escape で閉じる。
  it('パネルが未描画の間は Escape で閉じ、描画後の Escape はパネル側に任せる', () => {
    const c = createFilterPopoverController<unknown>();
    const root = document.createElement('div');
    const cell = document.createElement('div');
    cell.dataset.ssgColKey = 'name';
    root.appendChild(cell);
    document.body.appendChild(root);
    c.update({ visibleColumns: columns, columnFilterValues: {}, enableColumnFilter: true, gridRootRef: { current: root } });

    c.open(columns[0]);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(c.getSnapshot().state).toBeNull();

    c.open(columns[0]);
    c.panelRef.current = document.createElement('div');
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(c.getSnapshot().state?.columnKey).toBe('name');
    c.dispose();
  });

  // 追加(audit C-4): 開いたまま横スクロールでアンカーのヘッダーセルが外れても、左上へ飛ばない。
  it('アンカーが DOM から外れたら同じ列のセルを探し直し、無ければ直前の位置のまま', () => {
    const c = createFilterPopoverController<unknown>();
    const root = document.createElement('div');
    const makeCell = (rect: { top: number; left: number; width: number; height: number }) => {
      const cell = document.createElement('div');
      cell.dataset.ssgColKey = 'name';
      cell.getBoundingClientRect = () =>
        (cell.isConnected
          ? { ...rect, right: rect.left + rect.width, bottom: rect.top + rect.height, x: rect.left, y: rect.top }
          : { top: 0, left: 0, width: 0, height: 0, right: 0, bottom: 0, x: 0, y: 0 }) as DOMRect;
      return cell;
    };
    const first = makeCell({ top: 100, left: 300, width: 120, height: 32 });
    root.appendChild(first);
    document.body.appendChild(root);
    c.update({ visibleColumns: columns, columnFilterValues: {}, enableColumnFilter: true, gridRootRef: { current: root } });
    c.open(columns[0]);
    const opened = c.getSnapshot().layout;
    expect(opened).not.toBeNull();
    expect(opened?.top).toBeGreaterThan(100);

    // 横の仮想化でセルが外れる → scroll で再配置しても位置を保つ(閉じない)。
    first.remove();
    window.dispatchEvent(new Event('scroll'));
    expect(c.getSnapshot().layout).toEqual(opened);
    expect(c.getSnapshot().state?.columnKey).toBe('name');

    // 同じ列のセルが別の位置で描かれ直したら、そちらへ付いていく。
    const second = makeCell({ top: 100, left: 500, width: 120, height: 32 });
    root.appendChild(second);
    window.dispatchEvent(new Event('scroll'));
    const moved = c.getSnapshot().layout;
    expect(moved?.top).toBe(opened?.top);
    expect(moved?.left).not.toBe(opened?.left);
    c.dispose();
  });
});

// 追加(1.17.0 の実アプリの点検 HF3-02 / HF2-01): 入れたい欄がまだ無いときのフォーカスと、フォーカスを戻さずに閉じる。
describe('フォーカスの行き先(1.17.0 の実アプリの点検)', () => {
  const selectColumns: GridColumn<unknown>[] = [{ key: 'status', title: '状態', width: 120, filterType: 'select' }];
  const setup = () => {
    const c = createFilterPopoverController<unknown>();
    const root = document.createElement('div');
    root.tabIndex = -1;
    const cell = document.createElement('div');
    cell.dataset.ssgColKey = 'status';
    root.appendChild(cell);
    document.body.appendChild(root);
    const args = { visibleColumns: selectColumns, columnFilterValues: {}, enableColumnFilter: true, gridRootRef: { current: root } };
    c.update(args);
    c.open(selectColumns[0]!);
    const panel = document.createElement('div');
    panel.tabIndex = -1;
    document.body.appendChild(panel);
    c.panelRef.current = panel;
    c.update(args);
    return { c, args, panel, root };
  };

  it('select がまだ描かれていない(候補を集めている)間はパネルへ置き、描かれたら select へ移す', () => {
    const { c, args, panel } = setup();
    flushRaf();
    expect(document.activeElement).toBe(panel);
    const select = document.createElement('select');
    panel.appendChild(select);
    c.selectRef.current = select;
    c.update(args);
    expect(document.activeElement).toBe(select);
    c.dispose();
  });

  it('update が呼ばれなくても、パネルの中に select が描かれたら移す(Solid 版は候補が届いても update を呼ばない)', async () => {
    const { c, panel } = setup();
    flushRaf();
    expect(document.activeElement).toBe(panel);
    const select = document.createElement('select');
    c.selectRef.current = select;
    panel.appendChild(select);
    await Promise.resolve();
    expect(document.activeElement).toBe(select);
    c.dispose();
  });

  it('パネルからフォーカスが動いていたら、描かれた select へ移さない', () => {
    const { c, args, panel } = setup();
    flushRaf();
    expect(document.activeElement).toBe(panel);
    const other = document.createElement('button');
    document.body.appendChild(other);
    other.focus();
    const select = document.createElement('select');
    panel.appendChild(select);
    c.selectRef.current = select;
    c.update(args);
    expect(document.activeElement).toBe(other);
    c.dispose();
  });

  it("close('none') はフォーカスを戻さない(見出しのフィルター欄を押して閉じたとき)", () => {
    const { c, panel } = setup();
    flushRaf();
    expect(document.activeElement).toBe(panel);
    c.close('none');
    expect(c.getSnapshot().state).toBeNull();
    expect(document.activeElement).toBe(panel);
    c.dispose();
  });
});

describe('2 つの条件(1.17.0)', () => {
  it('開いたとき、2 つ目の下書きと text の条件の選択を記述子と条件の数から作る', () => {
    const c = createFilterPopoverController<unknown>();
    const root = document.createElement('div');
    document.body.appendChild(root);
    const update = (columnFilterValues: Record<string, ColumnFilterValue>, conditions: 1 | 2) =>
      c.update({
        visibleColumns: columns,
        columnFilterValues,
        enableColumnFilter: true,
        gridRootRef: { current: root },
        resolveColumnFilterType: () => 'number',
        resolveFilterConditions: () => conditions,
      });
    // text の列: 1 つの条件で「含む」なら今までどおり(条件の選択なし)。
    update({ name: { kind: 'text', value: 'a' } }, 1);
    c.open(columns[0]);
    expect(c.getSnapshot().state).toMatchObject({ filterConditions: 1, textDraft: null, second: null, draftValue: 'a' });
    c.close();
    // 2 つの条件の列か「含む」以外の条件なら条件の選択と 2 つ目。
    update({ name: { kind: 'text', value: 'a', mode: 'equals', second: { join: 'or', condition: { mode: 'blank' } } } }, 1);
    c.open(columns[0]);
    expect(c.getSnapshot().state).toMatchObject({
      textDraft: { operator: 'equals', value: 'a' },
      second: { join: 'or', text: { operator: 'blank', value: '' }, number: null, date: null },
    });
    c.close();
    update({}, 2);
    c.open(columns[0]);
    expect(c.getSnapshot().state).toMatchObject({ filterConditions: 2, textDraft: { operator: 'contains', value: '' }, second: null });
    // auto の列(number と推定)。
    c.close();
    update({ qty: { kind: 'number', raw: '5 未満', parsed: { mode: 'comparison', operator: '<', value: 5 }, second: { join: 'and', condition: { mode: 'notBlank' } } } }, 2);
    c.open(columns[1]);
    expect(c.getSnapshot().state).toMatchObject({
      filterType: 'number',
      numberDraft: { operator: 'lt', value1: '5' },
      second: { join: 'and', number: { operator: 'notBlank' } },
    });
    c.updateSecondDraft(null);
    expect(c.getSnapshot().state?.second).toBeNull();
    c.patchDrafts({ numberDraft: { operator: 'gt', value1: '1', value2: '' } });
    expect(c.getSnapshot().state?.numberDraft).toEqual({ operator: 'gt', value1: '1', value2: '' });
    c.dispose();
  });
});