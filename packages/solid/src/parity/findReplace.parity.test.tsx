// 追加(1.12.0 / 検索と置換): React 版と Solid 版の find={{ replace: true }} を同じ操作で動かして、DOM と通知が同じかを見ます。
//   Ctrl+F / Ctrl+H / ▸ の開閉・置換後の欄の Enter(1 件ずつ)・すべて置換(1 回の onRowsChange・飛ばしたセルの数)・元に戻す・
//   「選んだ範囲だけ」(範囲が要る知らせ・範囲の色・範囲の中だけ)・ハンドルの replaceNext / replaceAll・読み取り専用にしたら消える。
import { beforeAll, describe, it } from 'vitest';
import { fireEvent } from '@solidjs/testing-library';
import { installJsdomLayoutStubs } from '@ishibashi0112/spreadsheet-grid-core/testing';
import { expectParity, type ParityContext } from './harness';

type Row = { id: number; name: string; origin: string; client: string; price: number };

beforeAll(() => {
  installJsdomLayoutStubs({ width: 900, height: 400 });
});

const ORIGINS = [
  { value: 'osaka', label: '大阪倉庫' },
  { value: 'kansai', label: '関西倉庫' },
];
const makeRows = (): Row[] => [
  { id: 1, name: '大阪 たこ焼き', origin: 'osaka', client: '大阪商事', price: 480 },
  { id: 2, name: '北海道 じゃがいも', origin: 'kansai', client: '東京物産', price: 1280 },
  { id: 3, name: '大阪産 玉ねぎ 大阪', origin: 'osaka', client: '関西食品', price: 2350 },
  { id: 4, name: '京都 九条ねぎ', origin: 'kansai', client: '大阪フーズ', price: 980 },
];
const columns = [
  { key: 'name', title: '品名', width: 160 },
  {
    key: 'origin',
    title: '出荷元',
    width: 120,
    editor: { type: 'select', options: ORIGINS },
    valueFormatter: ({ value }: { value: unknown }) => ORIGINS.find((option) => option.value === value)?.label ?? '',
  },
  { key: 'client', title: '取引先', width: 120, readOnly: true },
  { key: 'price', title: '単価', width: 90, editor: { type: 'number' } },
];

const call = (ctx: ParityContext, name: string, ...args: unknown[]) =>
  (ctx.handle()[name] as unknown as (...a: unknown[]) => unknown)(...args);
const inputs = (ctx: ParityContext) => Array.from(ctx.container.querySelectorAll<HTMLInputElement>('.ssg-find-bar-input'));
const button = (ctx: ParityContext, label: string) => {
  const found = Array.from(ctx.container.querySelectorAll<HTMLButtonElement>('.ssg-find-bar-text-btn')).find(
    (element) => element.textContent === label,
  );
  if (!found) {
    throw new Error(`[${ctx.framework}] ボタン「${label}」がありません`);
  }
  return found;
};

const props = (overrides: Record<string, unknown> = {}) => () => ({
  rows: makeRows(),
  columns,
  rowKeyGetter: (row: Row) => row.id,
  find: { replace: true },
  enableUndoRedo: true,
  height: 300,
  ...overrides,
});

describe('React 版と同じ検索と置換', () => {
  it('開閉・置換(1 件ずつ)・すべて置換・元に戻す', async () => {
    await expectParity({
      features: ['find', 'findReplace'],
      props: props(),
      watch: ['onRowsChange', 'onFindChange'],
      steps: async (ctx) => {
        await ctx.act(() => {
          fireEvent.keyDown(ctx.shell(), { key: 'f', ctrlKey: true });
        });
        ctx.snapshot('Ctrl+F(置換の段は閉じている)');
        await ctx.act(() => {
          (ctx.container.querySelector('.ssg-find-bar-toggle') as HTMLButtonElement).click();
        });
        ctx.snapshot('▸ で置換の段を開いた');
        await ctx.act(() => {
          fireEvent.input(inputs(ctx)[0] as HTMLInputElement, { target: { value: '大阪' } });
        }, 120);
        await ctx.act(() => {
          fireEvent.input(inputs(ctx)[1] as HTMLInputElement, { target: { value: '神戸' } });
        });
        ctx.snapshot('「大阪」→「神戸」');
        await ctx.act(() => {
          fireEvent.keyDown(inputs(ctx)[1] as HTMLInputElement, { key: 'Enter' });
        }, 120);
        ctx.snapshot('Enter で 1 件置換して次へ');
        await ctx.act(() => {
          button(ctx, '置換').click();
        }, 120);
        ctx.snapshot('出荷元は候補に無い名前になるので飛ばす');
        await ctx.act(() => {
          button(ctx, 'すべて置換').click();
        }, 200);
        ctx.snapshot('すべて置換');
        const names = (ctx.rows() as Row[]).map((row) => row.name);
        if (names.some((name) => name.includes('大阪')) || !names.includes('神戸 たこ焼き')) {
          throw new Error(`[${ctx.framework}] 置換されていません: ${names.join(' / ')}`);
        }
        await ctx.act(() => {
          fireEvent.keyDown(inputs(ctx)[0] as HTMLInputElement, { key: 'Escape' });
        });
        await ctx.act(() => {
          fireEvent.keyDown(ctx.shell(), { key: 'z', ctrlKey: true });
        });
        ctx.snapshot('閉じて元に戻す(すべて置換がまとめて戻る)');
        await ctx.act(() => {
          fireEvent.keyDown(ctx.shell(), { key: 'h', ctrlKey: true });
        });
        ctx.snapshot('Ctrl+H(置換の段も開く)');
        await ctx.act(() => {
          fireEvent.keyDown(ctx.container.querySelector('.ssg-find-bar-check input') as HTMLInputElement, { key: 'Escape' });
        });
        ctx.snapshot('「選んだ範囲だけ」のチェックボックスで Esc(検索バーを閉じる)');
        if (ctx.container.querySelector('.ssg-find-bar') !== null) {
          throw new Error(`[${ctx.framework}] チェックボックスの Esc で検索バーが閉じません`);
        }
      },
    });
  }, 20_000);

  it('「選んだ範囲だけ」・ハンドルの replaceNext / replaceAll・読み取り専用', async () => {
    await expectParity({
      features: ['find', 'findReplace'],
      props: props(),
      watch: ['onRowsChange'],
      steps: async (ctx) => {
        await ctx.act(() => {
          call(ctx, 'openFind', { query: '大阪', replace: true });
        }, 120);
        await ctx.act(() => {
          (ctx.container.querySelector('.ssg-find-bar-check input') as HTMLInputElement).click();
        });
        ctx.snapshot('範囲が無いので入らない');
        await ctx.act(() => {
          call(ctx, 'selectRange', { start: { row: 2, col: 0 }, end: { row: 3, col: 2 } });
        });
        await ctx.act(() => {
          (ctx.container.querySelector('.ssg-find-bar-check input') as HTMLInputElement).click();
        }, 120);
        ctx.snapshot('範囲の中だけ(色と件数)');
        // 入れたらアクティブセルは範囲の中の当たりへ(1.12.0 の実アプリの点検 RC6-03)。
        const active = call(ctx, 'getActiveCell') as { row: number; col: number } | null;
        ctx.log('getActiveCell', active);
        if (active?.row !== 2 || active.col !== 0) {
          throw new Error(`[${ctx.framework}] アクティブセルが範囲の中の当たりへ移っていません: ${JSON.stringify(active)}`);
        }
        await ctx.act(async () => {
          ctx.log('replaceAll', await (call(ctx, 'replaceAll', '関西') as Promise<unknown>));
        }, 200);
        ctx.snapshot('範囲の中だけ置換');
        if ((ctx.rows() as Row[])[0]?.name !== '大阪 たこ焼き' || (ctx.rows() as Row[])[2]?.name !== '関西産 玉ねぎ 関西') {
          throw new Error(`[${ctx.framework}] 範囲の中だけになっていません`);
        }
        await ctx.act(() => {
          (ctx.container.querySelector('.ssg-find-bar-check input') as HTMLInputElement).click();
        }, 120);
        await ctx.act(() => {
          ctx.log('replaceNext', call(ctx, 'replaceNext', '奈良'));
        }, 120);
        ctx.snapshot('範囲を外して replaceNext');
        await ctx.setProps({ readOnly: true });
        ctx.snapshot('読み取り専用(置換の段が消える)');
        await ctx.act(() => {
          ctx.log('replaceNext(読み取り専用)', call(ctx, 'replaceNext', 'x'));
        });
      },
    });
  }, 20_000);

  it('打つ前に選んだ範囲・値の変わらない置換・最後の当たりの後もボタンにフォーカス(1.12.0 の実アプリの点検)', async () => {
    await expectParity({
      features: ['find', 'findReplace'],
      props: props(),
      watch: ['onRowsChange'],
      steps: async (ctx) => {
        await ctx.act(() => {
          call(ctx, 'selectRange', { start: { row: 0, col: 0 }, end: { row: 1, col: 0 } });
        });
        await ctx.act(() => {
          fireEvent.keyDown(ctx.shell(), { key: 'h', ctrlKey: true });
        });
        await ctx.act(() => {
          fireEvent.input(inputs(ctx)[0] as HTMLInputElement, { target: { value: '大阪' } });
        }, 120);
        await ctx.act(() => {
          (ctx.container.querySelector('.ssg-find-bar-check input') as HTMLInputElement).click();
        }, 120);
        ctx.snapshot('打つ前に選んだ範囲で「選んだ範囲だけ」');
        if (!(ctx.container.querySelector('.ssg-find-bar-check input') as HTMLInputElement).checked) {
          throw new Error(`[${ctx.framework}] 打つ前に選んだ範囲を使っていません`);
        }
        await ctx.act(() => {
          (ctx.container.querySelector('.ssg-find-bar-check input') as HTMLInputElement).click();
        }, 120);
        await ctx.act(() => {
          fireEvent.input(inputs(ctx)[0] as HTMLInputElement, { target: { value: '倉庫' } });
        }, 120);
        await ctx.act(() => {
          fireEvent.input(inputs(ctx)[1] as HTMLInputElement, { target: { value: '倉庫' } });
        });
        await ctx.act(() => {
          button(ctx, '置換').click();
        }, 120);
        ctx.snapshot('値の変わらない置換は飛ばす');
        await ctx.act(() => {
          fireEvent.input(inputs(ctx)[0] as HTMLInputElement, { target: { value: '九条' } });
        }, 120);
        await ctx.act(() => {
          fireEvent.input(inputs(ctx)[1] as HTMLInputElement, { target: { value: '万願寺' } });
        });
        const replace = button(ctx, '置換');
        replace.focus();
        await ctx.act(() => {
          replace.click();
        }, 120);
        ctx.snapshot('最後の当たりを置換した後');
        if (replace.getAttribute('aria-disabled') !== 'true' || document.activeElement !== replace) {
          throw new Error(`[${ctx.framework}] 最後の当たりの後にボタンからフォーカスが外れました`);
        }
        await ctx.act(() => {
          replace.click();
        }, 120);
        ctx.snapshot('止まったボタンを押しても何もしない');
        await ctx.act(() => {
          call(ctx, 'focus');
        });
        await ctx.act(() => {
          call(ctx, 'openFind');
        }, 60);
        if (document.activeElement !== inputs(ctx)[0]) {
          throw new Error(`[${ctx.framework}] 開いたままの openFind で検索の欄へ戻りません`);
        }
      },
    });
  }, 20_000);

  it('範囲は行で覚え、置換した行が絞り込みから外れても下の行を範囲に入れない(1.12.0 のレビュー)', async () => {
    await expectParity({
      features: ['find', 'findReplace', 'filtering'],
      props: props({
        rows: [
          { id: 1, name: '大阪 A', origin: 'osaka', client: '', price: 1 },
          { id: 2, name: '大阪 B', origin: 'osaka', client: '', price: 2 },
          { id: 3, name: '大阪 C', origin: 'osaka', client: '', price: 3 },
        ],
        enableColumnFilter: true,
      }),
      watch: ['onRowsChange'],
      steps: async (ctx) => {
        await ctx.act(() => {
          call(ctx, 'applyState', { filters: { columnFilters: { name: { kind: 'text', value: '大阪' } } } });
        });
        await ctx.act(() => {
          call(ctx, 'openFind', { query: '大阪', replace: true });
        }, 120);
        await ctx.act(() => {
          call(ctx, 'selectRange', { start: { row: 0, col: 0 }, end: { row: 1, col: 0 } });
        });
        await ctx.act(() => {
          (ctx.container.querySelector('.ssg-find-bar-check input') as HTMLInputElement).click();
        }, 120);
        ctx.snapshot('範囲は 2 行');
        await ctx.act(() => {
          ctx.log('replaceNext', call(ctx, 'replaceNext', '神戸'));
        }, 200);
        ctx.snapshot('置換した行が絞り込みから外れた後(範囲は 1 行)');
        await ctx.act(async () => {
          ctx.log('replaceAll', await (call(ctx, 'replaceAll', '神戸') as Promise<unknown>));
        }, 200);
        ctx.snapshot('範囲の中だけ置換');
        if ((ctx.rows() as Row[]).map((row) => row.name).join() !== '神戸 A,神戸 B,大阪 C') {
          throw new Error(`[${ctx.framework}] 範囲の外の行を置換しました`);
        }
      },
    });
  }, 20_000);

  it('絞り込みの中で範囲の当たりを使い切っても範囲は外れない(1.12.0 の実アプリの点検 RC3-09 / RC3-13)', async () => {
    await expectParity({
      features: ['find', 'findReplace', 'filtering'],
      props: props({
        rows: [
          { id: 1, name: '大阪 A', origin: 'osaka', client: '', price: 1 },
          { id: 2, name: '大阪 B', origin: 'osaka', client: '', price: 2 },
          { id: 3, name: '大阪 C', origin: 'osaka', client: '', price: 3 },
        ],
        enableGlobalFilter: true,
      }),
      watch: ['onRowsChange'],
      steps: async (ctx) => {
        await ctx.act(() => {
          call(ctx, 'applyState', { filters: { globalText: '大阪' } });
        });
        await ctx.act(() => {
          call(ctx, 'openFind', { query: '大阪', replace: true });
        }, 120);
        await ctx.act(() => {
          call(ctx, 'selectRange', { start: { row: 0, col: 0 }, end: { row: 1, col: 0 } });
        });
        await ctx.act(() => {
          (ctx.container.querySelector('.ssg-find-bar-check input') as HTMLInputElement).click();
        }, 120);
        for (let i = 0; i < 2; i += 1) {
          await ctx.act(() => {
            ctx.log('replaceNext', call(ctx, 'replaceNext', '神戸'));
          }, 200);
        }
        ctx.snapshot('範囲の当たりを使い切った(範囲は空)');
        await ctx.act(() => {
          button(ctx, '置換').click();
        }, 200);
        ctx.snapshot('当たりの無い置換(置換するものがありません)');
        if ((ctx.rows() as Row[]).map((row) => row.name).join() !== '神戸 A,神戸 B,大阪 C') {
          throw new Error(`[${ctx.framework}] 範囲の外の行を置換しました`);
        }
      },
    });
  }, 20_000);
});