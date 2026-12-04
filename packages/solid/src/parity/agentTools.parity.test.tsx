// 追加(1.14.0 / エージェントの道具): React 版と Solid 版のハンドルの getRowCounts / getRowKey / setCellValues /
//   getExportData の rows と、/ai の createGridAgentTools の道具を同じ操作で動かし、DOM・通知・結果が同じかを見ます。
import { beforeAll, describe, expect, it } from 'vitest';
import { installJsdomLayoutStubs } from '@ishibashi0112/spreadsheet-grid-core/testing';
import { createGridAgentTools, type GridAgentTarget } from '../ai';
import type { GridColumn } from '../index';
import { expectParity, type ParityContext } from './harness';

type Row = { id: string; name: string; qty: number; status: string; tags: string[] };

beforeAll(() => {
  installJsdomLayoutStubs({ width: 900, height: 400 });
});

const makeRows = (): Row[] => [
  { id: 'A-1', name: 'ボルト', qty: 10, status: 'ok', tags: [] },
  { id: 'A-2', name: 'ナット', qty: 4, status: 'ok', tags: ['x'] },
  { id: 'A-3', name: 'ワッシャー', qty: 0, status: 'hold', tags: [] },
];

const columns: GridColumn<Row>[] = [
  { key: 'id', title: '品番', width: 80, readOnly: true },
  { key: 'name', title: '品名', width: 140, filterType: 'textSet' },
  { key: 'qty', title: '数量', width: 90, filterType: 'numberSet', editor: { type: 'number', min: 0 }, validationMode: 'reject' },
  {
    key: 'status',
    title: '状態',
    width: 100,
    editor: {
      type: 'select',
      options: [
        { value: 'ok', label: '通常' },
        { value: 'hold', label: '保留' },
      ],
    },
  },
  {
    key: 'tags',
    title: 'タグ',
    width: 120,
    editor: {
      type: 'select',
      multiple: true,
      options: [
        { value: 'x', label: 'X' },
        { value: 'y', label: 'Y' },
      ],
    },
  },
];

const call = (ctx: ParityContext, name: string, ...args: unknown[]) =>
  (ctx.handle()[name] as unknown as (...a: unknown[]) => unknown)(...args);

const props = (overrides: Record<string, unknown> = {}) => () => ({
  rows: makeRows(),
  columns,
  rowKeyGetter: (row: Row) => row.id,
  trackChanges: true,
  enableColumnFilter: true,
  height: 300,
  ...overrides,
});

describe('React 版と同じエージェントの道具', () => {
  it('setCellValues・getRowCounts・getRowKey・getExportData の rows', async () => {
    await expectParity({
      features: ['export', 'changeTracking', 'multiSelect', 'filtering'],
      props: props(),
      watch: ['onRowsChange', 'onChangesChange'],
      steps: async (ctx) => {
        ctx.log('getRowCounts', call(ctx, 'getRowCounts'));
        ctx.log('getRowKey(1)', call(ctx, 'getRowKey', 1));
        await ctx.act(() => {
          const result = call(ctx, 'setCellValues', [
              { rowKey: 'A-1', columnKey: 'name', value: 'ボルト M6' },
              { rowKey: 'A-2', columnKey: 'qty', value: '１２' },
              { rowKey: 'A-3', columnKey: 'status', value: '通常' },
              { rowKey: 'A-1', columnKey: 'tags', value: ['Y', 'x'] },
              { rowKey: 'A-1', columnKey: 'id', value: 'Z' },
              { rowKey: 'A-2', columnKey: 'status', value: 'lost' },
              { rowKey: 'A-3', columnKey: 'qty', value: -5 },
              { rowKey: 'A-9', columnKey: 'name', value: 'x' },
          ]) as { written: number; skipped: unknown[] };
          // 両方とも 4 つ書いて 4 つ飛ばす(比べる前に、両方が同じく失敗していないことを確かめる)。
          expect([result.written, result.skipped.length]).toEqual([4, 4]);
          ctx.log('setCellValues', result);
        });
        ctx.snapshot('まとめて書いた(印つき)');
        ctx.log('getExportData rows', call(ctx, 'getExportData', { rows: { start: 1, count: 5 }, includeRowKeys: true }));
        await ctx.act(() => {
          call(ctx, 'undo');
        });
        ctx.snapshot('元に戻す 1 回で戻る');
      },
    });
  });

  it('createGridAgentTools の道具(見え方を読む / 変える・行へ移る・読む・書く)', async () => {
    await expectParity({
      features: ['export', 'changeTracking', 'multiSelect', 'filtering'],
      props: props(),
      watch: ['onRowsChange'],
      steps: async (ctx) => {
        const agent = createGridAgentTools<Row>({
          grid: () => ctx.handle() as unknown as GridAgentTarget,
          columns,
          name: 'parts',
          readRows: true,
          readSelection: true,
          editCells: true,
        });
        const run = async (name: string, input: unknown) => {
          await ctx.act(async () => {
            const output = await agent.execute(name, input);
            expect(output.ok, `${ctx.framework} ${name}`).toBe(true);
            ctx.log(name, output);
          });
        };
        await run('parts_get_view', {});
        await run('parts_set_view', {
          mode: 'replace',
          filters: [{ column: 'qty', op: '>', value: '1', values: null, to: null }],
          sort: [{ column: 'qty', direction: 'asc' }],
          search: null,
          hide: [],
          show: [],
        });
        ctx.snapshot('絞り込んで並べた');
        await run('parts_read_rows', { start: 0, count: 10, columns: null });
        await run('parts_go_to_row', { rowKey: 'A-1', index: null, column: 'status' });
        ctx.snapshot('A-1 の状態へ移った');
        await run('parts_read_selection', {});
        await run('parts_set_cells', {
          edits: [
            { rowKey: 'A-1', column: 'status', value: 'hold' },
            { rowKey: 'A-3', column: 'name', value: 'x' },
          ],
        });
        ctx.snapshot('書いた');
      },
    });
  });
});