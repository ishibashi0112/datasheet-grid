'use client';

// 追加(1.14.0): AI エージェントの道具(/ai の useGridAgentTools)のデモ。在庫表の下に操作盤(agent-tools-console)を置き、
//   例の頼みごとに決めておいた手順(台本)で道具を呼ぶ。AI は呼ばないが、道具の実行・表への反映・結果は本物
//   (台本は前の道具の結果を読んで次の入力を決める = AI が道具の結果を読んで次を決めるのと同じ流れ)。
import { useMemo, useRef, useState } from 'react';
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid';
import '@ishibashi0112/spreadsheet-grid/style.css';
import { AgentToolsConsole, type AgentScript } from './agent-tools-console';
import { createRows, initialColumns, type Item } from './ai-filter-demo-data';

type Row = Item & { status: string };

const STATUS_OPTIONS = [
  { value: 'normal', label: '通常' },
  { value: 'ordered', label: '発注済み' },
  { value: 'stopped', label: '取扱停止' },
];

const columns: GridColumn<Row>[] = [
  ...(initialColumns as unknown as GridColumn<Row>[]).map((column): GridColumn<Row> => {
    if (column.key === 'code') return { ...column, readOnly: true };
    if (column.key === 'stock') return { ...column, editor: { type: 'number', min: 0, integer: true }, validationMode: 'reject' };
    if (column.key === 'price') return { ...column, editor: { type: 'number', min: 0 } };
    return column;
  }),
  { key: 'status', title: '状態', width: 100, filterType: 'set', editor: { type: 'select', options: STATUS_OPTIONS } },
];

const columnHints = { stock: '個', price: '円・税抜' };

// read_rows / read_selection の結果は columns(列キーの並び)と rows[].cells(その並びの文字)。列キーで引ける形にする。
type RowsOutput = { columns: string[]; rows: { key: string | number | null; cells: unknown[] }[]; truncated?: boolean };
const rowsOf = (output: unknown) => {
  const { columns: keys, rows } = output as RowsOutput;
  return rows.map((row) => ({
    key: row.key,
    cells: Object.fromEntries(keys.map((key, index) => [key, row.cells[index]])) as Record<string, unknown>,
  }));
};

// 例の頼み。AI ならこう道具を呼ぶ、という手順(台本)。
const SCRIPTS: AgentScript[] = [
  {
    text: '在庫が 10 個以下の家電を、少ない順に見せて',
    run: async (call) => {
      await call('get_view', {});
      const output = await call('set_view', {
        mode: 'replace',
        filters: [
          { column: 'category', op: 'in', value: null, values: ['家電'], to: null },
          { column: 'stock', op: '<=', value: '10', values: null, to: null },
        ],
        sort: [{ column: 'stock', direction: 'asc' }],
        search: null,
        hide: [],
        show: [],
      });
      const counts = output?.ok ? (output.rowCounts as { shown: number }) : null;
      return counts ? `在庫が 10 個以下の家電 ${counts.shown} 件を、在庫の少ない順に並べました。` : '絞り込めませんでした。';
    },
  },
  {
    text: 'C-3003 の在庫数のセルへ移って',
    run: async (call) => {
      const output = await call('go_to_row', { rowKey: 'C-3003', index: null, column: 'stock' });
      return output?.ok
        ? 'C-3003 の在庫数のセルを選びました(絞り込みで隠れていたら、条件を外してからもう一度頼んでください)。'
        : `移れませんでした: ${output && !output.ok ? output.error : ''}`;
    },
  },
  {
    text: '単価がいちばん高い品は?',
    needs: ['read_rows'],
    run: async (call) => {
      const output = await call('read_rows', { start: 0, count: 50, columns: ['code', 'name', 'price'] });
      if (!output?.ok) return '行を読めませんでした。';
      const rows = rowsOf(output);
      let best: { name: string; price: number } | null = null;
      for (const row of rows) {
        const price = Number(row.cells.price);
        if (Number.isFinite(price) && (best === null || price > best.price)) best = { name: String(row.cells.name), price };
      }
      return best
        ? `今見えている ${rows.length} 行では「${best.name}」の ${best.price.toLocaleString('ja-JP')} 円がいちばん高いです。`
        : '単価の入った行がありません。';
    },
  },
  {
    text: '在庫が 5 個以下の品を「発注済み」にして',
    needs: ['read_rows', 'set_cells'],
    run: async (call) => {
      await call('set_view', {
        mode: 'replace',
        filters: [{ column: 'stock', op: '<=', value: '5', values: null, to: null }],
        sort: [{ column: 'stock', direction: 'asc' }],
        search: null,
        hide: [],
        show: [],
      });
      const read = await call('read_rows', { start: 0, count: 50, columns: ['code', 'stock', 'status'] });
      if (!read?.ok) return '行を読めませんでした。';
      const targets = rowsOf(read).filter((row) => row.cells.status !== '発注済み');
      if (targets.length === 0) return '在庫が 5 個以下の品は、もうすべて「発注済み」です。';
      const written = await call('set_cells', {
        edits: targets.map((row) => ({ rowKey: row.key, column: 'status', value: '発注済み' })),
      });
      if (!written?.ok) return `書けませんでした: ${written && !written.ok ? written.error : ''}`;
      return `${String(written.written)} 件を「発注済み」にしました。直したセルには未保存の印が付き、Ctrl+Z 1 回で戻せます。`;
    },
  },
  {
    text: '選んだセルの合計は?',
    needs: ['read_selection'],
    run: async (call) => {
      const output = await call('read_selection', {});
      if (!output?.ok) return '選んだセルを読めませんでした。';
      const rows = rowsOf(output);
      const truncated = output.truncated === true;
      if (rows.length === 0) return '表のセルを選んでから、もう一度頼んでください(在庫数や単価の列をドラッグで選ぶなど)。';
      let sum = 0;
      let count = 0;
      for (const row of rows) {
        for (const value of Object.values(row.cells)) {
          const number = typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN;
          if (Number.isFinite(number)) {
            sum += number;
            count += 1;
          }
        }
      }
      return count === 0
        ? '選んだセルに数がありません。'
        : `選んだ数 ${count} 個の合計は ${sum.toLocaleString('ja-JP')} です${truncated ? '(多いので途中まで)' : ''}。`;
    },
  },
];

export function AiAgentDemo() {
  const gridRef = useRef<SpreadsheetGridHandle<Row>>(null);
  const initialRows = useMemo(() => createRows().map((row): Row => ({ ...row, status: row.stock === 0 ? 'ordered' : 'normal' })), []);
  const [rows, setRows] = useState(initialRows);
  const [gridColumns, setGridColumns] = useState(columns);

  return (
    <div className="not-prose flex flex-col gap-3">
      <SpreadsheetGrid
        ref={gridRef}
        rows={rows}
        onRowsChange={setRows}
        columns={gridColumns}
        onColumnsChange={setGridColumns}
        rowKeyGetter={(row) => row.code}
        trackChanges
        height={330}
        theme="class"
      />
      <AgentToolsConsole
        grid={gridRef}
        columns={gridColumns}
        name="inventory"
        description="商品の在庫の表"
        columnHints={columnHints}
        scripts={SCRIPTS}
      />
    </div>
  );
}