// 見出しのフィルター欄(1.17.0 / headerFilters)と、列フィルターの画面の 2 つ目の条件(filterConditions)を React 版と Solid 版で比べる。
//   React 版の結合テストは packages/react/src/SpreadsheetGrid.headerFilters.integration.test.tsx(実ブラウザは
//   audit/harness/t-header-filter.mjs)。欄の段の描画と読み上げ・打って待って絞る・Enter・読めない式・×・ほかの所の変更・要約と
//   選ぶ型のボタン・条件のボタン・キー(↑ / ↓ / Tab / Esc)・欄の中のキーを表へ伝えない・フィルター画面の 2 つ目の条件・
//   filtering の無い構成を見る。
import { beforeAll, describe, it } from 'vitest';
import { fireEvent } from '@solidjs/testing-library';
import { installJsdomLayoutStubs } from '@ishibashi0112/spreadsheet-grid-core/testing';
import { expectParity, type ParityContext } from './harness';

type Row = { id: number; name: string; qty: number; day: string; kind: string; memo: string };

const rows: Row[] = [
  { id: 1, name: 'alpha', qty: 5, day: '2026-12-01', kind: 'a', memo: 'x' },
  { id: 2, name: 'beta', qty: 12, day: '2026-12-05', kind: 'b', memo: 'y' },
  { id: 3, name: 'gamma', qty: 30, day: '2026-12-10', kind: 'a', memo: 'z' },
  { id: 4, name: 'alpine', qty: 50, day: '2026-12-20', kind: 'b', memo: 'w' },
];
const columns = [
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

beforeAll(async () => {
  installJsdomLayoutStubs({ width: 800, height: 400 });
  const reactLite = (await import(/* @vite-ignore */ new URL('../../../react/src/lite.ts', import.meta.url).pathname)) as {
    preloadGridPopups: () => Promise<void>;
  };
  await reactLite.preloadGridPopups();
});

const pointer = { button: 0, pointerId: 1, isPrimary: true, pointerType: 'mouse' };
const call = (ctx: ParityContext, name: string, ...args: unknown[]) =>
  (ctx.handle()[name] as unknown as (...a: unknown[]) => unknown)(...args);
const filterCell = (ctx: ParityContext, key: string) => {
  const cell = ctx.container.querySelector<HTMLElement>(`.ssg-header-filter-row [data-ssg-header-filter-key="${key}"]`);
  if (!cell) {
    throw new Error(`[${ctx.framework}] 欄がありません: ${key}`);
  }
  return cell;
};
const filterInput = (ctx: ParityContext, key: string) => {
  const input = filterCell(ctx, key).querySelector<HTMLInputElement>('input.ssg-header-filter-input');
  if (!input) {
    throw new Error(`[${ctx.framework}] 欄の入力欄がありません: ${key}`);
  }
  return input;
};
const inside = <E extends Element>(ctx: ParityContext, root: Element, selector: string): E => {
  const element = root.querySelector<E>(selector);
  if (!element) {
    throw new Error(`[${ctx.framework}] ${selector} がありません`);
  }
  return element;
};
const typeText = (input: HTMLInputElement, text: string) => {
  fireEvent.input(input, { target: { value: text } });
  fireEvent.change(input, { target: { value: text } });
};
const shown = (ctx: ParityContext) => (call(ctx, 'getRowCounts') as { shown: number }).shown;
const filters = (ctx: ParityContext) => (call(ctx, 'getState') as { filters: unknown }).filters;
// フォーカスのある所(シェル / 欄の列と要素 / それ以外の要素)。
const describeActive = (ctx: ParityContext) => {
  const element = document.activeElement as HTMLElement | null;
  if (element === null || element === document.body) {
    return 'body';
  }
  if (element === ctx.shell()) {
    return 'shell';
  }
  const cell = element.closest<HTMLElement>('[data-ssg-header-filter-key]');
  return cell ? `欄 ${cell.dataset.ssgHeaderFilterKey} ${element.tagName.toLowerCase()}` : element.className;
};
const popover = (ctx: ParityContext) => {
  const element = document.querySelector<HTMLElement>('.ssg-filter-popover');
  if (!element) {
    throw new Error(`[${ctx.framework}] フィルター画面がありません`);
  }
  return element;
};
const menuItem = (label: string) =>
  Array.from(document.querySelectorAll<HTMLElement>('[role="menuitem"]')).find((el) => el.textContent?.includes(label));
const openFilterFromMenu = async (ctx: ParityContext, key: string) => {
  await ctx.act(() => {
    const button = ctx.header(key).querySelector<HTMLButtonElement>('.ssg-icon-btn');
    if (!button) {
      throw new Error(`[${ctx.framework}] ⋮ がありません: ${key}`);
    }
    fireEvent.pointerDown(button, pointer);
    fireEvent.pointerUp(button, pointer);
    fireEvent.click(button, { detail: 1 });
  });
  await ctx.act(() => {
    const item = menuItem('フィルター');
    if (!item) {
      throw new Error(`[${ctx.framework}] 「フィルター…」がありません`);
    }
    fireEvent.click(item, { detail: 1 });
  }, 60);
};
const baseProps = () => ({
  rows,
  columns,
  rowKeyGetter: (row: Row) => row.id,
  rowHeight: 30,
  headerHeight: 36,
  headerFilters: true,
  height: 320,
});

describe('見出しのフィルター欄: 描画・打つ・要約', () => {
  it('段の描画と読み上げ、打って待って絞る、Enter、読めない式、×、applyState、要約と選ぶ型のボタン', async () => {
    await expectParity({
      features: ['filtering', 'headerFilters'],
      watch: ['onFiltersChange'],
      props: baseProps,
      steps: async (ctx) => {
        ctx.snapshot('はじめ');
        // 文字の欄は打ち終えて 300ms 後に「含む」で絞る。
        await ctx.act(() => {
          filterInput(ctx, 'name').focus();
          typeText(filterInput(ctx, 'name'), 'al');
        }, 0);
        ctx.log('打った直後の件数', shown(ctx));
        await ctx.act(() => {}, 360);
        ctx.log('待った後', { shown: shown(ctx), filters: filters(ctx) });
        ctx.snapshot('名前で絞った');
        // 数の欄は式で絞り、Enter はすぐ適用する。
        await ctx.act(() => {
          filterInput(ctx, 'qty').focus();
          typeText(filterInput(ctx, 'qty'), '10..40');
          fireEvent.keyDown(filterInput(ctx, 'qty'), { key: 'Enter' });
        }, 0);
        ctx.log('数の式を Enter', { shown: shown(ctx), filters: filters(ctx) });
        // 読めない式は適用せずに赤い印。欄を離れたら元の条件の書き方に戻す。
        await ctx.act(() => {
          typeText(filterInput(ctx, 'qty'), 'abc');
          fireEvent.keyDown(filterInput(ctx, 'qty'), { key: 'Enter' });
        });
        ctx.snapshot('読めない式');
        await ctx.act(() => {
          ctx.shell().focus();
        });
        ctx.log('離れた後の欄の文字', filterInput(ctx, 'qty').value);
        ctx.snapshot('離れた後');
        // 名前の欄の × で条件を外す。
        await ctx.act(() => {
          const clear = inside<HTMLButtonElement>(ctx, filterCell(ctx, 'name'), '.ssg-header-filter-clear');
          fireEvent.pointerDown(clear, pointer);
          fireEvent.click(clear, { detail: 1 });
        });
        ctx.log('× の後', { shown: shown(ctx), filters: filters(ctx), active: describeActive(ctx) });
        // 欄で表せない条件(2 つ目の条件)は要約。押すとフィルター画面。
        await ctx.act(() => {
          call(ctx, 'applyState', {
            filters: {
              globalText: '',
              columnFilters: {
                qty: {
                  kind: 'number',
                  raw: '<10',
                  parsed: { mode: 'comparison', operator: '<', value: 10 },
                  second: { join: 'or', condition: { mode: 'comparison', operator: '>', value: 40 } },
                },
              },
            },
          });
        });
        ctx.log('2 つ目の条件の件数', shown(ctx));
        ctx.snapshot('要約');
        await ctx.act(() => {
          fireEvent.click(inside(ctx, filterCell(ctx, 'qty'), '.ssg-header-filter-summary'), { detail: 1 });
        }, 60);
        ctx.snapshot('要約から開いたフィルター画面');
        await ctx.act(() => {
          fireEvent.keyDown(popover(ctx), { key: 'Escape' });
        });
        await ctx.act(() => {
          const clear = inside<HTMLButtonElement>(ctx, filterCell(ctx, 'qty'), '.ssg-header-filter-clear');
          fireEvent.pointerDown(clear, pointer);
          fireEvent.click(clear, { detail: 1 });
        });
        ctx.log('要約の × の後', { shown: shown(ctx), filters: filters(ctx) });
        // 選ぶ型の列のボタンと、選んだ値の名前。
        await ctx.act(() => {
          call(ctx, 'applyState', { filters: { globalText: '', columnFilters: { kind: { kind: 'select', value: 'b' } } } });
        });
        ctx.snapshot('選ぶ型の列');
      },
    });
  });

  it('条件のボタン: 条件を選んで値を打つ・空白でない・文字の「で始まる」', async () => {
    await expectParity({
      features: ['filtering', 'headerFilters'],
      watch: ['onFiltersChange'],
      props: () => ({ ...baseProps(), headerFilters: { operators: true } }),
      steps: async (ctx) => {
        ctx.snapshot('条件のボタン');
        await ctx.act(() => {
          fireEvent.change(inside(ctx, filterCell(ctx, 'qty'), 'select'), { target: { value: 'gt' } });
        });
        await ctx.act(() => {
          filterInput(ctx, 'qty').focus();
          typeText(filterInput(ctx, 'qty'), '20');
          fireEvent.keyDown(filterInput(ctx, 'qty'), { key: 'Enter' });
        });
        ctx.log('> 20', { shown: shown(ctx), filters: filters(ctx) });
        ctx.snapshot('> 20');
        await ctx.act(() => {
          fireEvent.change(inside(ctx, filterCell(ctx, 'qty'), 'select'), { target: { value: 'notBlank' } });
        });
        ctx.log('空白でない', { shown: shown(ctx), filters: filters(ctx), readOnly: filterInput(ctx, 'qty').readOnly });
        ctx.snapshot('空白でない');
        await ctx.act(() => {
          fireEvent.change(inside(ctx, filterCell(ctx, 'name'), 'select'), { target: { value: 'startsWith' } });
        });
        await ctx.act(() => {
          filterInput(ctx, 'name').focus();
          typeText(filterInput(ctx, 'name'), 'al');
          fireEvent.keyDown(filterInput(ctx, 'name'), { key: 'Enter' });
        });
        ctx.log('で始まる', { shown: shown(ctx), filters: filters(ctx) });
      },
    });
  });
});

describe('見出しのフィルター欄: キー', () => {
  it('↑ で欄へ・↓ で表へ・Tab で次の欄・最後の Tab で表・Esc で打ちかけを戻す', async () => {
    await expectParity({
      features: ['filtering', 'headerFilters'],
      watch: ['onFiltersChange', 'onActiveCellChange'],
      props: baseProps,
      steps: async (ctx) => {
        await ctx.act(() => {
          call(ctx, 'selectCell', 0, 1);
          ctx.shell().focus();
        });
        await ctx.act(() => {
          fireEvent.keyDown(ctx.shell(), { key: 'ArrowUp' });
        });
        ctx.log('↑ の後', describeActive(ctx));
        ctx.snapshot('欄にフォーカス');
        await ctx.act(() => {
          fireEvent.keyDown(document.activeElement as Element, { key: 'ArrowDown' });
        });
        ctx.log('↓ の後', { active: describeActive(ctx), cell: call(ctx, 'getActiveCell') });
        await ctx.act(() => {
          filterInput(ctx, 'qty').focus();
        });
        for (const step of ['日付へ', '種類へ', '表へ']) {
          await ctx.act(() => {
            fireEvent.keyDown(document.activeElement as Element, { key: 'Tab' });
          });
          ctx.log(`Tab(${step})`, describeActive(ctx));
        }
        ctx.log('最後の Tab の後のアクティブセル', call(ctx, 'getActiveCell'));
        // Shift+Tab で戻る(最初の欄の Shift+Tab は表へ)。
        await ctx.act(() => {
          filterInput(ctx, 'qty').focus();
        });
        await ctx.act(() => {
          fireEvent.keyDown(document.activeElement as Element, { key: 'Tab', shiftKey: true });
        });
        ctx.log('Shift+Tab(名前へ)', describeActive(ctx));
        await ctx.act(() => {
          fireEvent.keyDown(document.activeElement as Element, { key: 'Tab', shiftKey: true });
        });
        ctx.log('Shift+Tab(表へ)', describeActive(ctx));
        // Esc は打ちかけを戻して表へ。
        await ctx.act(() => {
          filterInput(ctx, 'name').focus();
          typeText(filterInput(ctx, 'name'), 'zzz');
          fireEvent.keyDown(filterInput(ctx, 'name'), { key: 'Escape' });
        }, 360);
        ctx.log('Esc の後', { active: describeActive(ctx), shown: shown(ctx), text: filterInput(ctx, 'name').value });
        // Alt+↓ でその列のフィルター画面。
        await ctx.act(() => {
          filterInput(ctx, 'qty').focus();
          fireEvent.keyDown(filterInput(ctx, 'qty'), { key: 'ArrowDown', altKey: true });
        }, 60);
        ctx.snapshot('Alt+↓ で開いたフィルター画面');
      },
    });
  });

  it('欄の中のキーは表へ伝えない(Delete で表のセルを消さない)', async () => {
    await expectParity({
      features: ['filtering', 'headerFilters'],
      watch: ['onRowsChange'],
      props: () => ({ ...baseProps(), columns: columns.map((column) => ({ ...column, editable: true })) }),
      steps: async (ctx) => {
        await ctx.act(() => {
          call(ctx, 'selectCell', 0, 0);
        });
        await ctx.act(() => {
          filterInput(ctx, 'name').focus();
          fireEvent.keyDown(filterInput(ctx, 'name'), { key: 'Delete' });
          fireEvent.keyDown(filterInput(ctx, 'name'), { key: 'a', ctrlKey: true });
        });
        ctx.log('アクティブセル', call(ctx, 'getActiveCell'));
        ctx.log('行', ctx.rows()[0]);
      },
    });
  });
});

// 追加(1.17.0 の実アプリの点検 HF1〜HF6): 段のセルの役割・行の無い表の ↑・押したときのフィルター画面・条件のボタンと打った式・
//   条件のボタンの Tab・読めない式の読み上げ・選ぶ型のボタンの Delete・選んだ値だけの欄・要約の × の後のフォーカス。
describe('見出しのフィルター欄: 実アプリの点検の修正', () => {
  it('行が 0 件の ↑・ほかの欄を押すと閉じる・同じボタンで閉じる・Delete・選んだ値だけの欄・読めない式', async () => {
    await expectParity({
      features: ['filtering', 'headerFilters'],
      watch: ['onFiltersChange'],
      props: baseProps,
      steps: async (ctx) => {
        ctx.log('段の役割', Array.from(ctx.container.querySelectorAll('.ssg-header-filter-row > [role]')).map((el) => el.getAttribute('role')));
        // 0 件にして表へ戻り、↑ で最後にいた欄へ。
        await ctx.act(() => {
          filterInput(ctx, 'name').focus();
          typeText(filterInput(ctx, 'name'), 'zzz');
        });
        await ctx.act(() => {
          fireEvent.keyDown(filterInput(ctx, 'name'), { key: 'Enter' });
        });
        await ctx.act(() => {
          fireEvent.keyDown(filterInput(ctx, 'name'), { key: 'Escape' });
        });
        ctx.log('0 件', { shown: shown(ctx), active: describeActive(ctx) });
        await ctx.act(() => {
          fireEvent.keyDown(ctx.shell(), { key: 'ArrowUp' });
        }, 20);
        ctx.log('0 件の ↑', describeActive(ctx));
        await ctx.act(() => {
          call(ctx, 'applyState', { filters: { globalText: '', columnFilters: {} } });
        });
        // 選ぶ型のボタンで開き、ほかの欄を押すと閉じる。
        const kindButton = () => inside<HTMLButtonElement>(ctx, filterCell(ctx, 'kind'), '.ssg-header-filter-summary');
        await ctx.act(() => {
          fireEvent.click(kindButton(), { detail: 1 });
        }, 60);
        ctx.log('開いた', document.querySelector('.ssg-filter-popover') !== null);
        await ctx.act(() => {
          fireEvent.pointerDown(filterInput(ctx, 'name'), pointer);
        });
        ctx.log('ほかの欄を押した', document.querySelector('.ssg-filter-popover') !== null);
        await ctx.act(() => {
          fireEvent.click(kindButton(), { detail: 1 });
        }, 60);
        await ctx.act(() => {
          fireEvent.pointerDown(kindButton(), pointer);
          fireEvent.click(kindButton(), { detail: 1 });
        });
        ctx.log('同じボタンをもう一度', document.querySelector('.ssg-filter-popover') !== null);
        // 選ぶ型のボタンの Delete で外す。
        await ctx.act(() => {
          call(ctx, 'applyState', { filters: { globalText: '', columnFilters: { kind: { kind: 'select', value: 'b' } } } });
        });
        await ctx.act(() => {
          kindButton().focus();
          fireEvent.keyDown(kindButton(), { key: 'Delete' });
        });
        ctx.log('Delete の後', { shown: shown(ctx), filters: filters(ctx) });
        // 複合の列で選んだ値だけ。
        await ctx.act(() => {
          call(ctx, 'applyState', {
            filters: { globalText: '', columnFilters: { day: { kind: 'dateSet', condition: null, set: { values: ['2026-12-01'] } } } },
          });
        });
        ctx.log('選んだ値だけの欄', { value: filterInput(ctx, 'day').value, placeholder: filterInput(ctx, 'day').placeholder });
        // 読めない式の読み上げ。
        await ctx.act(() => {
          filterInput(ctx, 'qty').focus();
          typeText(filterInput(ctx, 'qty'), 'abc');
        });
        await ctx.act(() => {
          fireEvent.keyDown(filterInput(ctx, 'qty'), { key: 'Enter' });
        });
        ctx.snapshot('読めない式');
      },
    });
  });

  it('条件のボタン: 打った式でそろえる・ボタンを替えると値だけ・Tab の止まり', async () => {
    await expectParity({
      features: ['filtering', 'headerFilters'],
      watch: ['onFiltersChange'],
      props: () => ({ ...baseProps(), headerFilters: { operators: true } }),
      steps: async (ctx) => {
        await ctx.act(() => {
          filterInput(ctx, 'qty').focus();
          typeText(filterInput(ctx, 'qty'), '>20');
        });
        await ctx.act(() => {
          fireEvent.keyDown(filterInput(ctx, 'qty'), { key: 'Enter' });
        });
        ctx.log('>20', { shown: shown(ctx), operator: inside<HTMLSelectElement>(ctx, filterCell(ctx, 'qty'), 'select').value });
        ctx.snapshot('打った式でそろえた');
        await ctx.act(() => {
          fireEvent.change(inside(ctx, filterCell(ctx, 'qty'), 'select'), { target: { value: 'lt' } });
        });
        ctx.log('< に替えた', { shown: shown(ctx), filters: filters(ctx) });
        // Tab: 名前の値の欄 → 数量の条件のボタン → 数量の値の欄、Shift+Tab で戻る。
        await ctx.act(() => {
          filterInput(ctx, 'name').focus();
        });
        for (const [label, shiftKey] of [
          ['Tab', false],
          ['Tab', false],
          ['Shift+Tab', true],
          ['Shift+Tab', true],
        ] as const) {
          await ctx.act(() => {
            fireEvent.keyDown(document.activeElement as Element, { key: 'Tab', shiftKey });
          });
          ctx.log(label, describeActive(ctx));
        }
      },
    });
  });
});

describe('列フィルターの画面: 2 つ目の条件(filterConditions)', () => {
  it('「＋ 条件を追加」から 2 つ目を足し、または でつなぐ・文字の列は条件の選択', async () => {
    await expectParity({
      features: ['filtering', 'columnMenu'],
      watch: ['onFiltersChange'],
      props: () => ({ ...baseProps(), headerFilters: undefined, filterConditions: 2 }),
      steps: async (ctx) => {
        await openFilterFromMenu(ctx, 'qty');
        ctx.snapshot('数の列のフィルター画面');
        await ctx.act(() => {
          fireEvent.change(inside(ctx, popover(ctx), 'select'), { target: { value: 'lt' } });
        });
        await ctx.act(() => {
          typeText(inside<HTMLInputElement>(ctx, popover(ctx), 'input.ssg-filter-input'), '10');
        });
        await ctx.act(() => {
          fireEvent.pointerDown(inside(ctx, popover(ctx), '.ssg-filter-add-cond'), pointer);
        });
        ctx.log('足した後のフォーカス', (document.activeElement as HTMLElement | null)?.getAttribute('aria-label') ?? null);
        ctx.snapshot('2 つ目を足した');
        await ctx.act(() => {
          const or = Array.from(popover(ctx).querySelectorAll<HTMLElement>('.ssg-filter-join-btn'))[1];
          if (!or) {
            throw new Error(`[${ctx.framework}] または がありません`);
          }
          fireEvent.pointerDown(or, pointer);
        });
        const second = () => inside(ctx, popover(ctx), '.ssg-filter-second');
        await ctx.act(() => {
          fireEvent.change(inside(ctx, second(), 'select'), { target: { value: 'gt' } });
        });
        await ctx.act(() => {
          typeText(inside<HTMLInputElement>(ctx, second(), 'input'), '40');
        });
        // Enter は打った後の別のイベント(Solid は書き込みを flush で反映するので、同じ act の中では打つ前の文字を読む)。
        await ctx.act(() => {
          fireEvent.keyDown(inside(ctx, second(), 'input'), { key: 'Enter' });
        });
        ctx.log('適用した後', { shown: shown(ctx), filters: filters(ctx) });
        // もう一度開くと 2 つ目の条件が出ている。× で消して適用。
        await openFilterFromMenu(ctx, 'qty');
        ctx.snapshot('開き直した');
        await ctx.act(() => {
          fireEvent.pointerDown(inside(ctx, popover(ctx), '.ssg-filter-second-remove'), pointer);
        });
        ctx.snapshot('2 つ目を消した');
        await ctx.act(() => {
          fireEvent.keyDown(inside(ctx, popover(ctx), 'input.ssg-filter-input'), { key: 'Enter' });
        });
        ctx.log('消して適用', { shown: shown(ctx), filters: filters(ctx) });
        // 文字の列は条件の選択 + 値(2 つの条件の列)。
        await openFilterFromMenu(ctx, 'name');
        ctx.snapshot('文字の列のフィルター画面');
      },
    });
  });
});

describe('機能が無い構成', () => {
  it('filtering の無い構成では headerFilters を渡しても欄の段を出さない', async () => {
    await expectParity({
      features: ['headerFilters'],
      allowMissingFeatures: ['filtering'],
      props: baseProps,
      steps: async (ctx) => {
        ctx.log('欄の段', ctx.container.querySelector('.ssg-header-filter-row') !== null);
        ctx.snapshot('filtering なし');
      },
    });
  });
});