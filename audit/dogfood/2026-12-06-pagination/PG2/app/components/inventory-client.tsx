'use client';

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import type {
  GridPageInfo,
  GridPaginationOptions,
  SpreadsheetGridHandle,
  SpreadsheetGridSlotContext,
} from '@ishibashi0112/spreadsheet-grid/lite';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';
import { InventoryGrid } from './grids';
import { stockColumns, stockRowKey } from './columns';
import { WAREHOUSES, type StockChange, type StockItem, type WarehouseId } from '@/lib/types';

export type InventoryVariant = 'default' | 'band' | 'custom-bar' | 'auto';

type Props = {
  initialRows: StockItem[];
  warehouse: WarehouseId | 'all';
  initialPage: number;
  initialPageSize?: number | undefined;
  variant?: InventoryVariant;
  startEmpty?: boolean;
};

type DebugLog = {
  pageChanges: GridPageInfo[];
  rowsChanges: number;
  saves: StockChange[][];
  stateChanges: unknown[];
};

declare global {
  interface Window {
    __grid?: SpreadsheetGridHandle<StockItem> | null;
    __log?: DebugLog;
    __simFail?: '0' | '1' | 'random';
    __simDelay?: number;
  }
}

const EDITABLE_FIELDS = ['name', 'warehouse', 'qty', 'unitPrice'] as const;

function diffRows(rows: StockItem[], saved: Map<string, StockItem>): StockChange[] {
  const out: StockChange[] = [];
  for (const row of rows) {
    const before = saved.get(row.id);
    if (!before || before === row) continue;
    const change: StockChange = { id: row.id };
    let changed = false;
    for (const f of EDITABLE_FIELDS) {
      if (row[f] !== before[f]) {
        (change as Record<string, unknown>)[f] = row[f];
        changed = true;
      }
    }
    if (changed) out.push(change);
  }
  return out;
}

function simHeaders(): Record<string, string> {
  const h: Record<string, string> = {};
  const f = typeof window !== 'undefined' ? window.__simFail : undefined;
  if (f === '0' || f === '1') h['x-sim-fail'] = f;
  const d = typeof window !== 'undefined' ? window.__simDelay : undefined;
  if (d != null) h['x-sim-delay'] = String(d);
  return h;
}

export function InventoryClient({
  initialRows,
  warehouse: initialWarehouse,
  initialPage,
  initialPageSize,
  variant = 'default',
  startEmpty = false,
}: Props) {
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const gridRef = useRef<SpreadsheetGridHandle<StockItem>>(null);
  const [rows, setRows] = useState<StockItem[]>(startEmpty ? [] : initialRows);
  const [saved, setSaved] = useState(() => new Map(initialRows.map((r) => [r.id, r] as const)));
  const [warehouse, setWarehouse] = useState(initialWarehouse);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [isFetching, startFetching] = useTransition();
  const [isRefreshing, startRefreshing] = useTransition();
  const [saving, setSaving] = useState(false);
  const [firstLoad, setFirstLoad] = useState(startEmpty);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  // after router.refresh() the server component passes new rows
  const [prevInitial, setPrevInitial] = useState(initialRows);
  if (prevInitial !== initialRows) {
    setPrevInitial(initialRows);
    setRows(initialRows);
    setSaved(new Map(initialRows.map((r) => [r.id, r] as const)));
  }

  useEffect(() => {
    window.__log ??= { pageChanges: [], rowsChanges: 0, saves: [], stateChanges: [] };
  }, []);
  useEffect(() => {
    window.__grid = gridRef.current;
  });

  // simulate "first load from scratch" (skeleton rows)
  useEffect(() => {
    if (!startEmpty) return;
    const t = setTimeout(() => {
      setRows(initialRows);
      setFirstLoad(false);
    }, 1500);
    return () => clearTimeout(t);
  }, [startEmpty, initialRows]);

  const changes = useMemo(() => diffRows(rows, saved), [rows, saved]);

  const updateUrl = useCallback((patch: Record<string, string | null>) => {
    const params = new URLSearchParams(window.location.search);
    for (const [k, v] of Object.entries(patch)) {
      if (v == null) params.delete(k);
      else params.set(k, v);
    }
    const qs = params.toString();
    window.history.replaceState(null, '', qs ? `?${qs}` : window.location.pathname);
  }, []);

  const loadWarehouse = (next: WarehouseId | 'all') => {
    setWarehouse(next);
    setError(null);
    startFetching(async () => {
      const res = await fetch(`/api/inventory?warehouse=${next}`, { headers: simHeaders() });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        startFetching(() => setError(body.error ?? `Request failed (${res.status})`));
        return;
      }
      const data = (await res.json()) as { rows: StockItem[] };
      startFetching(() => {
        setRows(data.rows);
        setSaved(new Map(data.rows.map((r) => [r.id, r] as const)));
        updateUrl({ warehouse: next === 'all' ? null : next });
      });
    });
  };

  const save = async () => {
    if (changes.length === 0) return;
    setSaving(true);
    setError(null);
    const payload = changes;
    window.__log?.saves.push(payload);
    try {
      const res = await fetch('/api/inventory/save', {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...simHeaders() },
        body: JSON.stringify({ changes: payload }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        setError(body.error ?? `Save failed (${res.status})`);
        return;
      }
      const { saved: n } = (await res.json()) as { saved: number };
      setMessage(`Saved ${n} item${n === 1 ? '' : 's'}`);
      startRefreshing(() => router.refresh());
    } finally {
      setSaving(false);
    }
  };

  const discard = () => {
    setRows((prev) => prev.map((r) => saved.get(r.id) ?? r));
  };

  const pagination: GridPaginationOptions = useMemo(
    () =>
      variant === 'auto'
        ? { autoPageSize: true }
        : { pageSize: initialPageSize ?? 50, pageSizeOptions: [20, 50, 100] },
    [variant, initialPageSize],
  );

  const loading = isFetching || isRefreshing || firstLoad;

  const renderBottomBar =
    variant === 'custom-bar'
      ? (ctx: SpreadsheetGridSlotContext<StockItem>) => {
          const p = ctx.pagination;
          return (
            <div className="flex items-center gap-3 border-t px-3 py-1.5 text-xs text-muted-foreground" data-testid="custom-bar">
              <span>{ctx.loading ? 'Loading…' : ctx.derivedSummary.rowSummaryText}</span>
              <span className="ml-auto" />
              <button
                type="button"
                className="rounded-md border px-2 py-1 disabled:opacity-40"
                disabled={!p || p.page === 0}
                onClick={() => p?.setPage(p.page - 1)}
              >
                Previous
              </button>
              <span data-testid="custom-page">
                Page {(p?.page ?? 0) + 1} of {p?.pageCount ?? 1}
              </span>
              <button
                type="button"
                className="rounded-md border px-2 py-1 disabled:opacity-40"
                disabled={!p || p.page >= p.pageCount - 1}
                onClick={() => p?.setPage(p.page + 1)}
              >
                Next
              </button>
              <select
                aria-label="Rows per page"
                className="rounded-md border bg-background px-1 py-1"
                value={p?.pageSize ?? 50}
                onChange={(e) => p?.setPageSize(Number(e.target.value))}
              >
                {(p?.pageSizeOptions || [20, 50, 100]).map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
          );
        }
      : undefined;

  const fill = variant === 'auto';

  return (
    <div className={fill ? 'flex h-dvh flex-col gap-2 p-2' : 'mx-auto flex max-w-6xl flex-col gap-3 p-4'}>
      <header className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-lg font-semibold">Inventory</h1>
        <label className="flex items-center gap-1 text-sm">
          <span className="text-muted-foreground">Warehouse</span>
          <select
            data-testid="warehouse"
            className="rounded-md border bg-background px-2 py-1 text-sm"
            value={warehouse}
            onChange={(e) => loadWarehouse(e.target.value as WarehouseId | 'all')}
          >
            <option value="all">All</option>
            {WAREHOUSES.map((w) => (
              <option key={w.value} value={w.value}>
                {w.label}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          data-testid="reload"
          className="rounded-md border px-3 py-1 text-sm"
          onClick={() => loadWarehouse(warehouse)}
        >
          Reload
        </button>
        <button
          type="button"
          data-testid="discard"
          className="rounded-md border px-3 py-1 text-sm disabled:opacity-40"
          disabled={changes.length === 0 || saving}
          onClick={discard}
        >
          Discard
        </button>
        <button
          type="button"
          data-testid="save"
          className="rounded-md bg-primary px-3 py-1 text-sm text-primary-foreground disabled:opacity-40"
          disabled={changes.length === 0 || saving}
          onClick={save}
        >
          {saving ? 'Saving…' : `Save${changes.length ? ` (${changes.length})` : ''}`}
        </button>
        <button
          type="button"
          data-testid="theme"
          className="rounded-md border px-2 py-1 text-sm"
          onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
        >
          {mounted && resolvedTheme === 'dark' ? 'Light' : 'Dark'}
        </button>
      </header>
      {error && (
        <p role="alert" data-testid="error" className="rounded-md border border-destructive px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}
      {message && !error && (
        <p data-testid="message" className="text-sm text-muted-foreground">
          {message}
        </p>
      )}
      <div className={fill ? 'min-h-0 flex-1' : ''}>
        <InventoryGrid
          ref={gridRef}
          rows={rows}
          onRowsChange={(next) => {
            if (window.__log) window.__log.rowsChanges++;
            setRows(next);
          }}
          columns={stockColumns}
          rowKeyGetter={stockRowKey}
          localeText={localeTextEn}
          globalFilterMatch="both"
          theme="class"
          height={fill ? '100%' : 520}
          loading={loading}
          pagination={pagination}
          initialState={{ page: initialPage }}
          onPageChange={(info) => {
            window.__log?.pageChanges.push(info);
            updateUrl({ page: info.page > 0 ? String(info.page + 1) : null });
          }}
          onStateChange={(state) => {
            window.__log?.stateChanges.push(state);
          }}
          showBottomBar={variant !== 'band'}
          renderBottomBar={renderBottomBar}
        />
      </div>
    </div>
  );
}
