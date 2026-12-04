// 追加(1.13.0 / 差分の表示 trackChanges の baseline): React 版と Solid 版の差分の表示を同じ操作で動かして、DOM と通知が同じかを
//   見ます。変更のセルの色と説明・追加の行・削除の行(showRemoved)・下部バーの件数と ▲ ▼・goToNextChange / goToPrevChange・
//   打ち直し・revertChanges・changedOnly / showOriginal・並べ替えと絞り込みの中の削除の行・baseline の差し替え・↓ の読み飛ばし。
import { beforeAll, describe, it } from 'vitest';
import { fireEvent } from '@solidjs/testing-library';
import { installJsdomLayoutStubs } from '@ishibashi0112/spreadsheet-grid-core/testing';
import { expectParity, type ParityContext } from './harness';

type Row = { code: string; name: string; price: number; done: boolean };

beforeAll(() => {
  installJsdomLayoutStubs({ width: 900, height: 400 });
});

const november: Row[] = [
  { code: 'P1', name: 'ボルト', price: 100, done: false },
  { code: 'P2', name: 'ナット', price: 50, done: true },
  { code: 'P3', name: '座金', price: 30, done: false },
  { code: 'P4', name: 'ねじ', price: 80, done: false },
  { code: 'P5', name: 'ピン', price: 20, done: true },
];
// P1 の単価を変更・P3 と P5 を削除・P9 を追加・P2 の済を変更。
const december = (): Row[] => [
  { ...november[0]!, price: 120 },
  { ...november[1]!, done: false },
  november[3]!,
  { code: 'P9', name: 'ナット大', price: 60, done: false },
];

const columns = [
  { key: 'code', title: '品番', width: 70, readOnly: true },
  { key: 'name', title: '品名', width: 140 },
  { key: 'price', title: '単価', width: 100, editor: { type: 'number' }, valueFormatter: ({ value }: { value: unknown }) => `${String(value)} 円` },
  { key: 'done', title: '済', width: 60, editor: { type: 'checkbox' } },
];

const pointer = { button: 0, pointerId: 1, isPrimary: true, pointerType: 'mouse' };
const call = (ctx: ParityContext, name: string, ...args: unknown[]) =>
  (ctx.handle()[name] as unknown as (...a: unknown[]) => unknown)(...args);

const click = async (ctx: ParityContext, row: number, key: string) => {
  await ctx.act(() => {
    const target = ctx.cell(row, key);
    fireEvent.pointerDown(target, pointer);
    fireEvent.pointerUp(window, pointer);
    fireEvent.click(target, pointer);
  });
};
const editorInput = (ctx: ParityContext): HTMLInputElement => {
  const element = ctx.container.querySelector<HTMLInputElement>('.ssg-cell-editor-input');
  if (!element) {
    throw new Error(`[${ctx.framework}] エディタがありません`);
  }
  return element;
};
const edit = async (ctx: ParityContext, row: number, key: string, value: string) => {
  await click(ctx, row, key);
  await ctx.act(() => {
    fireEvent.keyDown(ctx.shell(), { key: 'F2' });
  });
  await ctx.act(() => {
    fireEvent.input(editorInput(ctx), { target: { value } });
  });
  await ctx.act(() => {
    fireEvent.keyDown(editorInput(ctx), { key: 'Enter' });
  });
};
const navButton = (ctx: ParityContext, index: 0 | 1): HTMLButtonElement => {
  const button = ctx.container.querySelectorAll<HTMLButtonElement>('.ssg-bar-diff-nav-btn')[index];
  if (!button) {
    throw new Error(`[${ctx.framework}] 変更を回るボタンがありません`);
  }
  return button;
};

const props = (overrides: Record<string, unknown> = {}) => () => ({
  rows: december(),
  columns,
  rowKeyGetter: (row: Row) => row.code,
  trackChanges: { baseline: november, showRemoved: true },
  height: 300,
  ...overrides,
});

describe('React 版と同じ差分の表示', () => {
  it('印・削除の行・バーの件数、打ち直し・取り消し、getChanges', async () => {
    await expectParity({
      features: ['changeTracking', 'diffView'],
      props: props(),
      watch: ['onRowsChange', 'onChangesChange'],
      steps: async (ctx) => {
        ctx.snapshot('はじめ');
        // 両方とも描かずに同じ、を見逃さない。
        if (ctx.container.querySelectorAll('.ssg-body-row--removed').length === 0 || !ctx.container.querySelector('.ssg-bar-chip--diff')) {
          throw new Error(`[${ctx.framework}] 削除の行か差分のチップがありません`);
        }
        ctx.log('getChanges', call(ctx, 'getChanges'));
        await edit(ctx, 1, 'name', 'ナット改');
        ctx.snapshot('品名を変えた');
        await edit(ctx, 0, 'price', '100');
        ctx.snapshot('単価を baseline の値へ打ち直した');
        await ctx.act(() => {
          call(ctx, 'revertChanges', ['P2']);
        });
        ctx.snapshot('P2 を取り消した');
        await ctx.act(() => {
          fireEvent.keyDown(ctx.shell(), { key: 'z', ctrlKey: true });
        });
        ctx.snapshot('元に戻す');
        ctx.log('getChanges(最後)', call(ctx, 'getChanges'));
      },
    });
  });

  it('goToNextChange / goToPrevChange と ▲ ▼(削除の行の目印・端から反対の端へ・アクティブセルを動かすと目印が外れる)', async () => {
    await expectParity({
      features: ['changeTracking', 'diffView'],
      props: props(),
      steps: async (ctx) => {
        for (let i = 0; i < 6; i += 1) {
          await ctx.act(() => {
            ctx.log(`次 ${i}`, call(ctx, 'goToNextChange'));
          });
          ctx.log(`次 ${i} の後`, call(ctx, 'getActiveCell'));
          ctx.snapshot(`次へ ${i}`);
        }
        await ctx.act(() => {
          ctx.log('前', call(ctx, 'goToPrevChange'));
        });
        ctx.snapshot('前へ');
        await ctx.act(() => {
          const button = navButton(ctx, 0);
          button.focus();
          fireEvent.click(button);
        });
        ctx.log('▲ の後のフォーカスはボタン', document.activeElement === navButton(ctx, 0));
        ctx.snapshot('▲ を押した');
        await ctx.act(() => {
          fireEvent.click(navButton(ctx, 1));
        });
        ctx.snapshot('▼ を押した');
        await click(ctx, 0, 'name');
        ctx.snapshot('セルを押した(目印が外れる)');
      },
    });
  });

  // 追加(1.13.0 の実アプリでの点検 RD4-02 / RD3-05 / RD5-07 / RD2-10)
  it('回った先の読み上げ・削除の行に着いた後の ↓・changedOnly で変更が無いときの文字', async () => {
    await expectParity({
      features: ['changeTracking', 'diffView'],
      props: props(),
      steps: async (ctx) => {
        const live = () => ctx.container.querySelector('.ssg-visually-hidden[aria-live="polite"]')?.textContent ?? null;
        for (let i = 0; i < 3; i += 1) {
          await ctx.act(() => {
            call(ctx, 'goToNextChange');
          });
          ctx.log(`読み上げ ${i}`, live());
          // 両方とも読み上げが無くて同じ、を見逃さない。
          if (!live()) {
            throw new Error(`[${ctx.framework}] 読み上げの文字がありません`);
          }
        }
        await ctx.act(() => {
          fireEvent.keyDown(ctx.shell(), { key: 'ArrowDown' });
        });
        ctx.log('削除の行から ↓', call(ctx, 'getActiveCell'));
        ctx.snapshot('削除の行から ↓');
      },
    });
    await expectParity({
      features: ['changeTracking', 'diffView'],
      props: props({ rows: november, trackChanges: { baseline: november, changedOnly: true } }),
      steps: async (ctx) => {
        const empty = ctx.container.querySelector('.ssg-empty-state')?.textContent ?? null;
        if (empty !== '変更はありません') {
          throw new Error(`[${ctx.framework}] 空の表の文字が違います: ${String(empty)}`);
        }
      },
    });
  });

  // 追加(1.13.0 の実アプリでの点検 RD6-02 / RD6-01)
  it('ツリーデータの changedOnly(変更のある行と上の親だけ)・showRemoved の revertChanges() で行が重ならない', async () => {
    type Node = { id: string; parent: string | null; name: string; qty: number };
    const base: Node[] = [
      { id: 'A', parent: null, name: '親 A', qty: 0 },
      { id: 'a1', parent: 'A', name: '子 a1', qty: 1 },
      { id: 'B', parent: null, name: '親 B', qty: 0 },
      { id: 'b1', parent: 'B', name: '子 b1', qty: 3 },
      { id: 'b2', parent: 'B', name: '子 b2', qty: 4 },
    ];
    await expectParity({
      features: ['changeTracking', 'diffView', 'treeData'],
      props: () => ({
        rows: base.map((row) => (row.id === 'b1' ? { ...row, qty: 30 } : row)),
        columns: [
          { key: 'name', title: '名前', width: 160 },
          { key: 'qty', title: '数', width: 80, editor: { type: 'number' } },
        ],
        rowKeyGetter: (row: Node) => row.id,
        treeData: { getParentKey: (row: Node) => row.parent, column: 'name' },
        trackChanges: { baseline: base, changedOnly: true },
        height: 300,
      }),
      steps: async (ctx) => {
        if (ctx.container.querySelectorAll('.ssg-body-row[data-row-key="a1"]').length !== 0) {
          throw new Error(`[${ctx.framework}] 変更の無い行が出ています`);
        }
        ctx.snapshot('変更のある行と上の親');
      },
    });
    await expectParity({
      features: ['changeTracking', 'diffView'],
      props: props(),
      watch: ['onRowsChange'],
      steps: async (ctx) => {
        await ctx.act(() => {
          call(ctx, 'revertChanges');
        });
        const keys = Array.from(ctx.container.querySelectorAll('.ssg-body-row[data-row-key]'))
          .filter((el) => el.querySelector('[data-ssg-col-key="name"]') !== null)
          .map((el) => el.getAttribute('data-row-key'));
        if (new Set(keys).size !== keys.length) {
          throw new Error(`[${ctx.framework}] 同じキーの行が重なっています: ${keys.join(',')}`);
        }
        ctx.snapshot('すべて取り消した');
      },
    });
  });

  it('changedOnly と showOriginal・並べ替えと絞り込みの中の削除の行', async () => {
    await expectParity({
      features: ['changeTracking', 'diffView', 'filtering'],
      props: props({ trackChanges: { baseline: november, showRemoved: true, changedOnly: true, showOriginal: true } }),
      steps: async (ctx) => {
        ctx.snapshot('変更のある行だけ・前の値');
        await ctx.setProps({ trackChanges: { baseline: november, showRemoved: true, showOriginal: true } });
        await ctx.act(() => {
          call(ctx, 'applyState', { sort: [{ columnKey: 'price', direction: 'asc' }] });
        });
        ctx.snapshot('単価の昇順(削除の行も baseline の値で並ぶ)');
        await ctx.act(() => {
          call(ctx, 'applyState', { sort: [], filters: { globalText: 'ナット' } });
        });
        ctx.snapshot('「ナット」で絞り込み');
      },
    });
  });

  it('↓ は削除の行を読み飛ばす・baseline の差し替え・外す', async () => {
    await expectParity({
      features: ['changeTracking', 'diffView'],
      props: props(),
      watch: ['onChangesChange'],
      steps: async (ctx) => {
        await click(ctx, 1, 'name');
        await ctx.act(() => {
          fireEvent.keyDown(ctx.shell(), { key: 'ArrowDown' });
        });
        ctx.log('↓ の後', call(ctx, 'getActiveCell'));
        ctx.snapshot('↓ で削除の行を飛ばした');
        await ctx.setProps({ trackChanges: { baseline: december(), showRemoved: true } });
        ctx.snapshot('baseline を今の行にした(変更なし)');
        await ctx.setProps({ trackChanges: false });
        ctx.snapshot('trackChanges を外した');
      },
    });
  });
});