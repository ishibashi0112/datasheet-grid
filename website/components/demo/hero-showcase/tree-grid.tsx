'use client';

// トップページの「ツリー」のタブ: 親子のある作業の表(2 段目まで開く。親の行に工数の合計)。
import { useState } from 'react';
import { SpreadsheetGrid, numberFormatter, type GridColumn } from '@ishibashi0112/spreadsheet-grid';
import { buildTasks, OWNERS, TASK_STATUSES, type Task } from './data';
import { gridLocaleText, HERO_GRID_HEIGHT, type HeroGridProps } from './shared';
import { tr, trKeys, trOptions } from '@/lib/demo-text';
import { pick, type Lang } from '@/lib/i18n';

const taskColumns = (lang: Lang): GridColumn<Task>[] => [
  { key: 'name', title: tr(lang, '作業'), width: 280, flex: 1, minWidth: 260 },
  { key: 'owner', title: tr(lang, '担当'), width: 104, editor: { type: 'select', options: trOptions(lang, OWNERS), search: true } },
  {
    key: 'status',
    title: tr(lang, '状態'),
    width: pick(lang, 110, 136),
    editor: { type: 'select', options: trOptions(lang, TASK_STATUSES) },
    conditionalFormat: { chips: trKeys(lang, { 完了: 'good', 進行中: 'info', 未着手: 'neutral', 遅れ: { tone: 'critical', icon: true } } as const) },
  },
  {
    key: 'progress',
    title: tr(lang, '進み具合'),
    width: 130,
    align: 'right',
    editor: { type: 'number', min: 0, max: 100, integer: true },
    valueFormatter: ({ value }) => (typeof value === 'number' ? `${Math.round(value)}%` : ''),
    conditionalFormat: { dataBar: { min: 0, max: 100 } },
  },
  { key: 'hours', title: tr(lang, '工数(時間)'), width: 110, align: 'right', aggFunc: 'sum', editor: { type: 'number', min: 0 }, valueFormatter: numberFormatter() },
  { key: 'due', title: tr(lang, '期限'), width: 120, editor: { type: 'date', picker: 'calendar' } },
];

export function TreeGrid({ lang }: HeroGridProps) {
  const [rows, setRows] = useState(() => buildTasks(lang));
  const [columns] = useState(() => taskColumns(lang));
  return (
    <SpreadsheetGrid
      rows={rows}
      onRowsChange={setRows}
      columns={columns}
      rowKeyGetter={(row) => row.id}
      height={HERO_GRID_HEIGHT}
      theme="class"
      treeData={{ getParentKey: (row) => row.parentId, column: 'name', defaultOpenDepth: 2 }}
      find
      trackChanges
      localeText={gridLocaleText(lang)}
    />
  );
}