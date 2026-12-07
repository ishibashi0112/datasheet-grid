// 追加(1.17.0 / 見出しのフィルター欄と 2 つの条件): 見出しのフィルター欄(headerFilters)の段と、列フィルターの画面の 2 つ目の条件
//   (filterConditions)の結合テストです。欄は列フィルターの記述子をそのまま読み書きします(core controllers/headerFilterController)。
// @vitest-environment jsdom
import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from 'vitest';
import { render, cleanup, act, fireEvent } from '@testing-library/react';
import { createRef } from 'react';

import { SpreadsheetGrid } from './SpreadsheetGrid';
import { installJsdomLayoutStubs } from './testing';
import type { GridColumn, GridFilterState, SpreadsheetGridHandle } from './model/gridTypes';

let restore: () => void;
beforeAll(() => {
  restore = installJsdomLayoutStubs();
});
afterAll(() => {
  restore();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

type Row = { id: number; name: string; qty: number; day: string; kind: string; memo: string };

const rows: Row[] = [
  { id: 1, name: 'alpha', qty: 5, day: '2026-12-01', kind: 'a', memo: 'x' },
  { id: 2, name: 'beta', qty: 12, day: '2026-12-05', kind: 'b', memo: 'y' },
  { id: 3, name: 'gamma', qty: 30, day: '2026-12-10', kind: 'a', memo: 'z' },
  { id: 4, name: 'alpine', qty: 50, day: '2026-12-20', kind: 'b', memo: 'w' },
];

const columns: GridColumn<Row>[] = [
  { key: 'name', title: '名前', width: 120, filterType: 'text' },
  { key: 'qty', title: '数量', width: 100, filterType: 'number' },
  { key: 'day', title: '日付', width: 120, filterType: 'dateSet' },
  {
    key: 'kind',
    title: '種類',
    width: 100,
    filterType: 'select',
    editor: { type: 'select', options: [{ value: 'a', label: 'エー' }, { value: 'b', label: 'ビー' }] },
  },
  // 欄の無い列(filterType なし)。
  { key: 'memo', title: 'メモ', width: 100 },
];

const wait = (ms: number) =>
  act(async () => {
    await new Promise<void>((resolve) => setTimeout(resolve, ms));
  });

const filterCell = (container: HTMLElement, key: string) =>
  container.querySelector<HTMLElement>(`.ssg-header-filter-row [data-ssg-header-filter-key="${key}"]`);
const filterInput = (container: HTMLElement, key: string) =>
  filterCell(container, key)?.querySelector<HTMLInputElement>('input.ssg-header-filter-input') ?? null;

const renderGrid = (props: Partial<Parameters<typeof SpreadsheetGrid<Row>>[0]> = {}) => {
  const ref = createRef<SpreadsheetGridHandle<Row>>();
  const onFiltersChange = vi.fn<(filters: GridFilterState) => void>();
  const view = render(
    <SpreadsheetGrid
      ref={ref}
      rows={rows}
      columns={columns}
      rowKeyGetter={(r) => r.id}
      headerFilters
      onFiltersChange={onFiltersChange}
      {...props}
    />,
  );
  return { ...view, ref, onFiltersChange };
};

const shownRows = (ref: { current: SpreadsheetGridHandle<Row> | null }) => ref.current?.getRowCounts().shown;

const typeInto = (input: HTMLInputElement, text: string) => {
  act(() => {
    input.focus();
    fireEvent.change(input, { target: { value: text } });
  });
};

describe('見出しのフィルター欄: 段と欄', () => {
  it('列見出しの下に欄の段を出し、filterType の無い列は空のセル。行の番号は 1 つずれる', () => {
    const { container } = renderGrid();
    const row = container.querySelector('.ssg-header-filter-row');
    expect(row).not.toBeNull();
    expect(row?.getAttribute('role')).toBe('row');
    expect(row?.getAttribute('aria-rowindex')).toBe('2');
    expect(filterInput(container, 'name')).not.toBeNull();
    expect(filterInput(container, 'qty')).not.toBeNull();
    // 選ぶ型の列はボタン、filterType の無い列は欄の無いセル。
    expect(filterCell(container, 'kind')?.querySelector('.ssg-header-filter-summary--choice')?.textContent).toContain('すべて');
    expect(filterCell(container, 'memo')?.classList.contains('ssg-header-filter-cell--empty')).toBe(true);
    expect(filterCell(container, 'memo')?.querySelector('[data-ssg-header-filter-primary]')).toBeNull();
    expect(container.querySelectorAll('.ssg-header-filter-row .ssg-header-filter-cell--empty')).toHaveLength(1);
    // 列見出し 1 + 欄 1 + データ行 4。
    expect(container.querySelector('[role="grid"]')?.getAttribute('aria-rowcount')).toBe('6');
    const firstBodyRow = container.querySelector('.ssg-body-row[data-row-key="1"]');
    expect(firstBodyRow?.getAttribute('aria-rowindex')).toBe('3');
    // 欄は Tab の順番に入れない。
    expect(filterInput(container, 'name')?.tabIndex).toBe(-1);
  });

  // 追加(1.17.0 のレビュー B-2): 欄の無い列のセルも列のキーを持つ(列のドラッグの live 方式で見出しと一緒に動かす)。見出しのセルを
  //   `.ssg-header-cell[data-ssg-col-key]` で引く利用側のために、欄のセルには data-ssg-col-key を付けない。
  it('欄のセルは data-ssg-header-filter-key に列のキー(欄の無い列も)、data-ssg-col-key は付けない', () => {
    const { container } = renderGrid();
    const cells = Array.from(container.querySelectorAll<HTMLElement>('.ssg-header-filter-row .ssg-header-filter-cell'));
    expect(cells.map((cell) => cell.dataset.ssgHeaderFilterKey)).toEqual(['name', 'qty', 'day', 'kind', 'memo']);
    expect(cells.every((cell) => !cell.hasAttribute('data-ssg-col-key'))).toBe(true);
    expect(container.querySelectorAll('.ssg-header-cell[data-ssg-col-key="qty"]')).toHaveLength(1);
  });

  it('headerFilters が無ければ段を出さない(今までどおり)', () => {
    const { container } = renderGrid({ headerFilters: undefined });
    expect(container.querySelector('.ssg-header-filter-row')).toBeNull();
    expect(container.querySelector('[role="grid"]')?.getAttribute('aria-rowcount')).toBe('5');
  });

  it('enableColumnFilter={false} では出さず、開発時に 1 回だけ知らせる', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { container } = renderGrid({ enableColumnFilter: false });
    expect(container.querySelector('.ssg-header-filter-row')).toBeNull();
    expect(warn.mock.calls.filter(([message]) => String(message).includes('headerFilters は enableColumnFilter={false}'))).toHaveLength(1);
  });

  it('headerFilterHeight で段の高さを決める', () => {
    const { container } = renderGrid({ headerFilterHeight: 44 });
    const row = container.querySelector<HTMLElement>('.ssg-header-filter-row');
    expect(row?.style.height).toBe('44px');
  });

  it('列の headerFilter: false は欄を出さない', () => {
    const { container } = renderGrid({
      columns: columns.map((column) => (column.key === 'qty' ? { ...column, headerFilter: false } : column)),
    });
    expect(filterCell(container, 'qty')?.classList.contains('ssg-header-filter-cell--empty')).toBe(true);
    expect(filterInput(container, 'qty')).toBeNull();
    expect(filterInput(container, 'name')).not.toBeNull();
  });
});

describe('見出しのフィルター欄: 打つと絞り込む', () => {
  it('文字の欄は打ち終えて 300ms 後に「含む」で絞り込む', async () => {
    const { container, ref, onFiltersChange } = renderGrid();
    typeInto(filterInput(container, 'name')!, 'alp');
    await wait(100);
    expect(shownRows(ref)).toBe(4);
    await wait(300);
    expect(shownRows(ref)).toBe(2);
    expect(onFiltersChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ columnFilters: { name: { kind: 'text', value: 'alp' } } }),
    );
    expect(filterCell(container, 'name')?.hasAttribute('data-ssg-filter-active')).toBe(true);
  });

  it('数の欄は式で絞り込み、Enter はすぐ適用する', () => {
    const { container, ref } = renderGrid();
    const input = filterInput(container, 'qty')!;
    typeInto(input, '>=12');
    act(() => {
      fireEvent.keyDown(input, { key: 'Enter' });
    });
    expect(shownRows(ref)).toBe(3);
    typeInto(input, '10..40');
    act(() => {
      fireEvent.keyDown(input, { key: 'Enter' });
    });
    expect(shownRows(ref)).toBe(2);
    expect(ref.current?.getState().filters.columnFilters.qty).toEqual(
      expect.objectContaining({ kind: 'number', parsed: { mode: 'range', min: 10, max: 40 } }),
    );
  });

  it('読めない式は適用せずに赤い印、欄を離れたら元の条件の書き方に戻す', () => {
    const { container, ref } = renderGrid();
    const input = filterInput(container, 'qty')!;
    typeInto(input, '>=12');
    act(() => {
      fireEvent.keyDown(input, { key: 'Enter' });
    });
    typeInto(input, '>>1');
    act(() => {
      fireEvent.keyDown(input, { key: 'Enter' });
    });
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.classList.contains('ssg-header-filter-input--invalid')).toBe(true);
    expect(shownRows(ref)).toBe(3);
    act(() => {
      fireEvent.blur(input);
      input.blur();
    });
    expect(filterInput(container, 'qty')?.value).toBe('>=12');
    expect(filterInput(container, 'qty')?.getAttribute('aria-invalid')).toBeNull();
  });

  it('× は欄を空にして条件を外す', () => {
    const { container, ref } = renderGrid();
    const input = filterInput(container, 'name')!;
    typeInto(input, 'beta');
    act(() => {
      fireEvent.keyDown(input, { key: 'Enter' });
    });
    expect(shownRows(ref)).toBe(1);
    const clear = filterCell(container, 'name')?.querySelector<HTMLButtonElement>('.ssg-header-filter-clear');
    expect(clear?.getAttribute('aria-label')).toBe('名前 の条件を消す');
    act(() => {
      fireEvent.click(clear!);
    });
    expect(shownRows(ref)).toBe(4);
    expect(ref.current?.getState().filters.columnFilters.name).toBeUndefined();
  });

  it('ほかの所(applyState)で変わった条件を欄に書く', () => {
    const { container, ref } = renderGrid();
    act(() => {
      ref.current?.applyState({ filters: { globalText: '', columnFilters: { name: { kind: 'text', value: 'gam' } } } });
    });
    expect(filterInput(container, 'name')?.value).toBe('gam');
  });

  it('欄で表せない条件(2 つ目の条件)は要約で、押すとフィルター画面、× で外す', async () => {
    const { container, ref } = renderGrid();
    act(() => {
      ref.current?.applyState({
        filters: {
          globalText: '',
          columnFilters: {
            qty: {
              kind: 'numberSet',
              condition: { mode: 'comparison', operator: '<', value: 10 },
              set: null,
              second: { join: 'or', condition: { mode: 'comparison', operator: '>', value: 40 } },
            },
          },
        },
      });
    });
    expect(shownRows(ref)).toBe(2);
    const summary = filterCell(container, 'qty')?.querySelector<HTMLButtonElement>('.ssg-header-filter-summary');
    expect(summary).not.toBeNull();
    expect(filterInput(container, 'qty')).toBeNull();
    act(() => {
      fireEvent.click(summary!);
    });
    await wait(0);
    expect(document.querySelector('.ssg-filter-popover')).not.toBeNull();
    act(() => {
      fireEvent.keyDown(document.querySelector('.ssg-filter-popover')!, { key: 'Escape' });
    });
    const clear = filterCell(container, 'qty')?.querySelector<HTMLButtonElement>('.ssg-header-filter-clear');
    act(() => {
      fireEvent.click(clear!);
    });
    expect(shownRows(ref)).toBe(4);
  });

  it('選ぶ型の列のボタンはフィルター画面を開き、選んだ値の名前を出す', async () => {
    const { container, ref } = renderGrid();
    const button = filterCell(container, 'kind')?.querySelector<HTMLButtonElement>('.ssg-header-filter-summary');
    expect(button).toBeDefined();
    act(() => {
      fireEvent.click(button!);
    });
    await wait(0);
    expect(document.querySelector('.ssg-filter-popover')).not.toBeNull();
    act(() => {
      fireEvent.keyDown(document.querySelector('.ssg-filter-popover')!, { key: 'Escape' });
    });
    act(() => {
      ref.current?.applyState({ filters: { globalText: '', columnFilters: { kind: { kind: 'select', value: 'b' } } } });
    });
    expect(filterCell(container, 'kind')?.textContent).toContain('ビー');
    expect(filterCell(container, 'kind')?.hasAttribute('data-ssg-filter-active')).toBe(true);
  });
});

describe('見出しのフィルター欄: 条件のボタン(operators)', () => {
  it('条件を選んで値を打つ。空白は値を打たずにすぐ絞る', () => {
    const { container, ref } = renderGrid({ headerFilters: { operators: true } });
    const cell = filterCell(container, 'qty')!;
    const select = cell.querySelector<HTMLSelectElement>('select.ssg-header-filter-operator-select')!;
    expect(select.getAttribute('aria-label')).toBe('数量 の条件の種類');
    act(() => {
      fireEvent.change(select, { target: { value: 'gt' } });
    });
    const input = filterInput(container, 'qty')!;
    typeInto(input, '20');
    act(() => {
      fireEvent.keyDown(input, { key: 'Enter' });
    });
    expect(shownRows(ref)).toBe(2);
    expect(cell.querySelector('.ssg-header-filter-operator-face')?.textContent).toBe('>');
    act(() => {
      fireEvent.change(select, { target: { value: 'notBlank' } });
    });
    expect(filterInput(container, 'qty')?.readOnly).toBe(true);
    expect(shownRows(ref)).toBe(4);
  });

  it('文字の列の条件(で始まる)は mode つきの記述子になる', () => {
    const { container, ref } = renderGrid({ headerFilters: { operators: true } });
    const select = filterCell(container, 'name')!.querySelector<HTMLSelectElement>('select')!;
    act(() => {
      fireEvent.change(select, { target: { value: 'startsWith' } });
    });
    const input = filterInput(container, 'name')!;
    typeInto(input, 'al');
    act(() => {
      fireEvent.keyDown(input, { key: 'Enter' });
    });
    expect(ref.current?.getState().filters.columnFilters.name).toEqual({ kind: 'text', value: 'al', mode: 'startsWith' });
    expect(shownRows(ref)).toBe(2);
  });
});

describe('見出しのフィルター欄: キー', () => {
  it('表の 1 行目の ↑ でその列の欄へ、欄の ↓ で表の 1 行目の同じ列へ戻る', async () => {
    const { container, ref } = renderGrid();
    const root = container.querySelector<HTMLElement>('.ssg-shell')!;
    act(() => {
      ref.current?.selectCell(0, 1);
      root.focus();
    });
    act(() => {
      fireEvent.keyDown(root, { key: 'ArrowUp' });
    });
    await wait(20);
    expect(document.activeElement).toBe(filterInput(container, 'qty'));
    act(() => {
      fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
    });
    expect(document.activeElement).toBe(root);
    expect(ref.current?.getState().filters.columnFilters).toEqual({});
    expect(container.querySelector('.ssg-active-cell-overlay, [data-ssg-active-cell]')).toBeDefined();
  });

  it('欄の Tab は次の欄へ(欄の無い列は飛ばす)、最後の欄の Tab は表の 1 行目の最初の列へ', async () => {
    const { container, ref } = renderGrid();
    act(() => {
      filterInput(container, 'qty')!.focus();
    });
    act(() => {
      fireEvent.keyDown(filterInput(container, 'qty')!, { key: 'Tab' });
    });
    await wait(20);
    // 次は日付(dateSet = 数の式の欄ではなく日付の式の欄)。
    expect(document.activeElement).toBe(filterInput(container, 'day'));
    act(() => {
      fireEvent.keyDown(document.activeElement!, { key: 'Tab' });
    });
    await wait(20);
    // 選ぶ型の列はボタン。
    expect(document.activeElement).toBe(filterCell(container, 'kind')?.querySelector('.ssg-header-filter-summary'));
    act(() => {
      fireEvent.keyDown(document.activeElement!, { key: 'Tab' });
    });
    expect(document.activeElement).toBe(container.querySelector('.ssg-shell'));
    expect(ref.current?.getActiveCell()).toEqual({ row: 0, col: 0 });
  });

  it('欄の Escape は打ちかけを戻して表へ', async () => {
    const { container, ref } = renderGrid();
    const input = filterInput(container, 'name')!;
    typeInto(input, 'zzz');
    act(() => {
      fireEvent.keyDown(input, { key: 'Escape' });
    });
    expect(document.activeElement).toBe(container.querySelector('.ssg-shell'));
    await wait(350);
    expect(shownRows(ref)).toBe(4);
    expect(filterInput(container, 'name')?.value).toBe('');
  });

  // 追加(1.17.0 のレビュー B-5): 欄から開いたフィルター画面を閉じたら、開いた欄へフォーカスを戻す(グリッドへ戻すと続く ↓ で
  //   アクティブセルが動いていた)。
  it('欄から開いたフィルター画面を Escape で閉じると、開いた欄へフォーカスが戻る', async () => {
    const { container, ref } = renderGrid();
    act(() => {
      ref.current?.selectCell(0, 0);
    });
    const button = filterCell(container, 'kind')!.querySelector<HTMLButtonElement>('.ssg-header-filter-summary')!;
    act(() => {
      button.focus();
      fireEvent.keyDown(button, { key: 'ArrowDown', altKey: true });
    });
    await wait(0);
    const popover = document.querySelector<HTMLElement>('.ssg-filter-popover');
    expect(popover).not.toBeNull();
    act(() => {
      fireEvent.keyDown(popover!, { key: 'Escape' });
    });
    await wait(20);
    expect(document.querySelector('.ssg-filter-popover')).toBeNull();
    expect(document.activeElement).toBe(filterCell(container, 'kind')!.querySelector('.ssg-header-filter-summary'));
    expect(ref.current?.getActiveCell()).toEqual({ row: 0, col: 0 });
  });

  // 追加(1.17.0 のレビュー B-3): 欄の Escape はグリッドが使うキー(ダイアログの中の表で、ダイアログが閉じないように)。
  it('欄の Escape は document のキャプチャで defaultPrevented になる', () => {
    const { container } = renderGrid();
    // Radix の DismissableLayer と同じく、document のキャプチャで(欄の処理より前に)見る。
    const seen: boolean[] = [];
    const listener = (event: KeyboardEvent) => {
      seen.push(event.defaultPrevented);
    };
    document.addEventListener('keydown', listener, true);
    const input = filterInput(container, 'name')!;
    typeInto(input, 'abc');
    act(() => {
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    });
    document.removeEventListener('keydown', listener, true);
    expect(seen).toEqual([true]);
  });

  it('欄の中のキーと貼り付けは表へ伝えない(Delete で表のセルを消さない)', () => {
    const onRowsChange = vi.fn();
    const { container, ref } = renderGrid({
      columns: columns.map((column) => ({ ...column, editable: true })),
      onRowsChange,
    });
    act(() => {
      ref.current?.selectCell(0, 0);
    });
    const input = filterInput(container, 'name')!;
    act(() => {
      input.focus();
      fireEvent.keyDown(input, { key: 'Delete' });
      fireEvent.keyDown(input, { key: 'a', ctrlKey: true });
    });
    expect(onRowsChange).not.toHaveBeenCalled();
    expect(ref.current?.getActiveCell()).toEqual({ row: 0, col: 0 });
  });
});

describe('列フィルターの画面: 2 つ目の条件(filterConditions)', () => {
  const openFilter = async (container: HTMLElement, key: string) => {
    const button = container.querySelector<HTMLButtonElement>(
      `.ssg-header-row [data-ssg-col-key="${key}"] [data-ssg-tooltip="列メニュー"]`,
    );
    act(() => {
      fireEvent.pointerDown(button!, { button: 0 });
      fireEvent.click(button!);
    });
    const filterItem = Array.from(document.querySelectorAll<HTMLButtonElement>('.ssg-menu-item')).find((item) =>
      item.textContent?.includes('フィルター…'),
    );
    act(() => {
      fireEvent.click(filterItem!);
    });
    await wait(0);
    return document.querySelector<HTMLElement>('.ssg-filter-popover')!;
  };

  it('filterConditions={2} で「＋ 条件を追加」から 2 つ目を足し、または でつなぐ', async () => {
    const { container, ref } = renderGrid({ headerFilters: undefined, filterConditions: 2 });
    const popover = await openFilter(container, 'qty');
    const add = popover.querySelector<HTMLButtonElement>('.ssg-filter-add-cond');
    expect(add).not.toBeNull();
    // 1 つ目: 10 未満。
    const firstSelect = popover.querySelector<HTMLSelectElement>('select')!;
    act(() => {
      fireEvent.change(firstSelect, { target: { value: 'lt' } });
    });
    const firstInput = popover.querySelector<HTMLInputElement>('.ssg-filter-cond-values input, input.ssg-filter-input')!;
    act(() => {
      fireEvent.change(firstInput, { target: { value: '10' } });
    });
    act(() => {
      fireEvent.pointerDown(add!);
    });
    const second = popover.querySelector<HTMLElement>('.ssg-filter-second');
    expect(second).not.toBeNull();
    const orButton = Array.from(second!.querySelectorAll<HTMLButtonElement>('.ssg-filter-join-btn')).find(
      (button) => button.textContent === 'または(OR)',
    );
    act(() => {
      fireEvent.pointerDown(orButton!);
    });
    expect(orButton?.getAttribute('aria-pressed')).toBe('true');
    const secondSelect = second!.querySelector<HTMLSelectElement>('select')!;
    act(() => {
      fireEvent.change(secondSelect, { target: { value: 'gt' } });
    });
    const secondInput = second!.querySelector<HTMLInputElement>('input')!;
    act(() => {
      fireEvent.change(secondInput, { target: { value: '40' } });
    });
    act(() => {
      fireEvent.keyDown(secondInput, { key: 'Enter' });
    });
    expect(ref.current?.getState().filters.columnFilters.qty).toEqual(
      expect.objectContaining({
        kind: 'number',
        parsed: { mode: 'comparison', operator: '<', value: 10 },
        second: { join: 'or', condition: { mode: 'comparison', operator: '>', value: 40 } },
      }),
    );
    expect(shownRows(ref)).toBe(2);
  });

  it('filterConditions を省いた列では「＋ 条件を追加」を出さない', async () => {
    const { container } = renderGrid({ headerFilters: undefined });
    const popover = await openFilter(container, 'qty');
    expect(popover.querySelector('.ssg-filter-add-cond')).toBeNull();
  });

  it('select の列の filterConditions: 2 は効かないことを開発時に知らせる', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    renderGrid({
      columns: columns.map((column) => (column.key === 'kind' ? { ...column, filterConditions: 2 } : column)),
    });
    expect(warn.mock.calls.filter(([message]) => String(message).includes('filterConditions: 2'))).toHaveLength(1);
  });
});

// 追加(1.17.0 の実アプリの点検 HF1〜HF6): 段のセルの役割・行の無い表の ↑・押したときのフィルター画面・条件のボタンと打った式・
//   読めない式の読み上げ・選ぶ型のボタンの Delete・選んだ値だけの欄。
describe('見出しのフィルター欄: 実アプリの点検の修正', () => {
  it('段のセルは gridcell(列見出しの名前を欄の中の文字にしない・欄の無い列と角を文字の無い列見出しにしない)', () => {
    const { container } = renderGrid();
    // 段は 3 つのペインに 1 つずつ。
    expect(container.querySelectorAll('.ssg-header-filter-row [role="columnheader"]')).toHaveLength(0);
    expect(container.querySelectorAll('.ssg-header-filter-row [role="gridcell"]').length).toBeGreaterThanOrEqual(columns.length);
    // 列見出しの行は今までどおり columnheader。
    expect(container.querySelectorAll('[role="columnheader"]').length).toBeGreaterThan(0);
  });

  it('絞り込みで行が 0 件になっても、表の ↑ で最後にいた欄へ戻れる(M2)', async () => {
    const { container, ref } = renderGrid();
    const input = filterInput(container, 'name')!;
    typeInto(input, 'zzz');
    act(() => {
      fireEvent.keyDown(input, { key: 'Enter' });
    });
    expect(shownRows(ref)).toBe(0);
    act(() => {
      fireEvent.keyDown(input, { key: 'Escape' });
    });
    const root = container.querySelector<HTMLElement>('.ssg-shell')!;
    expect(document.activeElement).toBe(root);
    act(() => {
      fireEvent.keyDown(root, { key: 'ArrowUp' });
    });
    await wait(20);
    expect(document.activeElement).toBe(filterInput(container, 'name'));
  });

  it('ほかの欄を押すと開いているフィルター画面を閉じ、同じボタンをもう一度押しても閉じる(M5)', async () => {
    const { container } = renderGrid();
    const button = filterCell(container, 'kind')!.querySelector<HTMLButtonElement>('.ssg-header-filter-summary')!;
    act(() => {
      fireEvent.click(button);
    });
    await wait(0);
    expect(document.querySelector('.ssg-filter-popover')).not.toBeNull();
    act(() => {
      fireEvent.pointerDown(filterInput(container, 'name')!);
    });
    expect(document.querySelector('.ssg-filter-popover')).toBeNull();
    act(() => {
      fireEvent.click(button);
    });
    await wait(0);
    expect(document.querySelector('.ssg-filter-popover')).not.toBeNull();
    act(() => {
      fireEvent.pointerDown(button);
      fireEvent.click(button);
    });
    expect(document.querySelector('.ssg-filter-popover')).toBeNull();
  });

  it('打った式の条件で条件のボタンをそろえる(M1)', () => {
    const { container, ref } = renderGrid({ headerFilters: { operators: true } });
    const cell = filterCell(container, 'qty')!;
    const input = filterInput(container, 'qty')!;
    typeInto(input, '>20');
    act(() => {
      fireEvent.keyDown(input, { key: 'Enter' });
    });
    expect(shownRows(ref)).toBe(2);
    expect(cell.querySelector<HTMLSelectElement>('select')!.value).toBe('gt');
    expect(cell.querySelector('.ssg-header-filter-operator-face')?.textContent).toBe('>');
    // ボタンを替えると、打った式の記号を外して値だけを使う。
    act(() => {
      fireEvent.change(cell.querySelector<HTMLSelectElement>('select')!, { target: { value: 'lt' } });
    });
    expect(shownRows(ref)).toBe(2);
    expect(ref.current?.getState().filters.columnFilters.qty).toMatchObject({ parsed: { mode: 'comparison', operator: '<', value: 20 } });
  });

  it('読めない式の書き方の例を aria-describedby でも読ませる', () => {
    const { container } = renderGrid();
    const input = filterInput(container, 'qty')!;
    expect(input.hasAttribute('aria-describedby')).toBe(false);
    typeInto(input, 'abc');
    act(() => {
      fireEvent.keyDown(input, { key: 'Enter' });
    });
    expect(input.getAttribute('aria-invalid')).toBe('true');
    const id = input.getAttribute('aria-describedby');
    expect(id).not.toBeNull();
    const message = document.getElementById(id!);
    expect(message?.textContent).toBe(input.getAttribute('data-ssg-tooltip'));
    expect(message?.classList.contains('ssg-visually-hidden')).toBe(true);
  });

  it('選ぶ型のボタンの Delete は条件を外す', () => {
    const { container, ref } = renderGrid();
    act(() => {
      ref.current?.applyState({ filters: { globalText: '', columnFilters: { kind: { kind: 'select', value: 'b' } } } });
    });
    const button = filterCell(container, 'kind')!.querySelector<HTMLButtonElement>('.ssg-header-filter-summary')!;
    act(() => {
      button.focus();
      fireEvent.keyDown(button, { key: 'Delete' });
    });
    expect(ref.current?.getState().filters.columnFilters).toEqual({});
    expect(shownRows(ref)).toBe(4);
  });

  it('複合の列で選んだ値だけがあるときは、欄に選んだ値の要約を薄く出す', () => {
    const { container, ref } = renderGrid();
    const placeholder = filterInput(container, 'day')!.placeholder;
    act(() => {
      ref.current?.applyState({
        filters: { globalText: '', columnFilters: { day: { kind: 'dateSet', condition: null, set: { values: ['2026-12-01'] } } } },
      });
    });
    const input = filterInput(container, 'day')!;
    expect(input.value).toBe('');
    expect(input.placeholder).not.toBe(placeholder);
    expect(input.placeholder).not.toBe('');
  });
});
