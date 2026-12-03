// 追加(1.11.0 / 行ごとのエディタ): React 版と Solid 版の列の editorForRow を同じ操作で動かして、DOM と通知が同じかを見ます。
//   行ごとに開くエディタ(number / select / text)・チェックボックスのセルの描画・貼り付けの既定のパーサ・行の種類を変えたときの
//   描き直し(Solid 版は行を使い回すので、行ごとの判断が替わるか)。
import { beforeAll, describe, it } from 'vitest';
import { fireEvent } from '@solidjs/testing-library';
import { installJsdomLayoutStubs } from '@ishibashi0112/spreadsheet-grid-core/testing';
import { expectParity, type ParityContext } from './harness';

type Kind = 'qty' | 'status' | 'flag' | 'note';
type Row = { id: number; kind: Kind; value: unknown };

const EDITORS: Record<Kind, unknown> = {
  qty: { type: 'number', min: 0, max: 10 },
  status: {
    type: 'select',
    options: [
      { value: 'open', label: '受付' },
      { value: 'done', label: '完了' },
    ],
    clipboard: 'label',
  },
  flag: { type: 'checkbox' },
  note: undefined,
};

const makeRows = (): Row[] => [
  { id: 1, kind: 'qty', value: 3 },
  { id: 2, kind: 'status', value: 'open' },
  { id: 3, kind: 'flag', value: false },
  { id: 4, kind: 'note', value: 'a' },
];

const columns = [
  { key: 'id', title: 'ID', width: 60 },
  { key: 'kind', title: '種類', width: 80 },
  {
    key: 'value',
    title: '値',
    width: 160,
    editable: true,
    editor: { type: 'text' },
    editorForRow: (row: Row) => EDITORS[row.kind],
  },
];

beforeAll(() => {
  installJsdomLayoutStubs({ width: 900, height: 400 });
});

const call = (ctx: ParityContext, name: string, ...args: unknown[]) =>
  (ctx.handle()[name] as unknown as (...a: unknown[]) => unknown)(...args);

const openAt = async (ctx: ParityContext, row: number) => {
  await ctx.act(() => {
    call(ctx, 'setActiveCell', { row, col: 2 });
  });
  await ctx.act(() => {
    fireEvent.keyDown(ctx.shell(), { key: 'F2' });
  });
  const input = ctx.container.querySelector<HTMLInputElement>('.ssg-cell-editor-input');
  ctx.log(`開いたエディタ(${row})`, input ? { type: input.type, className: input.className, value: input.value } : null);
  return input;
};
const logValues = (ctx: ParityContext, label: string) => {
  ctx.log(
    label,
    ctx.rows().map((row) => (row as Row).value),
  );
};

const props = (overrides: Record<string, unknown> = {}) => () => ({
  rows: makeRows(),
  columns,
  rowKeyGetter: (row: Row) => row.id,
  height: 300,
  ...overrides,
});

describe('React 版と同じ行ごとのエディタ(editorForRow)', () => {
  it('行ごとに開くエディタと確定する値・チェックボックスのセル', async () => {
    await expectParity({
      props: props(),
      watch: ['onRowsChange'],
      steps: async (ctx) => {
        ctx.snapshot('はじめ(チェックボックスは flag の行だけ)');
        const number = await openAt(ctx, 0);
        await ctx.act(() => {
          fireEvent.input(number!, { target: { value: '7' } });
          fireEvent.change(number!, { target: { value: '7' } });
        });
        await ctx.act(() => {
          fireEvent.keyDown(number!, { key: 'Enter' });
        });
        logValues(ctx, 'number の行を確定');
        await openAt(ctx, 1);
        ctx.snapshot('select の行を開いた');
        const done = Array.from(document.querySelectorAll<HTMLElement>('.ssg-select-editor-option')).find((option) =>
          option.textContent?.includes('完了'),
        );
        await ctx.act(() => {
          fireEvent.click(done!);
        });
        logValues(ctx, 'select の候補を押した');
        const text = await openAt(ctx, 3);
        await ctx.act(() => {
          fireEvent.input(text!, { target: { value: '12' } });
          fireEvent.change(text!, { target: { value: '12' } });
        });
        await ctx.act(() => {
          fireEvent.keyDown(text!, { key: 'Enter' });
        });
        logValues(ctx, 'text の行を確定(文字のまま)');
      },
    });
  });

  it('貼り付けの既定のパーサと組み込みの検査も行ごと', async () => {
    await expectParity({
      props: props(),
      watch: ['onRowsChange'],
      steps: async (ctx) => {
        await ctx.act(() => {
          call(ctx, 'setActiveCell', { row: 0, col: 2 });
        });
        await ctx.act(() => {
          fireEvent.paste(ctx.shell(), { clipboardData: { getData: () => '11\n完了\nTRUE\n11' } });
        });
        logValues(ctx, '貼り付けた');
        ctx.log('エラーのセル', call(ctx, 'getInvalidCells'));
        ctx.snapshot('貼り付けた後');
      },
    });
  });

  it('行の種類を変えると、その行のエディタとセルの描き方も替わる', async () => {
    await expectParity({
      props: props(),
      watch: ['onRowsChange'],
      steps: async (ctx) => {
        // flag の行を note に、note の行を flag にする(Solid 版は同じ行の要素のまま中身が替わる)。
        const next = makeRows().map((row) =>
          row.kind === 'flag' ? { ...row, kind: 'note' as const, value: 'x' } : row.kind === 'note' ? { ...row, kind: 'flag' as const, value: true } : row,
        );
        await ctx.setProps({ rows: next });
        ctx.snapshot('種類を入れ替えた');
        await openAt(ctx, 2);
        ctx.snapshot('元 flag の行を開いた(text)');
      },
    });
  });
});