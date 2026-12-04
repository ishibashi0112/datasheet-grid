'use client';

// トップページの「ツリー」のタブ: 親子のある作業の表(2 段目まで開く。親の行に工数の合計)。
import { useState } from 'react';
import { SpreadsheetGrid, numberFormatter, type GridColumn } from '@ishibashi0112/spreadsheet-grid';
import { OWNERS, TASKS, TASK_STATUSES, type Task } from './data';
import { HERO_GRID_HEIGHT, options } from './shared';

const taskColumns: GridColumn<Task>[] = [
  { key: 'name', title: '作業', width: 280, flex: 1, minWidth: 260 },
  { key: 'owner', title: '担当', width: 90, editor: { type: 'select', options: options(OWNERS), search: true } },
  {
    key: 'status',
    title: '状態',
    width: 110,
    editor: { type: 'select', options: options(TASK_STATUSES) },
    conditionalFormat: { chips: { 完了: 'good', 進行中: 'info', 未着手: 'neutral', 遅れ: { tone: 'critical', icon: true } } },
  },
  {
    key: 'progress',
    title: '進み具合',
    width: 130,
    align: 'right',
    editor: { type: 'number', min: 0, max: 100, integer: true },
    valueFormatter: ({ value }) => (typeof value === 'number' ? `${Math.round(value)}%` : ''),
    conditionalFormat: { dataBar: { min: 0, max: 100 } },
  },
  { key: 'hours', title: '工数(時間)', width: 110, align: 'right', aggFunc: 'sum', editor: { type: 'number', min: 0 }, valueFormatter: numberFormatter() },
  { key: 'due', title: '期限', width: 120, editor: { type: 'date', picker: 'calendar' } },
];

export function TreeGrid() {
  const [rows, setRows] = useState(TASKS);
  return (
    <SpreadsheetGrid
      rows={rows}
      onRowsChange={setRows}
      columns={taskColumns}
      rowKeyGetter={(row) => row.id}
      height={HERO_GRID_HEIGHT}
      theme="class"
      treeData={{ getParentKey: (row) => row.parentId, column: 'name', defaultOpenDepth: 2 }}
      find
      trackChanges
    />
  );
}