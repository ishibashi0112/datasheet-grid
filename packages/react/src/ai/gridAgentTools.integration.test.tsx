// 追加(1.14.0 / エージェントの道具): 入口 /ai の createGridAgentTools を本物のグリッドと組み合わせて確かめます。
//   道具の一覧と形(strict のスキーマ)・見え方を読む / 変える・行へ移る・行と選択を読む・セルに書く(元に戻す 1 回)・
//   確認(confirm)・見せない列(columnHints: false)・グリッドが無いとき・onToolCall と、React のフック useGridAgentTools。
// @vitest-environment jsdom
import { describe, it, expect, vi, beforeAll, afterEach } from 'vitest';
import { render, cleanup, act } from '@testing-library/react';
import { createRef, useEffect, useRef, useState, type RefObject } from 'react';

import { SpreadsheetGrid } from '../SpreadsheetGrid';
import {
  createGridAgentTools,
  useGridAgentTools,
  type GridAgentToolOutput,
  type GridAgentTools,
  type GridAgentToolsOptions,
} from '../ai';
import type { GridColumn, SpreadsheetGridHandle } from '../model/gridTypes';

beforeAll(() => {
  if (!('ResizeObserver' in globalThis)) {
    class ResizeObserverStub {
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    }
    (globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = ResizeObserverStub;
  }
  if (!Element.prototype.scrollTo) {
    Element.prototype.scrollTo = () => {};
  }
});

afterEach(() => {
  cleanup();
});

type Row = { id: string; name: string; warehouse: string; stock: number; status: string; cost: number };

const columns: GridColumn<Row>[] = [
  { key: 'id', title: '品番', width: 80, readOnly: true },
  { key: 'name', title: '品名', width: 160, filterType: 'textSet' },
  {
    key: 'warehouse',
    title: '倉庫',
    width: 80,
    filterType: 'set',
    filterOptions: [
      { value: '東京', label: '東京' },
      { value: '大阪', label: '大阪' },
    ],
  },
  {
    key: 'stock',
    title: '在庫数',
    width: 80,
    filterType: 'numberSet',
    editor: { type: 'number', min: 0 },
    validationMode: 'reject',
  },
  {
    key: 'status',
    title: '状態',
    width: 100,
    editor: {
      type: 'select',
      options: [
        { value: 'ok', label: '通常' },
        { value: 'ordered', label: '発注済み' },
      ],
    },
  },
  { key: 'cost', title: '原価', width: 80 },
];

const initialRows: Row[] = [
  { id: 'P-001', name: 'ボールペン', warehouse: '東京', stock: 240, status: 'ok', cost: 50 },
  { id: 'P-002', name: 'ノート', warehouse: '大阪', stock: 8, status: 'ok', cost: 80 },
  { id: 'P-003', name: '付箋', warehouse: '東京', stock: 5, status: 'ok', cost: 30 },
  { id: 'P-004', name: 'チェア', warehouse: '東京', stock: 0, status: 'ok', cost: 9000 },
];

let currentRows: Row[] = [];

function Harness({ gridRef }: { gridRef: RefObject<SpreadsheetGridHandle<Row> | null> }) {
  const [rows, setRows] = useState(initialRows);
  useEffect(() => {
    currentRows = rows;
  }, [rows]);
  return (
    <SpreadsheetGrid
      ref={gridRef}
      columns={columns}
      rows={rows}
      onRowsChange={setRows}
      rowKeyGetter={(row) => row.id}
      enableColumnFilter
      enableGlobalFilter
    />
  );
}

const setup = (extra?: Partial<GridAgentToolsOptions<Row>>) => {
  const grid = createRef<SpreadsheetGridHandle<Row>>();
  render(<Harness gridRef={grid} />);
  const agent = createGridAgentTools<Row>({ grid, columns, name: 'inventory', ...extra });
  const call = async (name: string, input: unknown = {}): Promise<GridAgentToolOutput & Record<string, unknown>> => {
    let output: GridAgentToolOutput | undefined;
    await act(async () => {
      output = await agent.execute(name, input);
    });
    return output as GridAgentToolOutput & Record<string, unknown>;
  };
  return { grid, agent, call };
};

// strict のスキーマ: すべての object が additionalProperties: false で、properties をすべて required に並べる。
const checkStrict = (schema: unknown, path = '$'): string[] => {
  if (!schema || typeof schema !== 'object') {
    return [];
  }
  const node = schema as Record<string, unknown>;
  const problems: string[] = [];
  if (node.type === 'object') {
    const keys = Object.keys((node.properties as Record<string, unknown> | undefined) ?? {});
    const required = (node.required as string[] | undefined) ?? [];
    if (node.additionalProperties !== false) {
      problems.push(`${path}: additionalProperties`);
    }
    if (keys.length !== required.length || keys.some((key) => !required.includes(key))) {
      problems.push(`${path}: required`);
    }
  }
  for (const [key, value] of Object.entries(node)) {
    if (Array.isArray(value)) {
      value.forEach((item, index) => problems.push(...checkStrict(item, `${path}.${key}[${index}]`)));
    } else if (value && typeof value === 'object') {
      problems.push(...checkStrict(value, `${path}.${key}`));
    }
  }
  return problems;
};

describe('createGridAgentTools', () => {
  it('既定は見え方の 3 つ、許すと読む・書く道具が増え、名前の頭は name(使えない文字は _)', () => {
    const grid = createRef<SpreadsheetGridHandle<Row>>();
    expect(createGridAgentTools({ grid, columns }).definitions.map((tool) => tool.name)).toEqual([
      'grid_get_view',
      'grid_set_view',
      'grid_go_to_row',
    ]);
    const all = createGridAgentTools({ grid, columns, name: '在庫 table', readRows: true, readSelection: true, editCells: true });
    expect(all.definitions.map((tool) => tool.name)).toEqual([
      '___table_get_view',
      '___table_set_view',
      '___table_go_to_row',
      '___table_read_rows',
      '___table_read_selection',
      '___table_set_cells',
    ]);
    for (const tool of all.definitions) {
      expect(tool.name).toMatch(/^[A-Za-z0-9_-]{1,64}$/);
      expect(checkStrict(tool.inputSchema)).toEqual([]);
      expect(JSON.parse(JSON.stringify(tool))).toEqual(tool);
    }
    // 読む道具は表を変えず、利用者の書いた文字を返す。
    expect(all.tools.find((tool) => tool.name.endsWith('read_rows'))?.annotations).toEqual({
      readOnlyHint: true,
      untrustedContentHint: true,
    });
    expect(all.tools.find((tool) => tool.name.endsWith('set_cells'))?.annotations).toEqual({ readOnlyHint: false });
  });

  it('get_view は列・今の条件・件数・選択を返し、行のデータは返さない', async () => {
    const { call, grid } = setup({ editCells: true, columnHints: { cost: false } });
    act(() => {
      grid.current!.setActiveCell({ row: 1, col: 1 });
    });
    const output = await call('inventory_get_view');
    expect(output.ok).toBe(true);
    expect(output.rowCounts).toEqual({ shown: 4, total: 4 });
    expect(output.activeCell).toEqual({ rowKey: 'P-002', column: 'name' });
    const text = JSON.stringify(output);
    expect(text).toContain('warehouse');
    expect(text).not.toContain('cost');
    expect(text).not.toContain('ボールペン');
    // 書ける列(読み取り専用の品番は出さない)。
    expect((output.editableColumns as string[]).join('\n')).toContain('status "状態": choice; values: "ok" (通常), "ordered" (発注済み)');
    expect((output.editableColumns as string[]).some((line) => line.startsWith('- id '))).toBe(false);
  });

  it('set_view は /ai の答えの形で見え方を変え、変えた後の件数を返す(JSON の文字でもよい)', async () => {
    const { call, grid } = setup();
    const output = await call(
      'inventory_set_view',
      JSON.stringify({
        mode: 'replace',
        filters: [
          { column: 'warehouse', op: 'in', value: null, values: ['東京'], to: null },
          { column: 'stock', op: '<=', value: '10', values: null, to: null },
          { column: 'nope', op: 'contains', value: 'x', values: null, to: null },
        ],
        sort: [{ column: 'stock', direction: 'desc' }],
        search: null,
        hide: [],
        show: [],
      }),
    );
    expect(output.ok).toBe(true);
    expect(output.changed).toBe(true);
    expect(output.rowCounts).toEqual({ shown: 2, total: 4 });
    expect((output.dropped as string[]).join()).toContain('nope');
    expect(grid.current!.getState().sort).toEqual([{ columnKey: 'stock', direction: 'desc' }]);
    // 読めない答えは失敗(表は変えない)。
    const bad = await call('inventory_set_view', { error: 'x' });
    expect(bad.ok).toBe(false);
    expect(grid.current!.getRowCounts().shown).toBe(2);
  });

  it('go_to_row は行のキーか位置でその行のセルを選ぶ(数のキーを文字で書いても、無い行は失敗)', async () => {
    const { call, grid } = setup();
    const byKey = await call('inventory_go_to_row', { rowKey: 'P-003', index: null, column: 'stock' });
    expect(byKey).toMatchObject({ ok: true, rowKey: 'P-003', column: 'stock', index: 2 });
    expect(grid.current!.getActiveCell()).toEqual({ row: 2, col: grid.current!.getColIndex('stock') });
    const byIndex = await call('inventory_go_to_row', { rowKey: null, index: 3, column: null });
    expect(byIndex).toMatchObject({ ok: true, rowKey: 'P-004', column: 'stock' });
    expect((await call('inventory_go_to_row', { rowKey: 'P-999', index: null, column: null })).ok).toBe(false);
    expect((await call('inventory_go_to_row', { rowKey: null, index: 10, column: null })).ok).toBe(false);
    expect((await call('inventory_go_to_row', { rowKey: 'P-001', index: null, column: 'cost2' })).ok).toBe(false);
  });

  it('read_rows は今の並びの行を文字で読み(上限つき)、見せない列は出さない', async () => {
    const { call } = setup({ readRows: { maxRows: 2 }, columnHints: { cost: false } });
    await call('inventory_set_view', {
      mode: 'replace',
      filters: [],
      sort: [{ column: 'stock', direction: 'asc' }],
      search: null,
      hide: [],
      show: [],
    });
    const output = await call('inventory_read_rows', { start: 1, count: 10, columns: null });
    expect(output).toMatchObject({
      ok: true,
      start: 1,
      columns: ['id', 'name', 'warehouse', 'stock', 'status'],
      rows: [
        { key: 'P-003', cells: ['P-003', '付箋', '東京', '5', '通常'] },
        { key: 'P-002', cells: ['P-002', 'ノート', '大阪', '8', '通常'] },
      ],
      more: true,
    });
    const picked = await call('inventory_read_rows', { start: 0, count: 1, columns: ['name'] });
    expect(picked).toMatchObject({ columns: ['name'], rows: [{ key: 'P-004', cells: ['チェア'] }] });
    expect((await call('inventory_read_rows', { start: 0, count: 1, columns: ['cost'] })).ok).toBe(false);
  });

  it('read_selection は選んだセルを読み、多すぎる分は truncated', async () => {
    const { call, grid } = setup({ readSelection: { maxCells: 4 } });
    expect(await call('inventory_read_selection')).toMatchObject({ ok: true, selection: null, rows: [] });
    act(() => {
      grid.current!.selectRange({ start: { row: 0, col: 1 }, end: { row: 2, col: 3 } });
    });
    const output = await call('inventory_read_selection');
    expect(output).toMatchObject({
      ok: true,
      selection: { rows: 3, firstRowKey: 'P-001', lastRowKey: 'P-003', columns: ['name', 'warehouse', 'stock'] },
      columns: ['name', 'warehouse', 'stock'],
      rows: [{ key: 'P-001', cells: ['ボールペン', '東京', '240'] }],
      truncated: true,
    });
  });

  it('set_cells は貼り付けと同じ規則で書き、書かなかったセルは理由つき、元に戻す 1 回で戻る', async () => {
    const onToolCall = vi.fn();
    const { call, grid } = setup({ editCells: true, onToolCall, columnHints: { cost: false } });
    const output = await call('inventory_set_cells', {
      edits: [
        { rowKey: 'P-002', column: 'status', value: '発注済み' },
        { rowKey: 'P-003', column: 'stock', value: '12' },
        { rowKey: 'P-001', column: 'id', value: 'X' },
        { rowKey: 'P-004', column: 'status', value: 'lost' },
        { rowKey: 'P-004', column: 'stock', value: -1 },
        { rowKey: 'P-004', column: 'cost', value: 1 },
        { rowKey: 'P-404', column: 'name', value: 'x' },
      ],
    });
    expect(output.ok).toBe(true);
    expect(output.written).toBe(2);
    expect((output.skipped as { rowKey: unknown; column: string; reason: string }[]).map((skip) => `${String(skip.rowKey)}.${skip.column}:${skip.reason}`)).toEqual([
      'P-004.cost:noColumn',
      'P-404.name:notShown',
      'P-001.id:readOnly',
      'P-004.status:notOption',
      'P-004.stock:invalid',
    ]);
    expect(currentRows.map((row) => [row.status, row.stock])).toEqual([
      ['ok', 240],
      ['ordered', 8],
      ['ok', 12],
      ['ok', 0],
    ]);
    expect(onToolCall).toHaveBeenCalledWith(expect.objectContaining({ name: 'inventory_set_cells', output }));
    act(() => {
      grid.current!.undo();
    });
    expect(currentRows).toEqual(initialRows);
    // 上限を超える数は書かない。
    const many = await call('inventory_set_cells', {
      edits: Array.from({ length: 501 }, () => ({ rowKey: 'P-001', column: 'name', value: 'x' })),
    });
    expect(many.ok).toBe(false);
  });

  it('confirm が false なら書かず、summary は書くセルの数と列', async () => {
    const confirm = vi.fn(() => false);
    const { call } = setup({ editCells: true, confirm });
    const output = await call('inventory_set_cells', {
      edits: [
        { rowKey: 'P-001', column: 'status', value: 'ordered' },
        { rowKey: 'P-002', column: 'status', value: 'ordered' },
        { rowKey: 'P-002', column: 'stock', value: 3 },
      ],
    });
    expect(output.ok).toBe(false);
    expect(confirm).toHaveBeenCalledWith(
      expect.objectContaining({ tool: 'inventory_set_cells', summary: '3 セルを書き換えます(「状態」「在庫数」)' }),
    );
    expect(currentRows).toEqual(initialRows);
  });

  it('無い道具・グリッドが無いとき・壊れた入力は { ok: false }(throw しない)', async () => {
    const empty = createGridAgentTools<Row>({ grid: () => null, columns, editCells: true });
    expect(await empty.execute('grid_get_view', {})).toEqual({ ok: false, error: 'The table is not on the page now.' });
    expect((await empty.execute('grid_nope', {})).ok).toBe(false);
    const { call } = setup({ editCells: true });
    expect((await call('inventory_set_cells', '{broken')).ok).toBe(false);
    expect((await call('inventory_go_to_row', [])).ok).toBe(false);
  });
});

describe('useGridAgentTools', () => {
  type HookProps = { gridColumns: GridColumn<Row>[]; confirmAnswer: boolean; name?: string };
  const seen: GridAgentTools[] = [];
  const confirmCalls: boolean[] = [];

  function HookHarness({ gridColumns, confirmAnswer, name = 'inventory' }: HookProps) {
    const gridRef = useRef<SpreadsheetGridHandle<Row>>(null);
    const [rows, setRows] = useState(initialRows);
    // その場で書いたオブジェクトと関数(描画のたびに新しい)を渡す。
    const agent = useGridAgentTools({
      grid: gridRef,
      columns: gridColumns,
      name,
      columnHints: { stock: '個' },
      readRows: { maxRows: 2 },
      editCells: true,
      confirm: () => {
        confirmCalls.push(confirmAnswer);
        return confirmAnswer;
      },
    });
    useEffect(() => {
      seen.push(agent);
    });
    useEffect(() => {
      currentRows = rows;
    }, [rows]);
    return <SpreadsheetGrid ref={gridRef} columns={gridColumns} rows={rows} onRowsChange={setRows} rowKeyGetter={(row) => row.id} />;
  }

  it('描画し直しても同じ道具を返し(その場で書いたオプションは中身で比べる)、列定義と名前が変わると作り直す', async () => {
    seen.length = 0;
    confirmCalls.length = 0;
    const { rerender } = render(<HookHarness gridColumns={columns} confirmAnswer />);
    rerender(<HookHarness gridColumns={columns} confirmAnswer={false} />);
    expect(seen.length).toBe(2);
    expect(seen[1]).toBe(seen[0]);
    expect(seen[0]?.definitions.map((tool) => tool.name)).toEqual([
      'inventory_get_view',
      'inventory_set_view',
      'inventory_go_to_row',
      'inventory_read_rows',
      'inventory_set_cells',
    ]);
    // 上限は 2 行(readRows: { maxRows: 2 })
    let read: GridAgentToolOutput | undefined;
    await act(async () => {
      read = await seen[1]?.execute('inventory_read_rows', { start: 0, count: 10, columns: null });
    });
    expect(read).toMatchObject({ ok: true, more: true });
    expect((read as unknown as { rows: unknown[] }).rows).toHaveLength(2);
    // confirm は実行した時点の最新(false)を使う
    let written: GridAgentToolOutput | undefined;
    await act(async () => {
      written = await seen[1]?.execute('inventory_set_cells', { edits: [{ rowKey: 'P-002', column: 'stock', value: 3 }] });
    });
    expect(written?.ok).toBe(false);
    expect(confirmCalls).toEqual([false]);
    expect(currentRows).toEqual(initialRows);
    rerender(<HookHarness gridColumns={columns.slice(0, 5)} confirmAnswer />);
    expect(seen.at(-1)).not.toBe(seen[0]);
    rerender(<HookHarness gridColumns={columns.slice(0, 5)} confirmAnswer name="stock" />);
    expect(seen.at(-1)?.definitions[0]?.name).toBe('stock_get_view');
    await act(async () => {
      written = await seen.at(-1)?.execute('stock_set_cells', { edits: [{ rowKey: 'P-002', column: 'stock', value: 3 }] });
    });
    expect(written).toMatchObject({ ok: true, written: 1 });
    expect(currentRows[1]?.stock).toBe(3);
  });
});