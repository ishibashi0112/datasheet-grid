'use client';

// 追加(1.14.0): AI エージェントの道具(/ai の useGridAgentTools)のデモ。在庫表の下に操作盤(agent-tools-console)を置き、
//   例の頼みごとに決めておいた手順(台本)で道具を呼ぶ。AI は呼ばないが、道具の実行・表への反映・結果は本物
//   (台本は前の道具の結果を読んで次の入力を決める = AI が道具の結果を読んで次を決めるのと同じ流れ)。
import { useMemo, useRef, useState } from 'react';
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';
import '@ishibashi0112/spreadsheet-grid/style.css';
import { pick, type Lang } from '@/lib/i18n';
import { useLang } from '@/lib/use-lang';
import { AgentToolsConsole, type AgentScript } from './agent-tools-console';
import { columnHintsFor, columnsFor, createRows, type Item } from './ai-filter-demo-data';

type Row = Item & { status: string };

// 状態の候補の名前(英語版 2026-12-05。言語ごと)。
const STATUS_LABELS: Record<Lang, { normal: string; ordered: string; stopped: string }> = {
  ja: { normal: '通常', ordered: '発注済み', stopped: '取扱停止' },
  en: { normal: 'Normal', ordered: 'Ordered', stopped: 'Discontinued' },
};

const makeColumns = (lang: Lang): GridColumn<Row>[] => [
  ...(columnsFor(lang) as unknown as GridColumn<Row>[]).map((column): GridColumn<Row> => {
    if (column.key === 'code') return { ...column, readOnly: true };
    if (column.key === 'stock') return { ...column, editor: { type: 'number', min: 0, integer: true }, validationMode: 'reject' };
    if (column.key === 'price') return { ...column, editor: { type: 'number', min: 0 } };
    return column;
  }),
  {
    key: 'status',
    title: pick(lang, '状態', 'Status'),
    width: 100,
    filterType: 'set',
    editor: { type: 'select', options: Object.entries(STATUS_LABELS[lang]).map(([value, label]) => ({ value, label })) },
  },
];

// read_rows / read_selection の結果は columns(列キーの並び)と rows[].cells(その並びの文字)。列キーで引ける形にする。
type RowsOutput = { columns: string[]; rows: { key: string | number | null; cells: unknown[] }[]; truncated?: boolean };
const rowsOf = (output: unknown) => {
  const { columns: keys, rows } = output as RowsOutput;
  return rows.map((row) => ({
    key: row.key,
    cells: Object.fromEntries(keys.map((key, index) => [key, row.cells[index]])) as Record<string, unknown>,
  }));
};

// 例の頼み。AI ならこう道具を呼ぶ、という手順(台本)。英語のページは英語の頼みと返事(道具の入力の値も英語の表の値)。
const makeScripts = (lang: Lang): AgentScript[] => {
  const t = (ja: string, en: string) => pick(lang, ja, en);
  const ordered = STATUS_LABELS[lang].ordered;
  const locale = lang === 'en' ? 'en-US' : 'ja-JP';
  return [
  {
    text: t('在庫が 10 個以下の家電を、少ない順に見せて', 'Show electronics with 10 or fewer in stock, fewest first'),
    run: async (call) => {
      await call('get_view', {});
      const output = await call('set_view', {
        mode: 'replace',
        filters: [
          { column: 'category', op: 'in', value: null, values: [t('家電', 'Electronics')], to: null },
          { column: 'stock', op: '<=', value: '10', values: null, to: null },
        ],
        sort: [{ column: 'stock', direction: 'asc' }],
        search: null,
        hide: [],
        show: [],
      });
      const counts = output?.ok ? (output.rowCounts as { shown: number }) : null;
      if (!counts) return t('絞り込めませんでした。', 'Could not filter.');
      return lang === 'en'
        ? `Showing ${counts.shown} electronics items with 10 or fewer in stock, fewest first.`
        : `在庫が 10 個以下の家電 ${counts.shown} 件を、在庫の少ない順に並べました。`;
    },
  },
  {
    text: t('C-3003 の在庫数のセルへ移って', 'Go to the stock cell of C-3003'),
    run: async (call) => {
      const output = await call('go_to_row', { rowKey: 'C-3003', index: null, column: 'stock' });
      return output?.ok
        ? t(
            'C-3003 の在庫数のセルを選びました(絞り込みで隠れていたら、条件を外してからもう一度頼んでください)。',
            'Selected the stock cell of C-3003 (if a filter hides it, clear the filter and ask again).',
          )
        : `${t('移れませんでした', 'Could not move')}: ${output && !output.ok ? output.error : ''}`;
    },
  },
  {
    text: t('単価がいちばん高い品は?', 'Which item has the highest unit price?'),
    needs: ['read_rows'],
    run: async (call) => {
      const output = await call('read_rows', { start: 0, count: 50, columns: ['code', 'name', 'price'] });
      if (!output?.ok) return t('行を読めませんでした。', 'Could not read the rows.');
      const rows = rowsOf(output);
      let best: { name: string; price: number } | null = null;
      for (const row of rows) {
        const price = Number(row.cells.price);
        if (Number.isFinite(price) && (best === null || price > best.price)) best = { name: String(row.cells.name), price };
      }
      if (!best) return t('単価の入った行がありません。', 'No row has a unit price.');
      return lang === 'en'
        ? `Of the ${rows.length} rows shown, "${best.name}" at ¥${best.price.toLocaleString(locale)} is the highest.`
        : `今見えている ${rows.length} 行では「${best.name}」の ${best.price.toLocaleString(locale)} 円がいちばん高いです。`;
    },
  },
  {
    text: t('在庫が 5 個以下の品を「発注済み」にして', 'Mark items with 5 or fewer in stock as "Ordered"'),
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
      if (!read?.ok) return t('行を読めませんでした。', 'Could not read the rows.');
      const targets = rowsOf(read).filter((row) => row.cells.status !== ordered);
      if (targets.length === 0) return t('在庫が 5 個以下の品は、もうすべて「発注済み」です。', 'Every item with 5 or fewer in stock is already "Ordered".');
      const written = await call('set_cells', {
        edits: targets.map((row) => ({ rowKey: row.key, column: 'status', value: ordered })),
      });
      if (!written?.ok) return `${t('書けませんでした', 'Could not write')}: ${written && !written.ok ? written.error : ''}`;
      return lang === 'en'
        ? `Marked ${String(written.written)} items as "Ordered". The edited cells get the unsaved mark, and one Ctrl+Z undoes it.`
        : `${String(written.written)} 件を「発注済み」にしました。直したセルには未保存の印が付き、Ctrl+Z 1 回で戻せます。`;
    },
  },
  {
    text: t('選んだセルの合計は?', 'What is the sum of the selected cells?'),
    needs: ['read_selection'],
    run: async (call) => {
      const output = await call('read_selection', {});
      if (!output?.ok) return t('選んだセルを読めませんでした。', 'Could not read the selected cells.');
      const rows = rowsOf(output);
      const truncated = output.truncated === true;
      if (rows.length === 0) {
        return t(
          '表のセルを選んでから、もう一度頼んでください(在庫数や単価の列をドラッグで選ぶなど)。',
          'Select some cells in the table and ask again (for example, drag over the Stock or Unit price column).',
        );
      }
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
      if (count === 0) return t('選んだセルに数がありません。', 'The selected cells have no numbers.');
      return lang === 'en'
        ? `The sum of the ${count} selected numbers is ${sum.toLocaleString(locale)}${truncated ? ' (only part of them, there are many)' : ''}.`
        : `選んだ数 ${count} 個の合計は ${sum.toLocaleString(locale)} です${truncated ? '(多いので途中まで)' : ''}。`;
    },
  },
  ];
};
const DATA = {
  ja: { columns: makeColumns('ja'), scripts: makeScripts('ja') },
  en: { columns: makeColumns('en'), scripts: makeScripts('en') },
};

export function AiAgentDemo() {
  const lang = useLang();
  const gridRef = useRef<SpreadsheetGridHandle<Row>>(null);
  const initialRows = useMemo(
    () => createRows(lang).map((row): Row => ({ ...row, status: row.stock === 0 ? 'ordered' : 'normal' })),
    [lang],
  );
  const [rows, setRows] = useState(initialRows);
  const [gridColumns, setGridColumns] = useState(() => DATA[lang].columns);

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
        localeText={lang === 'en' ? localeTextEn : undefined}
        height={330}
        theme="class"
      />
      <AgentToolsConsole
        grid={gridRef}
        columns={gridColumns}
        name="inventory"
        description={pick(lang, '商品の在庫の表', 'Product stock table')}
        columnHints={columnHintsFor(lang)}
        scripts={DATA[lang].scripts}
      />
    </div>
  );
}