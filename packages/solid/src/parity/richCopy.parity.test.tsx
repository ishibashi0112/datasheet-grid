// 追加(1.12.0 / 書式つきのコピー): React 版と Solid 版の copyFormat="rich" / copyHeaders を同じ操作で動かして、クリップボードへ
//   書いた文字(TSV)と表(text/html)が同じかを見ます(列のグループの段・チップ・切り取り・見出しの飛ばし)。
import { afterEach, beforeAll, beforeEach, describe, it } from 'vitest';
import { fireEvent } from '@solidjs/testing-library';
import { installJsdomLayoutStubs } from '@ishibashi0112/spreadsheet-grid-core/testing';
import { expectParity, type ParityContext } from './harness';

type Row = { id: number; name: string; price: number; status: string };

const call = (ctx: ParityContext, name: string, ...args: unknown[]) =>
  (ctx.handle()[name] as unknown as (...a: unknown[]) => unknown)(...args);

beforeAll(() => {
  installJsdomLayoutStubs({ width: 900, height: 400 });
});

let written: { text: string; html: string | null }[] = [];
beforeEach(() => {
  written = [];
  Object.defineProperty(globalThis, 'ClipboardItem', {
    value: class {
      data: Record<string, Blob>;
      constructor(data: Record<string, Blob>) {
        this.data = data;
      }
    },
    configurable: true,
  });
  Object.defineProperty(navigator, 'clipboard', {
    value: {
      write: async (items: { data: Record<string, Blob> }[]) => {
        const data = items[0]!.data;
        written.push({ text: await data['text/plain']!.text(), html: await data['text/html']!.text() });
      },
      writeText: async (text: string) => {
        written.push({ text, html: null });
      },
    },
    configurable: true,
  });
});
afterEach(() => {
  Reflect.deleteProperty(globalThis, 'ClipboardItem');
  Reflect.deleteProperty(navigator, 'clipboard');
});

const columns = [
  { key: 'name', title: '品名', width: 160 },
  { key: 'price', title: '単価', width: 90, align: 'right', editor: { type: 'number' } },
  { key: 'status', title: '状態', width: 90, conditionalFormat: { chips: { 好調: 'good', 不振: { tone: 'critical', label: '不振!' } } } },
];
const makeRows = (): Row[] => [
  { id: 1, name: '大阪 <たこ焼き>', price: 480, status: '好調' },
  { id: 2, name: '京都\n本店', price: 980, status: '不振' },
  { id: 3, name: '奈良', price: 120, status: '' },
];

const key = async (ctx: ParityContext, name: string, init: Record<string, unknown> = {}) => {
  await ctx.act(() => {
    fireEvent.keyDown(ctx.shell(), { key: name, ...init });
  }, 30);
};
const logLast = (ctx: ParityContext, label: string) => {
  ctx.log(label, written.at(-1) ?? null);
};

describe('React 版と同じ書式つきのコピー', () => {
  it('Ctrl+C の文字と表(見出し・列のグループ・チップ)・切り取り・同じ表へ貼り直すと見出しを飛ばす', async () => {
    await expectParity({
      features: ['richCopy', 'conditionalFormat', 'columnGroups'],
      props: () => ({
        rows: makeRows(),
        columns,
        columnGroups: [{ key: 'sales', title: '売上', children: ['price', 'status'] }],
        rowKeyGetter: (row: Row) => row.id,
        copyFormat: 'rich',
        copyHeaders: true,
        height: 300,
      }),
      watch: ['onRowsChange'],
      steps: async (ctx) => {
        await ctx.act(() => {
          call(ctx, 'selectRange', { start: { row: 0, col: 0 }, end: { row: 1, col: 2 } });
        });
        await key(ctx, 'c', { ctrlKey: true });
        logLast(ctx, '書式つきのコピー');
        await ctx.act(() => {
          call(ctx, 'setActiveCell', { row: 2, col: 0 });
        });
        const pasted = written.at(-1)?.text ?? '';
        await ctx.act(() => {
          fireEvent.paste(ctx.shell(), { clipboardData: { getData: () => pasted } });
        }, 30);
        ctx.snapshot('すぐ貼り直す(見出しを飛ばす)');
        await ctx.act(() => {
          call(ctx, 'selectRange', { start: { row: 0, col: 1 }, end: { row: 0, col: 1 } });
        });
        await key(ctx, 'x', { ctrlKey: true });
        logLast(ctx, '切り取り(見出し無し)');
      },
    });
  }, 20_000);

  it('機能が無いと文字だけ(copyHeaders は効く)', async () => {
    await expectParity({
      features: [],
      allowMissingFeatures: ['richCopy', 'conditionalFormat'],
      props: () => ({
        rows: makeRows(),
        columns,
        rowKeyGetter: (row: Row) => row.id,
        copyFormat: 'rich',
        copyHeaders: true,
        height: 300,
      }),
      steps: async (ctx) => {
        await ctx.act(() => {
          call(ctx, 'selectRange', { start: { row: 0, col: 0 }, end: { row: 0, col: 1 } });
        });
        await key(ctx, 'c', { ctrlKey: true });
        logLast(ctx, '文字だけ');
      },
    });
  }, 20_000);
});