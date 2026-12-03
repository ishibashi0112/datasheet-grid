'use client';

import { useCallback, useEffect, useRef, useState, type ComponentType } from 'react';
import { useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import type { GridColumn, SpreadsheetGridHandle, SpreadsheetGridProps } from '@ishibashi0112/spreadsheet-grid/lite';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';
import { AGENTS, STATUS_OPTIONS, type Inquiry } from '@/lib/inquiries';
import { Button } from '@/components/ui/button';

const statusLabel = new Map(STATUS_OPTIONS.map((o) => [o.value, o.label]));
const agentLabel = new Map(AGENTS.map((o) => [o.value, o.label]));

export const columns: GridColumn<Inquiry>[] = [
  { key: 'id', title: 'ID', width: 120, pinned: 'left', editable: false },
  { key: 'subject', title: 'Subject', width: 250 },
  { key: 'customer', title: 'Customer', width: 250 },
  {
    key: 'status',
    title: 'Status',
    width: 120,
    editor: { type: 'select', options: STATUS_OPTIONS, clipboard: 'label' },
    valueFormatter: ({ value }) => statusLabel.get(String(value)) ?? String(value ?? ''),
    conditionalFormat: { chips: { open: 'info', pending: 'warning', resolved: 'good', closed: 'neutral' } },
  },
  {
    key: 'assignee',
    title: 'Assignee',
    width: 210,
    editor: { type: 'select', options: AGENTS, clipboard: 'label' },
    valueFormatter: ({ value }) => (value == null ? '' : (agentLabel.get(String(value)) ?? String(value))),
  },
  {
    key: 'priority',
    title: 'Priority',
    width: 90,
    align: 'right',
    editor: { type: 'number', min: 1, max: 5, integer: true },
    conditionalFormat: { colorScale: {} },
  },
  { key: 'summary', title: 'Summary', width: 380 },
  { key: 'receivedAt', title: 'Received', width: 130, editor: { type: 'date' } },
];

const rowKeyGetter = (row: Inquiry) => row.id;

type GridComponent = ComponentType<SpreadsheetGridProps<Inquiry>>;

type SimMode = 'random' | 'ok' | 'fail';

declare global {
  interface Window {
    __rc2?: {
      handle: () => SpreadsheetGridHandle<Inquiry> | null;
      rowsChanges: { at: number; changed: { id: string; before: Partial<Inquiry>; after: Partial<Inquiry> }[] }[];
      sent: unknown[];
      rows: () => Inquiry[];
      refreshes: number;
    };
  }
}

function diffRows(prev: Inquiry[], next: Inquiry[]) {
  const byId = new Map(prev.map((row) => [row.id, row]));
  const changed: { id: string; before: Partial<Inquiry>; after: Partial<Inquiry> }[] = [];
  for (const row of next) {
    const old = byId.get(row.id);
    if (!old || old === row) continue;
    const before: Partial<Inquiry> = {};
    const after: Partial<Inquiry> = {};
    for (const key of Object.keys(row) as (keyof Inquiry)[]) {
      if (!Object.is(old[key], row[key])) {
        (before as Record<string, unknown>)[key] = old[key];
        (after as Record<string, unknown>)[key] = row[key];
      }
    }
    if (Object.keys(after).length > 0) changed.push({ id: row.id, before, after });
  }
  return changed;
}

export function InquiriesWorkbench({
  Grid,
  initialRows,
  variant,
}: {
  Grid: GridComponent;
  initialRows: Inquiry[];
  variant: string;
}) {
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const gridRef = useRef<SpreadsheetGridHandle<Inquiry>>(null);
  const [rows, setRows] = useState(initialRows);
  const rowsRef = useRef(rows);
  const [unsaved, setUnsaved] = useState({ rowCount: 0, cellCount: 0 });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ tone: 'ok' | 'error' | 'info'; text: string } | null>(null);
  const [sim, setSim] = useState<SimMode>('random');

  const handleRowsChange = useCallback((next: Inquiry[]) => {
    window.__rc2?.rowsChanges.push({ at: Date.now(), changed: diffRows(rowsRef.current, next) });
    rowsRef.current = next;
    setRows(next);
  }, []);

  // router.refresh() gives us a new initialRows array: take it as the server's current values
  const firstInitial = useRef(initialRows);
  useEffect(() => {
    if (initialRows === firstInitial.current) return;
    firstInitial.current = initialRows;
    if (window.__rc2) window.__rc2.refreshes += 1;
    gridRef.current?.applyRows(initialRows, { asSaved: true });
  }, [initialRows]);

  useEffect(() => {
    window.__rc2 = {
      handle: () => gridRef.current,
      rowsChanges: [],
      sent: [],
      rows: () => rowsRef.current,
      refreshes: 0,
    };
  }, []);

  const save = async () => {
    const grid = gridRef.current;
    if (!grid) return;
    if (grid.getInvalidCells().length > 0) {
      setMessage({ tone: 'error', text: 'Fix the highlighted cells before saving.' });
      return;
    }
    const changes = grid.getChanges();
    if (changes.rowCount === 0) return;
    const payload = { rows: changes.rows.map(({ rowKey, columnKeys, row }) => ({ id: String(rowKey), columnKeys, row })) };
    window.__rc2?.sent.push(payload);
    setSaving(true);
    setMessage({ tone: 'info', text: `Saving ${changes.rowCount} inquiries…` });
    try {
      const res = await fetch('/api/inquiries', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json', 'x-simulate': sim },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? `HTTP ${res.status}`);
      }
      const { savedIds } = (await res.json()) as { savedIds: string[] };
      const saved = new Set(savedIds);
      grid.markChangesSaved({ rows: changes.rows.filter((change) => saved.has(String(change.rowKey))) });
      setMessage({ tone: 'ok', text: `Saved ${savedIds.length} inquiries.` });
      router.refresh();
    } catch (error) {
      setMessage({ tone: 'error', text: `Save failed: ${(error as Error).message}` });
    } finally {
      setSaving(false);
    }
  };

  // next-themes only knows the theme after mounting
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const isDark = mounted && resolvedTheme === 'dark';

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2" data-testid="toolbar">
        <Button variant="outline" size="sm" onClick={() => gridRef.current?.openFind()} data-testid="btn-find">
          Find
        </Button>
        <Button variant="outline" size="sm" onClick={() => gridRef.current?.openFind({ replace: true })} data-testid="btn-replace">
          Find &amp; replace
        </Button>
        <Button
          size="sm"
          disabled={unsaved.rowCount === 0 || saving}
          onClick={() => void save()}
          data-testid="btn-save"
        >
          {saving ? 'Saving…' : `Save${unsaved.rowCount ? ` (${unsaved.rowCount})` : ''}`}
        </Button>
        <Button variant="ghost" size="sm" onClick={() => gridRef.current?.revertChanges()} disabled={unsaved.rowCount === 0} data-testid="btn-discard">
          Discard
        </Button>
        <label className="ml-auto flex items-center gap-1 text-xs text-muted-foreground">
          Server
          <select
            className="h-8 rounded-md border bg-background px-2 text-xs"
            value={sim}
            onChange={(event) => setSim(event.target.value as SimMode)}
            data-testid="sim"
          >
            <option value="random">random (1 in 5 fails)</option>
            <option value="ok">always ok</option>
            <option value="fail">always fail</option>
          </select>
        </label>
        <Button variant="outline" size="sm" onClick={() => setTheme(isDark ? 'light' : 'dark')} data-testid="btn-theme">
          {mounted ? (isDark ? 'Light' : 'Dark') : 'Theme'}
        </Button>
      </div>
      {message ? (
        <p
          role="status"
          data-testid="app-message"
          className={`text-sm ${message.tone === 'error' ? 'text-destructive' : message.tone === 'ok' ? 'text-green-600 dark:text-green-400' : 'text-muted-foreground'}`}
        >
          {message.text}
        </p>
      ) : null}
      <div className="min-h-0 flex-1" data-variant={variant}>
        <Grid
          ref={gridRef}
          rows={rows}
          onRowsChange={handleRowsChange}
          rowKeyGetter={rowKeyGetter}
          columns={columns}
          localeText={localeTextEn}
          theme="class"
          height="100%"
          enableUndoRedo
          trackChanges
          onChangesChange={setUnsaved}
          find={{ replace: true }}
          copyFormat="rich"
          copyHeaders
        />
      </div>
    </div>
  );
}
