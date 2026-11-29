'use client';

import { useEffect, useRef, useState } from 'react';
import {
  createSpreadsheetGrid,
  standardFeatures,
  columnGroupsFeature,
  columnReorderFeature,
  type GridColumnGroup,
  type GridState,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid/lite';
import type { Employee } from '@/lib/types';
import { employeeColumnGroups, employeeColumns } from './columns';

// モジュールの先頭で 1 回だけ作る
const Grid = createSpreadsheetGrid({
  features: { ...standardFeatures, columnGroups: columnGroupsFeature, columnReorder: columnReorderFeature },
});

type Props = {
  initialRows?: Employee[];
  columnGroups?: GridColumnGroup[];
  closedColumnGroups?: string[];
  pinLeft?: string[];
};

export function EmployeesGrid({ initialRows, columnGroups = employeeColumnGroups, closedColumnGroups, pinLeft, noGroups, compact }: Props & { noGroups?: boolean; compact?: boolean }) {
  const gridRef = useRef<SpreadsheetGridHandle<Employee>>(null);
  const [rows, setRows] = useState<Employee[]>(initialRows ?? []);
  const [columns, setColumns] = useState(() =>
    pinLeft ? employeeColumns.map((c) => (pinLeft.includes(c.key) ? { ...c, pinned: 'left' as const } : c)) : employeeColumns,
  );
  const [loading, setLoading] = useState(!initialRows);
  const [lastEvent, setLastEvent] = useState('');

  useEffect(() => {
    if (initialRows) return;
    let cancelled = false;
    fetch('/api/employees')
      .then((res) => res.json() as Promise<{ rows: Employee[] }>)
      .then((data) => {
        if (cancelled) return;
        setRows(data.rows);
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [initialRows]);

  useEffect(() => {
    // e2e から触るための口
    const w = window as unknown as Record<string, unknown>;
    w.__grid = gridRef.current;
    w.__events = (w.__events as unknown[]) ?? [];
    return () => {
      w.__grid = undefined;
    };
  });

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-lg font-semibold">社員一覧</h1>
        <span className="text-xs text-muted-foreground" data-testid="last-event">
          {lastEvent}
        </span>
        <button
          type="button"
          data-testid="export-csv"
          className="rounded-md border px-3 py-1.5 text-sm hover:bg-accent"
          onClick={() => {
            const csv = gridRef.current?.exportCsv({ includeColumnGroups: true });
            (window as unknown as { __lastCsv?: string }).__lastCsv = csv;
          }}
        >
          CSV
        </button>
      </div>
      <div className="h-[calc(100vh-9rem)] min-h-[320px] rounded-lg border">
        <Grid
          ref={gridRef}
          rows={rows}
          onRowsChange={setRows}
          columns={columns}
          onColumnsChange={setColumns}
          columnGroups={noGroups ? undefined : columnGroups}
          initialState={closedColumnGroups ? { closedColumnGroups } : undefined}
          onColumnGroupOpenChange={(p) => {
            setLastEvent(`${p.groupKey}: ${p.open ? '開' : '閉'} [${p.closedGroups.join(',')}]`);
            ((window as unknown as { __events: unknown[] }).__events ??= []).push({ type: 'groupOpen', ...p });
          }}
          onStateChange={(s: GridState) => {
            ((window as unknown as { __events: unknown[] }).__events ??= []).push({ type: 'state', closed: s.closedColumnGroups });
          }}
          rowKeyGetter={(row) => row.id}
          theme="class"
          density={compact ? 'compact' : undefined}
          columnGroupHeaderHeight={compact ? 24 : undefined}
          height="100%"
          ariaLabel="社員一覧"
          noRowsText={loading ? '読み込み中…' : undefined}
        />
      </div>
    </div>
  );
}
