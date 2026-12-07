'use client';

import { useCallback, useEffect, useRef, useState, type ComponentType } from 'react';
import { useTheme } from 'next-themes';
import type {
  GridFilterState,
  GridStatePatch,
  SpreadsheetGridHandle,
  SpreadsheetGridProps,
} from '@ishibashi0112/spreadsheet-grid/lite';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';
import { orderColumns } from '@/lib/columns';
import { fetchOrders, saveOrder } from '@/lib/fakeApi';
import type { Order } from '@/lib/orders';

type GridComponent = ComponentType<SpreadsheetGridProps<Order>>;

const VIEW_KEY = 'hf2-orders-view';

declare global {
  interface Window {
    __hf2?: {
      grid: SpreadsheetGridHandle<Order> | null;
      rows: () => Order[];
      filtersLog: GridFilterState[];
      countsAtFiltersChange: { shown: number; total: number }[];
      saves: { orderNo: string; ok: boolean; message?: string }[];
    };
  }
}

export function OrdersView({
  Grid,
  initialRows,
  initialState,
  title,
  pinAmount,
}: {
  pinAmount?: boolean;
  Grid: GridComponent;
  initialRows: Order[];
  initialState?: Omit<GridStatePatch, 'columns'>;
  title: string;
}) {
  const gridRef = useRef<SpreadsheetGridHandle<Order>>(null);
  const [columns, setColumns] = useState(() =>
    pinAmount ? orderColumns.map((c) => (c.key === 'amount' ? { ...c, pinned: 'right' as const } : c)) : orderColumns,
  );
  const [rows, setRows] = useState(initialRows);
  const rowsRef = useRef(rows);
  rowsRef.current = rows;
  const [loading, setLoading] = useState(false);
  const [operators, setOperators] = useState(false);
  const [twoConditions, setTwoConditions] = useState(true);
  const [headerFiltersOn, setHeaderFiltersOn] = useState(true);
  const [lastFilters, setLastFilters] = useState<GridFilterState | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const filtersLog = useRef<GridFilterState[]>([]);
  const countsAtFiltersChange = useRef<{ shown: number; total: number }[]>([]);
  const saves = useRef<{ orderNo: string; ok: boolean; message?: string }[]>([]);
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    window.__hf2 = {
      grid: gridRef.current,
      rows: () => rowsRef.current,
      filtersLog: filtersLog.current,
      countsAtFiltersChange: countsAtFiltersChange.current,
      saves: saves.current,
    };
  });

  const onRowsChange = useCallback((next: Order[]) => {
    const prev = rowsRef.current;
    setRows(next);
    const prevById = new Map(prev.map((r) => [r.id, r]));
    const changed = next.filter((r) => prevById.get(r.id) !== r && prevById.has(r.id));
    for (const row of changed) {
      const before = prevById.get(row.id)!;
      saveOrder(row).then(
        () => {
          saves.current.push({ orderNo: row.orderNo, ok: true });
        },
        (err: Error) => {
          saves.current.push({ orderNo: row.orderNo, ok: false, message: err.message });
          setToast(`Save failed: ${err.message}. Your change was rolled back.`);
          // roll back only this row, keep everything else
          setRows((cur) => cur.map((r) => (r.id === row.id && r === row ? before : r)));
        },
      );
    }
  }, []);

  const reload = async () => {
    setLoading(true);
    try {
      setRows(await fetchOrders());
    } catch (err) {
      setToast(`Could not load orders: ${(err as Error).message}`);
    } finally {
      setLoading(false);
    }
  };

  const saveView = () => {
    const state = gridRef.current?.getState();
    if (!state) return;
    localStorage.setItem(VIEW_KEY, JSON.stringify(state));
    setToast('View saved');
  };
  const loadView = () => {
    const saved = localStorage.getItem(VIEW_KEY);
    if (!saved) {
      setToast('No saved view yet');
      return;
    }
    gridRef.current?.applyState(JSON.parse(saved));
    setToast('View restored');
  };
  const clearFilters = () => gridRef.current?.applyState({ filters: { globalText: '', columnFilters: {} } });

  return (
    <div className="flex h-dvh flex-col gap-2 p-2 sm:p-4">
      <header className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-lg font-semibold">{title}</h1>
        <label className="flex items-center gap-1 text-sm">
          <input type="checkbox" checked={headerFiltersOn} onChange={(e) => setHeaderFiltersOn(e.target.checked)} />
          Filter row
        </label>
        <label className="flex items-center gap-1 text-sm">
          <input type="checkbox" checked={operators} onChange={(e) => setOperators(e.target.checked)} />
          Condition buttons
        </label>
        <label className="flex items-center gap-1 text-sm">
          <input type="checkbox" checked={twoConditions} onChange={(e) => setTwoConditions(e.target.checked)} />
          Two conditions
        </label>
        <button className="rounded-md border px-2 py-1 text-sm" onClick={saveView} data-testid="save-view">
          Save view
        </button>
        <button className="rounded-md border px-2 py-1 text-sm" onClick={loadView} data-testid="load-view">
          Load view
        </button>
        <button className="rounded-md border px-2 py-1 text-sm" onClick={clearFilters} data-testid="clear">
          Clear filters
        </button>
        <button className="rounded-md border px-2 py-1 text-sm" onClick={reload} data-testid="reload">
          Reload
        </button>
        <button
          className="rounded-md bg-primary px-2 py-1 text-sm text-primary-foreground"
          onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
          data-testid="theme"
        >
          {mounted ? (resolvedTheme === 'dark' ? 'Light' : 'Dark') : 'Theme'}
        </button>
      </header>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <label htmlFor="ref-input">Customer PO ref:</label>
        <input id="ref-input" className="rounded-md border bg-background px-2 py-1" placeholder="PO-…" />
        {toast && (
          <span role="status" className="rounded bg-muted px-2 py-1" onClick={() => setToast(null)}>
            {toast}
          </span>
        )}
      </div>
      <div className="min-h-0 flex-1">
        <Grid
          ref={gridRef}
          rows={rows}
          columns={columns}
          onColumnsChange={setColumns}
          onRowsChange={onRowsChange}
          rowKeyGetter={(row) => row.id}
          localeText={localeTextEn}
          theme="class"
          height="100%"
          loading={loading}
          initialState={initialState}
          headerFilters={headerFiltersOn ? (operators ? { operators: true } : true) : false}
          filterConditions={twoConditions ? 2 : 1}
          showFilterChipBar
          onFiltersChange={(f) => {
            filtersLog.current.push(f);
            const c = gridRef.current?.getRowCounts();
            if (c) countsAtFiltersChange.current.push({ shown: c.shown, total: c.total });
            setLastFilters(f);
          }}
        />
      </div>
      <details className="text-xs">
        <summary>Column filters received by onFiltersChange</summary>
        <pre className="max-h-40 overflow-auto" data-testid="filters-json">
          {JSON.stringify(lastFilters, null, 1)}
        </pre>
      </details>
    </div>
  );
}
