'use client';

import { useEffect, useState } from 'react';
import { createSpreadsheetGrid, standardFeatures, columnGroupsFeature, columnReorderFeature } from '@ishibashi0112/spreadsheet-grid/lite';
import type { Employee } from '@/lib/types';
import { employeeColumns } from '../columns';

const Grid = createSpreadsheetGrid({ features: { ...standardFeatures, columnGroups: columnGroupsFeature, columnReorder: columnReorderFeature } });

let renders = 0;

// columnGroups を JSX の中にそのまま書く(描くたびに新しい配列)
export function InlineGrid() {
  const [rows, setRows] = useState<Employee[]>([]);
  const [columns, setColumns] = useState(employeeColumns);
  const [count, setCount] = useState(0);
  renders++;
  useEffect(() => {
    fetch('/api/employees?delay=0').then((r) => r.json()).then((d) => setRows(d.rows));
  }, []);
  useEffect(() => {
    (window as unknown as { __renders: () => number }).__renders = () => renders;
  });
  return (
    <div className="h-[600px]">
      <button data-testid="bump" onClick={() => setCount((c) => c + 1)}>bump {count}</button>
      <Grid
        rows={rows}
        onRowsChange={setRows}
        columns={columns}
        onColumnsChange={setColumns}
        rowKeyGetter={(r) => r.id}
        height="100%"
        onColumnGroupOpenChange={() => setCount((c) => c + 1)}
        columnGroups={[
          { key: 'basic', title: '基本情報', children: ['name', 'department', 'position'] },
          { key: 'contact', title: `連絡先 ${count}`, collapsible: { keep: ['email'] }, renderHeader: (ctx) => <b data-open={String(ctx.open)}>{ctx.group.title}</b>, children: ['email', 'extension'] },
          {
            key: 'attendance',
            title: '勤怠',
            children: [
              { key: 'attCur', title: '今月', collapsible: true, children: ['curWorkDays', 'curOvertime', 'curPaidLeave'] },
              { key: 'attPrev', title: '先月', collapsible: true, children: ['prevWorkDays', 'prevOvertime', 'prevPaidLeave'] },
            ],
          },
        ]}
      />
    </div>
  );
}
