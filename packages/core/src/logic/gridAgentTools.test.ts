// 追加(1.14.0 / エージェントの道具): registerGridAgentTools(WebMCP への登録)と、ハンドルの偽物で動かす道具の単体テストです。
//   本物のグリッドでの確かめは React 版の ai/gridAgentTools.integration.test.tsx と Solid 版の比較テスト。
// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { createGridAgentTools, registerGridAgentTools, type GridAgentTarget } from './gridAgentTools';
import type { GridColumn } from '../model/gridTypes.unbound';

type Row = { id: number; name: string };
const columns: GridColumn<Row>[] = [
  { key: 'id', title: 'ID', width: 80 },
  { key: 'name', title: '名前', width: 120, filterType: 'textSet' },
];

const fakeTarget = (overrides: Partial<GridAgentTarget> = {}): GridAgentTarget => ({
  getState: () => ({ version: 2, columnWidths: {}, filters: { globalText: '', columnFilters: {} }, sort: [] }),
  applyState: vi.fn(),
  getRowCounts: () => ({ shown: 2, total: 2 }),
  getRowKey: (index) => (index === 0 ? 1 : index === 1 ? 2 : null),
  getViewRowIndex: (key) => (key === 1 ? 0 : key === 2 ? 1 : -1),
  getColIndex: (key) => (key === 'id' ? 0 : key === 'name' ? 1 : -1),
  getActiveCell: () => null,
  getSelection: () => null,
  revealRow: vi.fn(),
  getExportData: () => ({ columns: [], rows: [] }),
  setCellValues: vi.fn(() => ({ written: 0, skipped: [] })),
  ...overrides,
});

afterEach(() => {
  delete (document as unknown as { modelContext?: unknown }).modelContext;
  delete (navigator as unknown as { modelContext?: unknown }).modelContext;
  vi.restoreAllMocks();
});

describe('registerGridAgentTools', () => {
  it('WebMCP の無いブラウザでは何もせず false', async () => {
    const agent = createGridAgentTools<Row>({ grid: () => fakeTarget(), columns });
    expect(await registerGridAgentTools(agent)).toBe(false);
  });

  it('document.modelContext.registerTool に道具ごとに登録し、execute は道具を呼ぶ', async () => {
    const registered: Record<string, unknown>[] = [];
    const registerTool = vi.fn(async (tool: Record<string, unknown>, options?: { signal?: AbortSignal }) => {
      registered.push({ ...tool, registeredWith: options });
    });
    (document as unknown as { modelContext: unknown }).modelContext = { registerTool };
    const agent = createGridAgentTools<Row>({ grid: () => fakeTarget(), columns, name: 'people' });
    const controller = new AbortController();
    expect(await registerGridAgentTools(agent, { signal: controller.signal })).toBe(true);
    expect(registered.map((tool) => tool.name)).toEqual(['people_get_view', 'people_set_view', 'people_go_to_row']);
    expect(registered[0]?.registeredWith).toEqual({ signal: controller.signal });
    expect(registered[0]?.annotations).toEqual({ readOnlyHint: true });
    const execute = registered[0]?.execute as (input: unknown, client?: unknown) => Promise<{ ok: boolean }>;
    expect((await execute({}, {})).ok).toBe(true);
  });

  it('navigator.modelContext(古い実装)にも登録し、abort で unregisterTool も呼ぶ', async () => {
    const unregisterTool = vi.fn();
    (navigator as unknown as { modelContext: unknown }).modelContext = { registerTool: vi.fn(), unregisterTool };
    const agent = createGridAgentTools<Row>({ grid: () => fakeTarget(), columns });
    const controller = new AbortController();
    await registerGridAgentTools(agent, { signal: controller.signal });
    controller.abort();
    expect(unregisterTool.mock.calls.map((call) => call[0])).toEqual(['grid_get_view', 'grid_set_view', 'grid_go_to_row']);
  });

  it('登録できない道具は飛ばし(開発時に警告)、もう abort していたら登録しない', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const registerTool = vi.fn((tool: Record<string, unknown>) => {
      if (tool.name === 'grid_set_view') {
        throw new Error('duplicate');
      }
    });
    (document as unknown as { modelContext: unknown }).modelContext = { registerTool };
    const agent = createGridAgentTools<Row>({ grid: () => fakeTarget(), columns });
    expect(await registerGridAgentTools(agent)).toBe(true);
    expect(registerTool).toHaveBeenCalledTimes(3);
    expect(warn).toHaveBeenCalledTimes(1);
    const controller = new AbortController();
    controller.abort();
    registerTool.mockClear();
    expect(await registerGridAgentTools(agent, { signal: controller.signal })).toBe(false);
    expect(registerTool).not.toHaveBeenCalled();
  });
});

describe('createGridAgentTools(偽のハンドル)', () => {
  it('思わぬ例外は { ok: false } にして onToolCall にも渡す', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const onToolCall = vi.fn();
    const agent = createGridAgentTools<Row>({
      grid: () =>
        fakeTarget({
          getState: () => {
            throw new Error('boom');
          },
        }),
      columns,
      onToolCall,
    });
    expect(await agent.execute('grid_get_view', {})).toEqual({ ok: false, error: 'boom' });
    expect(onToolCall).toHaveBeenCalledWith({ name: 'grid_get_view', input: {}, output: { ok: false, error: 'boom' } });
    expect(error).toHaveBeenCalled();
  });

  it('description は道具の説明に入り、ref の形({ current })も受ける', async () => {
    const agent = createGridAgentTools<Row>({ grid: { current: fakeTarget() }, columns, description: '社員の表' });
    expect(agent.definitions.every((tool) => tool.description.includes('Table: 社員の表.'))).toBe(true);
    expect((await agent.execute('grid_get_view', undefined)).ok).toBe(true);
  });

  it('go_to_row は数のキーを文字で書いても見つけ、見せた後にセルを選ぶ列を渡す', async () => {
    const target = fakeTarget();
    const agent = createGridAgentTools<Row>({ grid: () => target, columns });
    const output = await agent.execute('grid_go_to_row', { rowKey: '2', index: null, column: null });
    expect(output).toMatchObject({ ok: true, rowKey: 2, column: 'id' });
    expect(target.revealRow).toHaveBeenCalledWith(2, { columnKey: 'id' });
  });

  it('set_cells は見せない列に書かず、数のキーを文字で書いても行を見つける', async () => {
    const target = fakeTarget();
    const agent = createGridAgentTools<Row>({ grid: () => target, columns, editCells: true, columnHints: { id: false } });
    await agent.execute('grid_set_cells', {
      edits: [
        { rowKey: '1', column: 'name', value: 'A' },
        { rowKey: 1, column: 'id', value: 5 },
      ],
    });
    expect(target.setCellValues).toHaveBeenCalledWith([{ rowKey: 1, columnKey: 'name', value: 'A' }]);
  });
});