// 追加(1.10.0 / Excel のキー): React 版と Solid 版の excelShortcuts を同じ操作で動かして、DOM と通知が同じかを見ます。
//   切り取り(既定で効く。同じ文字を貼ると元を空にする・1 回の変更・元に戻す・外した指定)と、書いた表だけで効く 6 つ
//   (Ctrl+D / Ctrl+R / Ctrl+; / Shift+Space / Ctrl+Space / エディタの Ctrl+Enter)、既定の表では 6 つが何もしないこと。
import { afterAll, beforeAll, describe, it, vi } from 'vitest';
import { fireEvent } from '@solidjs/testing-library';
import { installJsdomLayoutStubs } from '@ishibashi0112/spreadsheet-grid-core/testing';
import { expectParity, type ParityContext } from './harness';

type Row = { id: number; name: string; note: string; qty: number | null; kind: string };

const makeRows = (): Row[] => [
  { id: 1, name: 'alpha', note: 'n1', qty: 1, kind: 'a' },
  { id: 2, name: 'beta', note: 'n2', qty: 2, kind: 'b' },
  { id: 3, name: 'gamma', note: 'n3', qty: 3, kind: 'a' },
  { id: 4, name: 'delta', note: 'n4', qty: 4, kind: 'b' },
];

const columns = [
  { key: 'name', title: '名前', width: 100 },
  { key: 'note', title: 'メモ', width: 100 },
  { key: 'qty', title: '数量', width: 80, editor: { type: 'number' } },
  {
    key: 'kind',
    title: '種類',
    width: 80,
    editor: { type: 'select', options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }] },
  },
];

let clipboardText = '';
beforeAll(() => {
  installJsdomLayoutStubs({ width: 900, height: 400 });
  Object.defineProperty(navigator, 'clipboard', {
    value: {
      writeText: (text: string) => {
        clipboardText = text;
        return Promise.resolve();
      },
    },
    configurable: true,
  });
});
afterAll(() => {
  Reflect.deleteProperty(navigator, 'clipboard');
});

const call = (ctx: ParityContext, name: string, ...args: unknown[]) =>
  (ctx.handle()[name] as unknown as (...a: unknown[]) => unknown)(...args);

const select = async (ctx: ParityContext, start: { row: number; col: number }, end?: { row: number; col: number }) => {
  await ctx.act(() => {
    call(ctx, 'selectCell', start.row, start.col);
    if (end) {
      call(ctx, 'selectRange', { start, end });
    }
  });
};
// キーを押し、既定の動きを止めたか(グリッドが受けたか)も控える。
const press = async (ctx: ParityContext, label: string, init: KeyboardEventInit & { key: string }, target?: Element) => {
  let notPrevented = true;
  await ctx.act(() => {
    notPrevented = fireEvent.keyDown(target ?? ctx.shell(), init);
  });
  ctx.log(label, { prevented: !notPrevented });
};
const cut = async (ctx: ParityContext) => {
  clipboardText = '';
  await ctx.act(async () => {
    fireEvent.keyDown(ctx.shell(), { key: 'x', ctrlKey: true });
    await Promise.resolve();
    await Promise.resolve();
  });
};
const paste = async (ctx: ParityContext, text: string) => {
  await ctx.act(() => {
    fireEvent.paste(ctx.shell(), { clipboardData: { getData: () => text } });
  });
};
const logRows = (ctx: ParityContext, label: string) => {
  ctx.log(label, {
    rows: ctx.rows().map((row) => {
      const r = row as Row;
      return [r.name, r.note, r.qty, r.kind];
    }),
    selection: call(ctx, 'getSelection'),
  });
};
const editorInput = (ctx: ParityContext): HTMLInputElement => {
  const element = ctx.container.querySelector<HTMLInputElement>('.ssg-cell-editor-input');
  if (!element) {
    throw new Error(`[${ctx.framework}] エディタがありません`);
  }
  return element;
};

const props = (overrides: Record<string, unknown> = {}) => () => ({
  rows: makeRows(),
  columns,
  rowKeyGetter: (row: Row) => row.id,
  height: 300,
  ...overrides,
});

describe('React 版と同じ切り取り(Ctrl / ⌘ + X。既定で効く)', () => {
  it('同じ文字を貼ると元を空にする・重なる移動・元に戻す・違う文字は普通の貼り付け', async () => {
    await expectParity({
      props: props(),
      watch: ['onRowsChange'],
      steps: async (ctx) => {
        await select(ctx, { row: 0, col: 0 }, { row: 1, col: 1 });
        await cut(ctx);
        ctx.log('切り取った文字', clipboardText);
        ctx.snapshot('切り取った(点線・値はそのまま)');
        await select(ctx, { row: 2, col: 1 });
        await paste(ctx, clipboardText);
        logRows(ctx, '貼り付けた(元が空になる)');
        ctx.snapshot('貼り付けた');
        await press(ctx, 'Ctrl+Z', { key: 'z', ctrlKey: true });
        logRows(ctx, '元に戻した(1 回で元どおり)');
        // 重なる移動(1 行下へ)。
        await select(ctx, { row: 0, col: 0 }, { row: 1, col: 0 });
        await cut(ctx);
        await select(ctx, { row: 1, col: 0 });
        await paste(ctx, clipboardText);
        logRows(ctx, '重なる移動');
        // 切り取りの後に違う文字を貼ると普通の貼り付け(元は残す)。
        await select(ctx, { row: 3, col: 1 });
        await cut(ctx);
        await select(ctx, { row: 0, col: 1 });
        await paste(ctx, 'other');
        logRows(ctx, '違う文字を貼った');
        // Escape で点線を消すと切り取りも終わる。
        await select(ctx, { row: 3, col: 0 });
        await cut(ctx);
        await press(ctx, 'Escape', { key: 'Escape' });
        await select(ctx, { row: 2, col: 0 });
        await paste(ctx, clipboardText);
        logRows(ctx, 'Escape の後に貼った');
      },
    });
  });

  it('excelShortcuts={false} と { cut: false } では Ctrl+X は何もしない・readOnly はコピーだけ', async () => {
    // { cut: false } は書かなかったほかの 6 つが効く(機能の部品が要る)。
    for (const option of [false, { cut: false }]) {
      await expectParity({
        features: option === false ? [] : ['excelShortcuts'],
        props: props({ excelShortcuts: option }),
        watch: ['onRowsChange'],
        steps: async (ctx) => {
          await select(ctx, { row: 0, col: 0 });
          await press(ctx, 'Ctrl+X', { key: 'x', ctrlKey: true });
          ctx.snapshot('Ctrl+X(点線なし)');
        },
      });
    }
    await expectParity({
      props: props({ readOnly: true }),
      watch: ['onRowsChange'],
      steps: async (ctx) => {
        await select(ctx, { row: 0, col: 0 });
        await cut(ctx);
        ctx.log('readOnly の切り取り', clipboardText);
        await select(ctx, { row: 1, col: 0 });
        await paste(ctx, clipboardText);
        logRows(ctx, 'readOnly で貼った');
      },
    });
  });
});

describe('React 版と同じ 6 つのキー(excelShortcuts で書いた表だけ)', () => {
  it('既定の表では Ctrl+D / Ctrl+R / Ctrl+; / Shift+Space / Ctrl+Space は何もしない', async () => {
    await expectParity({
      props: props(),
      watch: ['onRowsChange'],
      steps: async (ctx) => {
        await select(ctx, { row: 0, col: 0 }, { row: 2, col: 0 });
        await press(ctx, 'Ctrl+D', { key: 'd', ctrlKey: true });
        await press(ctx, 'Ctrl+R', { key: 'r', ctrlKey: true });
        await press(ctx, 'Ctrl+;', { key: ';', ctrlKey: true });
        await press(ctx, 'Ctrl+Space', { key: ' ', ctrlKey: true });
        logRows(ctx, '既定の表');
      },
    });
  });

  it('Ctrl+D / Ctrl+R / Shift+Space / Ctrl+Space と 1 回の変更・元に戻す', async () => {
    await expectParity({
      features: ['excelShortcuts'],
      props: props({ excelShortcuts: true }),
      watch: ['onRowsChange'],
      steps: async (ctx) => {
        await select(ctx, { row: 0, col: 0 }, { row: 2, col: 1 });
        await press(ctx, 'Ctrl+D(範囲)', { key: 'd', ctrlKey: true });
        logRows(ctx, '範囲の先頭の行を下へ');
        ctx.snapshot('Ctrl+D の後');
        await press(ctx, 'Ctrl+Z', { key: 'z', ctrlKey: true });
        logRows(ctx, '元に戻した');
        await select(ctx, { row: 3, col: 2 });
        await press(ctx, 'Ctrl+D(1 セル)', { key: 'd', ctrlKey: true });
        logRows(ctx, '上のセルを下へ');
        await select(ctx, { row: 1, col: 1 });
        await press(ctx, 'Ctrl+R(1 セル)', { key: 'r', ctrlKey: true });
        logRows(ctx, '左のセルを右へ');
        await select(ctx, { row: 1, col: 1 });
        await press(ctx, 'Shift+Space', { key: ' ', shiftKey: true });
        logRows(ctx, '行を選んだ');
        ctx.snapshot('行を選んだ');
        await select(ctx, { row: 1, col: 2 });
        await press(ctx, 'Ctrl+Space', { key: ' ', ctrlKey: true });
        logRows(ctx, '列を選んだ');
        ctx.snapshot('列を選んだ');
      },
    });
  });

  it('Ctrl+; は今日の日付(数値・選択の列は書かない)・fillDown: false は何もしない', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 2, 10, 0, 0));
    try {
      await expectParity({
        features: ['excelShortcuts'],
        props: props({ excelShortcuts: { fillDown: false } }),
        watch: ['onRowsChange'],
        steps: async (ctx) => {
          await select(ctx, { row: 0, col: 1 }, { row: 1, col: 3 });
          await press(ctx, 'Ctrl+;', { key: ';', ctrlKey: true });
          logRows(ctx, '今日の日付');
          await select(ctx, { row: 0, col: 0 }, { row: 2, col: 0 });
          await press(ctx, 'Ctrl+D(fillDown: false)', { key: 'd', ctrlKey: true });
          logRows(ctx, 'fillDown: false');
        },
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it('エディタの Ctrl+Enter は選んだ範囲へ一括で入れる(1 セルは Enter と同じだが動かない)', async () => {
    await expectParity({
      features: ['excelShortcuts'],
      props: props({ excelShortcuts: true }),
      watch: ['onRowsChange'],
      steps: async (ctx) => {
        await select(ctx, { row: 0, col: 0 }, { row: 2, col: 1 });
        await press(ctx, 'F2', { key: 'F2' });
        await ctx.act(() => {
          fireEvent.input(editorInput(ctx), { target: { value: 'X' } });
        });
        await press(ctx, 'Ctrl+Enter', { key: 'Enter', ctrlKey: true }, editorInput(ctx));
        logRows(ctx, '一括で入れた(選択は残る)');
        ctx.snapshot('一括で入れた');
        await press(ctx, 'Ctrl+Z', { key: 'z', ctrlKey: true });
        logRows(ctx, '元に戻した');
        await select(ctx, { row: 3, col: 0 });
        await press(ctx, 'F2(1 セル)', { key: 'F2' });
        await ctx.act(() => {
          fireEvent.input(editorInput(ctx), { target: { value: 'Y' } });
        });
        await press(ctx, 'Ctrl+Enter(1 セル)', { key: 'Enter', ctrlKey: true }, editorInput(ctx));
        logRows(ctx, '1 セル(動かない)');
      },
    });
  });
});