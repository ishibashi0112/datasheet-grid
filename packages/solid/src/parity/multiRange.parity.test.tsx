// 追加(1.19.0 / 複数の範囲): React 版と Solid 版の multiRangeSelection を同じ操作で動かして、DOM と通知が同じかを見ます。
//   Ctrl + クリック・行番号・列見出しで範囲を足す・足した範囲の枠(`.ssg-selection-overlay--extra`)・セル / 行番号 / 列見出しの印・
//   下部バーの番地と数・選択範囲の集計・コピー(そろうとき)とコピーできないときの案内・Delete・ハンドルの getSelectionRanges /
//   selectRanges・普通のクリックで 1 つに戻る・prop を外したら足した範囲を外す・右クリックの標準の項目の対象。
import { afterAll, beforeAll, describe, it } from 'vitest';
import { fireEvent } from '@solidjs/testing-library';
import { installJsdomLayoutStubs } from '@ishibashi0112/spreadsheet-grid-core/testing';
import { expectParity, type ParityContext } from './harness';

type Row = { id: number; a: number; b: number; c: number; d: string };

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

const makeRows = (): Row[] =>
  Array.from({ length: 8 }, (_, i) => ({ id: i + 1, a: i + 1, b: (i + 1) * 10, c: (i + 1) * 100, d: `品目 ${i + 1}` }));

const columns = [
  { key: 'a', title: 'A', width: 80, editor: { type: 'number' } },
  { key: 'b', title: 'B', width: 80, editor: { type: 'number' } },
  { key: 'c', title: 'C', width: 80, editor: { type: 'number' } },
  { key: 'd', title: 'D', width: 120, editor: { type: 'text' } },
];

const pointer = { button: 0, pointerId: 1, isPrimary: true, pointerType: 'mouse' };

const cellRange = (r0: number, c0: number, r1: number, c1: number) => ({
  type: 'cell' as const,
  range: { start: { row: r0, col: c0 }, end: { row: r1, col: c1 } },
});

const call = (ctx: ParityContext, name: string, ...args: unknown[]) =>
  (ctx.handle()[name] as unknown as (...a: unknown[]) => unknown)(...args);

const cellOf = (ctx: ParityContext, row: number, columnKey: string): HTMLElement => {
  const element = ctx.container.querySelector<HTMLElement>(
    `.ssg-body-row[data-row-index="${row}"] [data-ssg-col-key="${columnKey}"]`,
  );
  if (!element) {
    throw new Error(`[${ctx.framework}] ${row} 行目の ${columnKey} のセルがありません`);
  }
  return element;
};

const rowHeader = (ctx: ParityContext, row: number): HTMLElement => {
  const element = ctx.container.querySelector<HTMLElement>(`.ssg-body-row[data-row-index="${row}"] .ssg-row-header-cell`);
  if (!element) {
    throw new Error(`[${ctx.framework}] 行番号のセルがありません: ${row}`);
  }
  return element;
};

const click = async (ctx: ParityContext, target: HTMLElement, init: { ctrlKey?: boolean; shiftKey?: boolean } = {}) => {
  await ctx.act(() => {
    fireEvent.pointerDown(target, { ...pointer, ...init });
    fireEvent.pointerUp(window, { ...pointer, ...init });
  });
};

const logRanges = (ctx: ParityContext, label: string) => {
  ctx.log(label, {
    ranges: call(ctx, 'getSelectionRanges'),
    selection: call(ctx, 'getSelection'),
    active: call(ctx, 'getActiveCell'),
    extraOverlays: ctx.container.querySelectorAll('.ssg-selection-overlay--extra').length,
  });
};

describe('React 版と同じ複数の範囲', () => {
  it('Ctrl + クリック・行番号・列見出しで足す・バー・集計・コピー・Delete・ハンドル・prop を外す', async () => {
    await expectParity({
      features: ['multiRangeSelection', 'selectionAggregates', 'export'],
      controlledRows: true,
      watch: ['onRowsChange', 'onActiveCellChange'],
      callOrder: 'byName',
      props: () => ({
        rows: makeRows(),
        columns,
        rowKeyGetter: (row: Row) => row.id,
        rowHeight: 30,
        height: 360,
        multiRangeSelection: true,
      }),
      steps: async (ctx) => {
        await click(ctx, cellOf(ctx, 0, 'a'));
        await ctx.act(() => {
          fireEvent.keyDown(ctx.shell(), { key: 'ArrowDown', shiftKey: true });
        });
        await click(ctx, cellOf(ctx, 3, 'c'), { ctrlKey: true });
        logRanges(ctx, 'A1:A2 と C4');
        ctx.snapshot('2 つの範囲');
        // Ctrl を押したまま広げる(最後の範囲だけ広がる)
        await ctx.act(() => {
          fireEvent.keyDown(ctx.shell(), { key: 'ArrowRight', shiftKey: true });
        });
        logRanges(ctx, 'Shift+→ で最後の範囲を広げる');
        // 行番号を Ctrl で足す
        await click(ctx, rowHeader(ctx, 6), { ctrlKey: true });
        logRanges(ctx, '行 7 を足す');
        ctx.snapshot('行を足した');
        // 列見出しを Ctrl で足す
        await click(ctx, ctx.header('d'), { ctrlKey: true });
        logRanges(ctx, '列 D を足す');
        ctx.snapshot('列を足した');
        // 行と列のそろわない範囲のコピーは案内
        clipboardText = '';
        await ctx.act(() => {
          fireEvent.keyDown(ctx.shell(), { key: 'c', ctrlKey: true });
        });
        ctx.log('そろわないコピー', { clipboard: clipboardText });
        ctx.snapshot('コピーできない案内');
        // ハンドルで行のそろう 2 つの範囲を選んでコピー
        await ctx.act(() => {
          call(ctx, 'selectRanges', [cellRange(1, 0, 2, 0), cellRange(1, 2, 2, 3)]);
        });
        logRanges(ctx, 'selectRanges で 2 つ');
        clipboardText = '';
        await ctx.act(() => {
          fireEvent.keyDown(ctx.shell(), { key: 'c', ctrlKey: true });
        });
        ctx.log('そろうコピー', { clipboard: clipboardText });
        ctx.log('選んだ範囲のエクスポート', call(ctx, 'getExportData', { scope: 'selection' }));
        ctx.snapshot('そろう 2 つの範囲');
        // Delete はすべての範囲
        await ctx.act(() => {
          fireEvent.keyDown(ctx.shell(), { key: 'Delete' });
        });
        ctx.snapshot('Delete の後');
        // 普通のクリックで 1 つに戻る
        await click(ctx, cellOf(ctx, 5, 'b'));
        logRanges(ctx, '普通のクリック');
        // もう一度足してから prop を外す
        await click(ctx, cellOf(ctx, 6, 'd'), { ctrlKey: true });
        logRanges(ctx, 'もう一度足す');
        await ctx.setProps({ multiRangeSelection: false });
        logRanges(ctx, 'prop を外した');
        ctx.snapshot('prop を外した');
      },
    });
  });

  it('右クリックの標準の項目は足した範囲の中なら範囲に効く', async () => {
    await expectParity({
      features: ['multiRangeSelection', 'contextMenu', 'standardContextMenu'],
      controlledRows: true,
      watch: ['onRowsChange'],
      callOrder: 'byName',
      props: () => ({
        rows: makeRows(),
        columns,
        rowKeyGetter: (row: Row) => row.id,
        rowHeight: 30,
        height: 360,
        multiRangeSelection: true,
        enableContextMenu: 'standard',
      }),
      steps: async (ctx) => {
        await ctx.act(() => {
          call(ctx, 'selectRanges', [cellRange(0, 0, 1, 0), cellRange(4, 2, 4, 3)]);
        });
        await ctx.act(() => {
          fireEvent.contextMenu(cellOf(ctx, 1, 'a'), { button: 2, clientX: 40, clientY: 80 });
        });
        ctx.log('項目', Array.from(document.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')).map(
          (item) => `${item.querySelector('.ssg-menu-label')?.textContent ?? ''}${item.disabled ? ' (押せない)' : ''}`,
        ));
        ctx.snapshot('足した範囲の中で右クリック');
        await ctx.act(() => {
          const item = Array.from(document.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')).find(
            (element) => element.querySelector('.ssg-menu-label')?.textContent === '内容を消す',
          );
          if (!item) {
            throw new Error(`[${ctx.framework}] 「内容を消す」がありません`);
          }
          fireEvent.click(item);
        });
        logRanges(ctx, '内容を消した後');
        ctx.snapshot('内容を消した後');
      },
    });
  });
});