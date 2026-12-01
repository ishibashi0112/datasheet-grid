'use client';

import { useEffect, useMemo, useRef, useState, type ComponentType, type RefObject } from 'react';
import { useRouter } from 'next/navigation';
import type { SpreadsheetGridHandle, SpreadsheetGridProps } from '@ishibashi0112/spreadsheet-grid/lite';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';
import type { DepartmentOption, Employee } from '@/lib/types';
import { apiSettings, buildColumns } from './columns';

type GridComponent = ComponentType<SpreadsheetGridProps<Employee> & { ref?: RefObject<SpreadsheetGridHandle<Employee> | null> }>;

export function EmployeeScreen({
  Grid,
  initialRows,
  departments,
}: {
  Grid: GridComponent;
  initialRows: Employee[];
  departments: DepartmentOption[];
}) {
  const [rows, setRows] = useState(initialRows);
  const [fail, setFail] = useState(false);
  const [slow, setSlow] = useState(false);
  const [changes, setChanges] = useState(0);
  const gridRef = useRef<SpreadsheetGridHandle<Employee>>(null);
  // 部署はサーバーから届くので、列定義は props から作る
  const columns = useMemo(() => buildColumns(departments), [departments]);
  const router = useRouter();
  // ?autorefresh=1 のとき 2 秒ごとにサーバーのデータを取り直す(ダッシュボードによくある形)
  useEffect(() => {
    if (!window.location.search.includes('autorefresh=1')) return;
    const id = window.setInterval(() => router.refresh(), 2000);
    return () => window.clearInterval(id);
  }, [router]);
  useEffect(() => {
    (window as unknown as { __s3colsVersion?: number }).__s3colsVersion = ((window as unknown as { __s3colsVersion?: number }).__s3colsVersion ?? 0) + 1;
  }, [columns]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="text-xl font-semibold">Employees</h1>
        <span className="text-sm text-muted-foreground" data-testid="change-count">
          {changes} change(s)
        </span>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            data-testid="fail-toggle"
            checked={fail}
            onChange={(e) => {
              apiSettings.fail = e.target.checked;
              setFail(e.target.checked);
            }}
          />
          Simulate API failure
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            data-testid="slow-toggle"
            checked={slow}
            onChange={(e) => {
              apiSettings.delay = e.target.checked ? 2000 : 350;
              setSlow(e.target.checked);
            }}
          />
          Slow API (2s)
        </label>
        <button
          type="button"
          className="rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground"
          data-testid="save"
          onClick={() => alert(`Saved ${changes} change(s)`)}
        >
          Save
        </button>
        <input className="rounded-md border px-2 py-1 text-sm" placeholder="Notes" data-testid="outside-input" />
      </div>
      <Grid
        ref={gridRef}
        rows={rows}
        onRowsChange={(next) => {
          setRows(next);
          setChanges((c) => c + 1);
          const w = window as unknown as { __s3rowsChanges?: Employee[][] };
          (w.__s3rowsChanges ??= []).push(next);
        }}
        columns={columns}
        rowKeyGetter={(row) => row.id}
        localeText={localeTextEn}
        theme="class"
        height="calc(100vh - 150px)"
      />
    </div>
  );
}
