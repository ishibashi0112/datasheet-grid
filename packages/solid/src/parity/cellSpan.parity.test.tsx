// 追加(1.16.0 / セルの結合): React 版と Solid 版の spanRows / colSpan を同じ操作で動かして、DOM と通知が同じかを見ます。
//   結合したセルの描き方(縦・横・隠れたセル・中身の器・aria-rowspan / aria-colspan)・隠れたセルを押すと左上・キーで結合を出る・
//   編集の確定とチェックボックスと Delete と貼り付けが結合のすべての行へ・並べ替えの後の結び直し・エクスポートの cellSpans・
//   機能なしの構成。
import { beforeAll, describe, it } from 'vitest';
import { fireEvent } from '@solidjs/testing-library';
import { installJsdomLayoutStubs } from '@ishibashi0112/spreadsheet-grid-core/testing';
import { expectParity, type ParityContext } from './harness';

type Row = { id: number; dept: string; team: string; name: string; note: string; done: boolean };

beforeAll(() => {
  installJsdomLayoutStubs({ width: 900, height: 400 });
});

const makeRows = (): Row[] => [
  { id: 1, dept: '営業', team: '東', name: '佐藤', note: 'a', done: true },
  { id: 2, dept: '営業', team: '東', name: '鈴木', note: 'b', done: true },
  { id: 3, dept: '営業', team: '西', name: '高橋', note: 'c', done: false },
  { id: 4, dept: '開発', team: '西', name: '小計', note: '', done: false },
  { id: 5, dept: '開発', team: '北', name: '伊藤', note: 'e', done: false },
  { id: 6, dept: '', team: '', name: '渡辺', note: 'f', done: true },
  { id: 7, dept: '', team: '', name: '山本', note: 'g', done: true },
];

const columns = [
  { key: 'dept', title: '部署', width: 100, spanRows: true },
  {
    key: 'team',
    title: 'チーム',
    width: 100,
    spanRows: ({ rowA, rowB }: { rowA: Row; rowB: Row }) => rowA.dept === rowB.dept && rowA.team === rowB.team,
  },
  { key: 'name', title: '名前', width: 120, colSpan: ({ row }: { row: Row }) => (row.name === '小計' ? 2 : 1) },
  { key: 'note', title: 'メモ', width: 120 },
  { key: 'done', title: '済', width: 60, editor: { type: 'checkbox' }, spanRows: true },
];

const call = (ctx: ParityContext, name: string, ...args: unknown[]) =>
  (ctx.handle()[name] as unknown as (...a: unknown[]) => unknown)(...args);

const cellOf = (ctx: ParityContext, rowKey: number, columnKey: string): HTMLElement => {
  const element = ctx.container.querySelector<HTMLElement>(
    `.ssg-body-row[data-row-key="${rowKey}"] [data-ssg-col-key="${columnKey}"]`,
  );
  if (!element) {
    throw new Error(`[${ctx.framework}] 行 ${rowKey} の ${columnKey} のセルがありません`);
  }
  return element;
};

const logState = (ctx: ParityContext, label: string) => {
  ctx.log(label, { active: call(ctx, 'getActiveCell'), selection: call(ctx, 'getSelection') });
};

describe('React 版と同じセルの結合', () => {
  it('描き方・押す・キー・書き込み・並べ替え・エクスポート', async () => {
    await expectParity({
      features: ['cellSpan', 'export'],
      controlledRows: true,
      watch: ['onRowsChange', 'onActiveCellChange'],
      callOrder: 'byName',
      props: () => ({
        rows: makeRows(),
        columns,
        rowKeyGetter: (row: Row) => row.id,
        rowHeight: 30,
        height: 360,
      }),
      steps: async (ctx) => {
        ctx.snapshot('はじめ');
        if (!ctx.container.querySelector('.ssg-body-cell--spanned')) {
          throw new Error(`[${ctx.framework}] 結合したセルがありません`);
        }
        await ctx.act(() => {
          fireEvent.pointerDown(cellOf(ctx, 3, 'note'), { button: 0, pointerId: 1 });
          fireEvent.pointerUp(cellOf(ctx, 3, 'note'), { button: 0, pointerId: 1 });
        });
        logState(ctx, 'メモの 3 行目');
        await ctx.act(() => {
          fireEvent.keyDown(ctx.shell(), { key: 'ArrowLeft' });
        });
        logState(ctx, '← でチーム(縦の結合の 3 行目 = 左上へ寄せない・入ったセルを覚える)');
        await ctx.act(() => {
          fireEvent.keyDown(ctx.shell(), { key: 'ArrowLeft' });
        });
        logState(ctx, '← で部署(営業の結合)');
        await ctx.act(() => {
          fireEvent.keyDown(ctx.shell(), { key: 'ArrowDown' });
        });
        logState(ctx, '↓ で結合の下へ');
        await ctx.act(() => {
          fireEvent.keyDown(ctx.shell(), { key: 'ArrowUp' });
        });
        await ctx.act(() => {
          fireEvent.keyDown(ctx.shell(), { key: 'ArrowRight', shiftKey: true });
        });
        logState(ctx, 'Shift+→ で範囲が結合を含む');
        ctx.snapshot('範囲の選択');
        // 編集の確定は結合のすべての行へ
        await ctx.act(() => {
          call(ctx, 'selectCell', 0, 0);
        });
        await ctx.act(() => {
          fireEvent.keyDown(ctx.shell(), { key: 'F2' });
        });
        ctx.snapshot('結合の編集');
        await ctx.act(() => {
          const input = ctx.container.querySelector<HTMLInputElement>('.ssg-cell-editor-input');
          if (!input) {
            throw new Error(`[${ctx.framework}] エディタがありません`);
          }
          fireEvent.input(input, { target: { value: '営業部' } });
          fireEvent.keyDown(input, { key: 'Enter' });
        });
        await ctx.act(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())));
        ctx.snapshot('確定の後');
        logState(ctx, 'Enter の後は結合の下');
        // チェックボックスの Space
        await ctx.act(() => {
          call(ctx, 'selectCell', 1, 4);
        });
        await ctx.act(() => {
          fireEvent.keyDown(ctx.shell(), { key: ' ' });
        });
        ctx.snapshot('チェックボックス');
        // Delete は結合のすべての行を空に
        await ctx.act(() => {
          call(ctx, 'selectCell', 3, 1);
        });
        await ctx.act(() => {
          fireEvent.keyDown(ctx.shell(), { key: 'Delete' });
        });
        ctx.snapshot('Delete');
        // 並べ替えの後の結び直し
        await ctx.act(() => {
          call(ctx, 'applyState', { sort: [{ key: 'name', direction: 'asc' }] });
        });
        ctx.snapshot('並べ替えの後');
        ctx.log('エクスポート', call(ctx, 'getExportData', { includeCellSpans: true }));
      },
    });
  });

  it('機能なしの構成は結合せずに描く', async () => {
    await expectParity({
      allowMissingFeatures: true,
      props: () => ({
        rows: makeRows(),
        columns,
        rowKeyGetter: (row: Row) => row.id,
        rowHeight: 30,
        height: 360,
      }),
      steps: async (ctx) => {
        ctx.snapshot('機能なし');
        if (ctx.container.querySelector('.ssg-body-cell--spanned')) {
          throw new Error(`[${ctx.framework}] 機能なしなのに結合しています`);
        }
      },
    });
  });
});
