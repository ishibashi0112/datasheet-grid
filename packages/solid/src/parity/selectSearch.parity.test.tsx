// 追加(1.7.0 / 検索できる選択エディタ): React 版と Solid 版の検索できる選択エディタを同じ操作で動かして、DOM と通知が同じかを
//   見ます。打って絞る・並び・太字・キー・確定 / 取り消し・一致なし・自由入力・IME・ほかの項目も書く(fillRow)・サーバーから
//   候補を取る(読み込み中 / 失敗 / 再試行)。
import { beforeAll, describe, it } from 'vitest';
import { fireEvent } from '@solidjs/testing-library';
import { installJsdomLayoutStubs } from '@ishibashi0112/spreadsheet-grid-core/testing';
import { expectParity, type ParityContext } from './harness';

type Row = { id: number; customer: string; code: string; name: string; price: number; memo: string };
type Option = { value: string; label: string; description?: string; searchText?: string; data?: unknown };

const CUSTOMERS: Option[] = [
  { value: 'C-001', label: '東京商事', description: 'C-001', searchText: 'とうきょうしょうじ' },
  { value: 'C-002', label: '大阪商事', description: 'C-002', searchText: 'おおさかしょうじ' },
  { value: 'C-003', label: '商事センター', description: 'C-003' },
  { value: 'C-004', label: 'ボルト工業', description: 'C-004' },
];
const PRODUCTS: Option[] = [
  { value: 'P-100', label: 'P-100', description: 'ボルト M6', data: { name: 'ボルト M6', price: 12 } },
  { value: 'P-200', label: 'P-200', description: 'ナット M6', data: { name: 'ナット M6', price: 8 } },
];
// 候補の多い列(一覧の仮想化)。
const MANY: Option[] = Array.from({ length: 300 }, (_, i) => ({ value: `M-${i}`, label: `品目 ${String(i).padStart(3, '0')}` }));

const makeRows = (count: number): Row[] =>
  Array.from({ length: count }, (_, i) => ({
    id: i + 1,
    customer: CUSTOMERS[i % CUSTOMERS.length]?.value ?? 'C-001',
    code: '',
    name: '',
    price: 0,
    memo: 'M-0',
  }));

const customerLabel = ({ value }: { value: unknown }) =>
  CUSTOMERS.find((option) => option.value === value)?.label ?? String(value ?? '');

const columns = (customerEditor: Record<string, unknown> = {}) => [
  { key: 'id', title: 'ID', width: 60, editable: false },
  {
    key: 'customer',
    title: '得意先',
    width: 160,
    editor: { type: 'select', options: CUSTOMERS, search: true, ...customerEditor },
    valueFormatter: customerLabel,
  },
  {
    key: 'code',
    title: '品番',
    width: 120,
    editor: {
      type: 'select',
      options: PRODUCTS,
      search: true,
      fillRow: (option: Option) => option.data as Partial<Row>,
    },
  },
  { key: 'name', title: '品名', width: 140, readOnly: true },
  { key: 'price', title: '単価', width: 80, readOnly: true },
  { key: 'memo', title: '品目', width: 140, editor: { type: 'select', options: MANY, search: true } },
];

beforeAll(() => {
  installJsdomLayoutStubs({ width: 900, height: 400 });
});

const pointer = { button: 0, pointerId: 1, isPrimary: true };

const click = async (ctx: ParityContext, row: number, key: string) => {
  await ctx.act(() => {
    const target = ctx.cell(row, key);
    fireEvent.pointerDown(target, pointer);
    fireEvent.pointerUp(target, pointer);
    fireEvent.click(target, pointer);
  });
};
const doubleClick = async (ctx: ParityContext, row: number, key: string) => {
  await click(ctx, row, key);
  await ctx.act(() => {
    fireEvent.doubleClick(ctx.cell(row, key), pointer);
  });
};
const editorInput = (ctx: ParityContext): HTMLInputElement => {
  const element = ctx.container.querySelector<HTMLInputElement>('.ssg-cell-editor-input');
  if (!element) {
    throw new Error(`[${ctx.framework}] エディタがありません`);
  }
  return element;
};
const typeInto = async (ctx: ParityContext, value: string, waitMs?: number) => {
  await ctx.act(() => {
    fireEvent.input(editorInput(ctx), { target: { value } });
  }, waitMs);
};
const pressInEditor = async (ctx: ParityContext, key: string, init: Record<string, unknown> = {}) => {
  await ctx.act(() => {
    fireEvent.keyDown(editorInput(ctx), { key, ...init });
  });
};
const pressInShell = async (ctx: ParityContext, key: string) => {
  await ctx.act(() => {
    fireEvent.keyDown(ctx.shell(), { key });
  });
};

const props = (overrides: Record<string, unknown> = {}, editor: Record<string, unknown> = {}) => () => ({
  rows: makeRows(8),
  columns: columns(editor),
  rowKeyGetter: (row: Row) => row.id,
  height: 300,
  ...overrides,
});

describe('React 版と同じ検索できる選択エディタ', () => {
  it('開く・打って絞る(並びと太字)・↓・Enter / Tab・押して選ぶ・一致なし・Esc・フォーカスが外れたら取り消し', async () => {
    await expectParity({
      features: ['selectSearch'],
      props: props({ classNames: { popover: 'my-popover' }, theme: 'dark' }),
      watch: ['onRowsChange'],
      steps: async (ctx) => {
        await doubleClick(ctx, 1, 'customer');
        ctx.snapshot('開いた(全件・今の値をハイライト)');
        await typeInto(ctx, '商事');
        ctx.snapshot('「商事」で絞った(先頭の一致が上)');
        await pressInEditor(ctx, 'ArrowDown');
        ctx.snapshot('ArrowDown');
        await pressInEditor(ctx, 'Enter');
        ctx.snapshot('Enter で確定');
        await doubleClick(ctx, 2, 'customer');
        await typeInto(ctx, 'ﾎﾞﾙﾄ');
        ctx.snapshot('半角カナで当たる');
        await pressInEditor(ctx, 'Tab');
        ctx.snapshot('Tab で確定');
        await doubleClick(ctx, 3, 'customer');
        await ctx.act(() => {
          const option = document.body.querySelectorAll('.ssg-select-editor-option')[2];
          if (!option) {
            throw new Error('候補がありません');
          }
          ctx.hover(option);
          fireEvent.pointerDown(option, pointer);
          fireEvent.click(option, pointer);
        });
        ctx.snapshot('押して選ぶ');
        await doubleClick(ctx, 4, 'customer');
        await typeInto(ctx, '名古屋');
        ctx.snapshot('一致なし');
        await pressInEditor(ctx, 'Enter');
        ctx.snapshot('一致なしの Enter は何もしない');
        await pressInEditor(ctx, 'Escape');
        ctx.snapshot('Esc で取り消し');
        await doubleClick(ctx, 5, 'customer');
        await typeInto(ctx, '東京');
        await ctx.act(() => {
          editorInput(ctx).blur();
        });
        ctx.snapshot('フォーカスが外れたら取り消し');
      },
    });
  });

  it('打ち始め・IME の変換中は絞らず確定で絞る・一覧の仮想化と PageDown', async () => {
    await expectParity({
      features: ['selectSearch'],
      props: props(),
      watch: ['onRowsChange'],
      steps: async (ctx) => {
        await click(ctx, 1, 'customer');
        await pressInShell(ctx, '大');
        ctx.snapshot('打ち始め「大」');
        await ctx.act(() => {
          const input = editorInput(ctx);
          fireEvent.keyDown(input, { key: 'Process', keyCode: 229 });
          fireEvent.compositionStart(input, { data: '' });
          fireEvent.input(input, { target: { value: 'とう' }, isComposing: true });
        });
        ctx.snapshot('変換中');
        await ctx.act(() => {
          const input = editorInput(ctx);
          fireEvent.input(input, { target: { value: '東' }, isComposing: true });
          fireEvent.compositionEnd(input, { data: '東' });
        });
        ctx.snapshot('確定した文字で絞った');
        await pressInEditor(ctx, 'Enter');
        ctx.snapshot('Enter で確定');
        await doubleClick(ctx, 2, 'memo');
        ctx.snapshot('300 件の一覧(見えている分だけ)');
        await pressInEditor(ctx, 'PageDown');
        await pressInEditor(ctx, 'PageDown');
        ctx.snapshot('PageDown × 2');
        await typeInto(ctx, '品目 29');
        ctx.snapshot('絞った');
        await pressInEditor(ctx, 'Escape');
      },
    });
  });

  it('allowFreeText: ハイライト無し・打った文字の確定・↓ で候補へ・フォーカスが外れたら打った文字', async () => {
    await expectParity({
      features: ['selectSearch'],
      props: props({}, { allowFreeText: true }),
      watch: ['onRowsChange'],
      steps: async (ctx) => {
        await doubleClick(ctx, 1, 'customer');
        await typeInto(ctx, '名古屋商事');
        ctx.snapshot('打った(ハイライト無し)');
        await pressInEditor(ctx, 'Enter');
        ctx.snapshot('打った文字で確定');
        await doubleClick(ctx, 2, 'customer');
        await typeInto(ctx, '商事');
        await pressInEditor(ctx, 'ArrowDown');
        ctx.snapshot('↓ で候補へ');
        await pressInEditor(ctx, 'ArrowUp');
        ctx.snapshot('↑ で無しへ');
        await pressInEditor(ctx, 'Escape');
        await doubleClick(ctx, 3, 'customer');
        await typeInto(ctx, '新しい会社');
        await ctx.act(() => {
          editorInput(ctx).blur();
        });
        ctx.snapshot('フォーカスが外れたら打った文字');
      },
    });
  });

  it('fillRow: 品番を選ぶと品名と単価も 1 回で書き、元に戻すも 1 回', async () => {
    await expectParity({
      features: ['selectSearch'],
      props: props(),
      watch: ['onRowsChange'],
      steps: async (ctx) => {
        await doubleClick(ctx, 0, 'code');
        await typeInto(ctx, 'ナット');
        ctx.snapshot('description で当たる');
        await pressInEditor(ctx, 'Enter');
        ctx.snapshot('品名と単価も書いた');
        await ctx.act(() => {
          fireEvent.keyDown(ctx.shell(), { key: 'z', ctrlKey: true });
        });
        ctx.snapshot('元に戻す');
      },
    });
  });

  it('機能が無い構成では今までの選択エディタで開く(fillRow は効く)', async () => {
    await expectParity({
      props: props(),
      watch: ['onRowsChange'],
      allowMissingFeatures: ['selectSearch'],
      steps: async (ctx) => {
        await doubleClick(ctx, 0, 'code');
        ctx.snapshot('今までの選択エディタ');
        await pressInEditor(ctx, 'ArrowDown');
        await pressInEditor(ctx, 'Enter');
        ctx.snapshot('fillRow で書いた');
      },
    });
  });

  it('loadOptions: 読み込み中・届いた一覧・打って待ってから取り直す・失敗と再試行', async () => {
    const makeLoad = () => {
      let failNext = false;
      return {
        loadOptions: ({ query }: { query: string }) => {
          if (query === 'x') {
            failNext = true;
          }
          if (failNext && query === 'x') {
            return Promise.reject(new Error('timeout'));
          }
          return new Promise((resolve) => {
            setTimeout(() => resolve(CUSTOMERS.filter((option) => option.label.includes(query))), 30);
          });
        },
        clear: () => {
          failNext = false;
        },
      };
    };
    const loads = { react: makeLoad(), solid: makeLoad() };
    await expectParity({
      features: ['selectSearch'],
      props: (framework) => props({}, { options: [], loadOptions: loads[framework].loadOptions })(),
      watch: ['onRowsChange'],
      steps: async (ctx) => {
        await click(ctx, 1, 'customer');
        await ctx.act(() => {
          fireEvent.keyDown(ctx.shell(), { key: 'F2' });
        }, 0);
        ctx.snapshot('読み込み中');
        await ctx.act(() => {}, 120);
        ctx.snapshot('届いた');
        await typeInto(ctx, '大阪', 0);
        ctx.snapshot('打った直後(前の一覧を薄く)');
        await ctx.act(() => {}, 400);
        ctx.snapshot('取り直した');
        await typeInto(ctx, 'x', 400);
        ctx.snapshot('失敗');
        await ctx.act(() => {
          loads[ctx.framework].clear();
          document.body.querySelector<HTMLButtonElement>('.ssg-select-editor-retry')?.click();
        }, 120);
        ctx.snapshot('再試行');
        await pressInEditor(ctx, 'Escape');
      },
    });
  });

  // 追加(1.7.0 / 実アプリの点検): 止まったマウスの下に開いた一覧・合う候補の無い自由入力・文字を全部消した確定・
  //   名前の重なる候補・取得中の Enter の後に打った文字・失敗の後の Enter。
  it('実アプリの点検の修正: ポインタの動き・自由入力の一致なしと空・取得中に打った文字・失敗の後の Enter', async () => {
    await expectParity({
      features: ['selectSearch'],
      props: props({}, { allowFreeText: true }),
      watch: ['onRowsChange'],
      steps: async (ctx) => {
        await doubleClick(ctx, 1, 'customer');
        const option = () => document.body.querySelectorAll<HTMLElement>('.ssg-select-editor-popover [role="option"]')[3]!;
        await ctx.act(() => {
          fireEvent.pointerMove(option(), { clientX: 50, clientY: 90, movementX: 0, movementY: 0 });
        });
        ctx.snapshot('動きの無い pointermove');
        await ctx.act(() => {
          fireEvent.pointerMove(option(), { clientX: 52, clientY: 90, movementX: 2, movementY: 0 });
        });
        ctx.snapshot('動いたら乗せた候補');
        await typeInto(ctx, '名古屋');
        ctx.snapshot('合う候補が無い(一覧を出さない)');
        await typeInto(ctx, '');
        ctx.snapshot('全部消した(ハイライト無し)');
        await pressInEditor(ctx, 'Enter');
        ctx.snapshot('空を書いた');
      },
    });
  });

  it('loadOptions: 取得中の Enter の後に打った文字は下のセルの打ち始め・失敗の後の Enter で取り直す', async () => {
    const makeLoad = () => {
      let fail = false;
      return {
        loadOptions: ({ query }: { query: string }) => {
          if (fail) {
            return Promise.reject(new Error('timeout'));
          }
          return new Promise((resolve) => {
            setTimeout(() => resolve(CUSTOMERS.filter((option) => option.label.includes(query))), query === '' ? 0 : 300);
          });
        },
        setFail: (next: boolean) => {
          fail = next;
        },
      };
    };
    const loads = { react: makeLoad(), solid: makeLoad() };
    await expectParity({
      features: ['selectSearch'],
      props: (framework) => props({}, { options: [], loadOptions: loads[framework].loadOptions })(),
      watch: ['onRowsChange'],
      steps: async (ctx) => {
        await doubleClick(ctx, 1, 'customer');
        await ctx.act(() => {}, 40);
        await typeInto(ctx, 'ボルト', 0);
        await pressInEditor(ctx, 'Enter');
        await pressInEditor(ctx, '大');
        await pressInEditor(ctx, 'Enter');
        ctx.snapshot('確定を待っている');
        await ctx.act(() => {}, 700);
        ctx.snapshot('確定して下のセルを打ち始め');
        await pressInEditor(ctx, 'Escape');
        loads[ctx.framework].setFail(true);
        await doubleClick(ctx, 3, 'customer');
        await ctx.act(() => {}, 40);
        await typeInto(ctx, '東京', 400);
        ctx.snapshot('失敗');
        loads[ctx.framework].setFail(false);
        await pressInEditor(ctx, 'Enter');
        await ctx.act(() => {}, 500);
        ctx.snapshot('Enter で取り直した');
        await pressInEditor(ctx, 'Escape');
      },
    });
  }, 20_000);
});