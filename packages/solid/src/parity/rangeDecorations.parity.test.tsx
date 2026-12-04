// 追加(1.13.0 / 範囲の飾り rangeDecorations): React 版と Solid 版の範囲の飾りを同じ操作で動かして、DOM が同じかを見ます。
//   ペインごとの枠・名札の場所・色と塗りと破線・範囲を変えたら同じ要素が動く・並べ替えと絞り込み・アクティブセルの説明。
import { beforeAll, describe, it } from 'vitest';
import { installJsdomLayoutStubs } from '@ishibashi0112/spreadsheet-grid-core/testing';
import { expectParity } from './harness';

type Row = { id: number; name: string; qty: number; note: string };

beforeAll(() => {
  installJsdomLayoutStubs({ width: 900, height: 400 });
});

const makeRows = (): Row[] =>
  Array.from({ length: 10 }, (_, i) => ({ id: i + 1, name: `品目 ${i + 1}`, qty: (10 - i) * 10, note: i % 2 === 0 ? 'a' : 'b' }));

const columns = [
  { key: 'id', title: 'ID', width: 60, pinned: 'left' },
  { key: 'name', title: '品名', width: 140 },
  { key: 'qty', title: '数量', width: 100, align: 'right', editor: { type: 'number' } },
  { key: 'note', title: 'メモ', width: 120 },
  { key: 'tail', title: '右', width: 80, pinned: 'right', getValue: () => '-' },
];

const decorations = [
  { id: 'review', rowKeys: [2, 3], columnKeys: ['name', 'qty'], label: '確認中', color: '#d97706', fill: true },
  { id: 'span', rowKeys: [5], columnKeys: ['id', 'name', 'qty', 'note', 'tail'], label: 'またぐ', lineStyle: 'dashed' },
  { id: 'top', rowKeys: [1], columnKeys: ['note'], label: '上' },
  { id: 'apart', rowKeys: [1, 3, 7], columnKeys: ['note'] },
];

const call = (ctx: { handle: () => Record<string, (...args: never[]) => unknown> }, name: string, ...args: unknown[]) =>
  (ctx.handle()[name] as unknown as (...a: unknown[]) => unknown)(...args);

describe('React 版と同じ範囲の飾り', () => {
  it('枠・名札・色・ペインをまたぐ枠・離れた行', async () => {
    await expectParity({
      features: ['rangeDecorations'],
      props: () => ({ rows: makeRows(), columns, rowKeyGetter: (row: Row) => row.id, rowHeight: 30, height: 360, rangeDecorations: decorations }),
      steps: async (ctx) => {
        ctx.snapshot('はじめ');
        // 両方とも描かずに同じ、を見逃さない。
        if (ctx.container.querySelectorAll('.ssg-range-decoration').length < 5) {
          throw new Error(`[${ctx.framework}] 枠が足りません`);
        }
        const frame = () => ctx.container.querySelector('.ssg-range-decoration[data-ssg-range-decoration="review"]');
        ctx.track('review の枠', frame);
        await ctx.setProps({
          rangeDecorations: [{ ...decorations[0], rowKeys: [6, 7] }, ...decorations.slice(1)],
        });
        ctx.snapshot('review を下へ動かした(同じ要素)');
        await ctx.setProps({ rangeDecorations: decorations.map((decoration) => ({ ...decoration })) });
        ctx.snapshot('同じ中身の新しい配列');
        await ctx.setProps({ rangeDecorations: [] });
        ctx.snapshot('飾りを消した');
      },
    });
  });

  it('並べ替え・絞り込み・アクティブセルの説明', async () => {
    await expectParity({
      features: ['rangeDecorations', 'filtering'],
      props: () => ({ rows: makeRows(), columns, rowKeyGetter: (row: Row) => row.id, rowHeight: 30, height: 360, rangeDecorations: decorations }),
      steps: async (ctx) => {
        await ctx.act(() => {
          call(ctx, 'applyState', { sort: [{ columnKey: 'note', direction: 'asc' }] });
        });
        ctx.snapshot('メモで並べた(1・3・7 が隣り合う)');
        await ctx.act(() => {
          call(ctx, 'applyState', { sort: [], filters: { globalText: '品目 3' } });
        });
        ctx.snapshot('「品目 3」で絞り込み');
        await ctx.act(() => {
          call(ctx, 'applyState', { filters: { globalText: '' } });
        });
        await ctx.act(() => {
          call(ctx, 'setActiveCell', { row: 1, col: 1 });
        });
        ctx.snapshot('名札のあるセルにアクティブセル');
      },
    });
  });
});