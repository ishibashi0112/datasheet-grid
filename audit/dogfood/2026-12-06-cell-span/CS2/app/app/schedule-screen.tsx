'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useTheme } from 'next-themes';
import type { GridColumn, GridPasteSkippedParams, SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid/lite';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';
import { addDays, type ScheduleRow } from '@/lib/schedule-data';
import { buildColumns, withClamp } from './columns';
import type { ScheduleGrid } from './schedule-grid';

type SaveState = { kind: 'idle' } | { kind: 'saving'; count: number } | { kind: 'saved'; count: number } | { kind: 'failed'; count: number };

const rowKeyGetter = (row: ScheduleRow) => row.id;

declare global {
  interface Window {
    __grid?: SpreadsheetGridHandle<ScheduleRow> | null;
    __rowsChanges?: Array<{ changed: ScheduleRow[]; total: number }>;
    __pasteSkipped?: GridPasteSkippedParams<ScheduleRow>[];
    __saves?: Array<{ ok: boolean; rows: ScheduleRow[] }>;
  }
}

export function ScheduleScreen({
  Grid,
  lang,
  week,
  initialRows,
}: {
  Grid: typeof ScheduleGrid;
  lang: 'ja' | 'en';
  week: string;
  initialRows: ScheduleRow[];
}) {
  const gridRef = useRef<SpreadsheetGridHandle<ScheduleRow>>(null);
  const [rows, setRows] = useState(initialRows);
  const [clamp, setClamp] = useState(true);
  const [columns, setColumns] = useState<GridColumn<ScheduleRow>[]>(() => buildColumns(week, true));
  const [pending, setPending] = useState<Map<string, ScheduleRow>>(() => new Map());
  const [save, setSave] = useState<SaveState>({ kind: 'idle' });
  const [toast, setToast] = useState<string | null>(null);
  const [exportText, setExportText] = useState<string | null>(null);
  const { resolvedTheme, setTheme } = useTheme();
  // next-themes の値はサーバーで決まらないので、描いた後に読む
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  // テストのための入口(開発用)
  useEffect(() => {
    window.__grid = gridRef.current;
    window.__rowsChanges ??= [];
    window.__pasteSkipped ??= [];
    window.__saves ??= [];
  });

  const flush = useCallback(
    async (batch: Map<string, ScheduleRow>) => {
      if (batch.size === 0) return;
      const sent = [...batch.values()];
      setSave({ kind: 'saving', count: sent.length });
      try {
        const res = await fetch('/api/schedule', {
          method: 'PUT',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ week, rows: sent }),
        });
        window.__saves?.push({ ok: res.ok, rows: sent });
        if (!res.ok) throw new Error(String(res.status));
        setPending((prev) => {
          const next = new Map(prev);
          // 送った後に直した行は残す
          for (const r of sent) if (next.get(r.id) === r) next.delete(r.id);
          return next;
        });
        setSave({ kind: 'saved', count: sent.length });
      } catch {
        setSave({ kind: 'failed', count: sent.length });
      }
    },
    [week],
  );

  // 直したら 800ms 後にまとめて送る
  useEffect(() => {
    if (pending.size === 0) return;
    const t = setTimeout(() => void flush(pending), 800);
    return () => clearTimeout(t);
  }, [pending, flush]);

  // 最新の行(onRowsChange で前の行と比べるため)
  const rowsRef = useRef(rows);
  useEffect(() => {
    rowsRef.current = rows;
  }, [rows]);

  const onRowsChange = useCallback((next: ScheduleRow[]) => {
    const byId = new Map(rowsRef.current.map((r) => [r.id, r]));
    const changed = next.filter((r) => byId.get(r.id) !== r);
    window.__rowsChanges?.push({ changed, total: next.length });
    rowsRef.current = next;
    setRows(next);
    if (changed.length > 0) {
      setPending((p) => {
        const m = new Map(p);
        for (const r of changed) m.set(r.id, r);
        return m;
      });
    }
  }, []);

  const onPasteSkipped = useCallback((params: GridPasteSkippedParams<ScheduleRow>) => {
    window.__pasteSkipped?.push(params);
    setToast(`${params.cells.length} pasted cell(s) were not written (merged or read-only cells).`);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const toggleClamp = () => {
    const next = !clamp;
    setClamp(next);
    setColumns((cols) => withClamp(cols, next));
  };
  const toggleNotePinned = () =>
    setColumns((cols) => cols.map((c) => (c.key === 'note' ? { ...c, pinned: c.pinned === 'right' ? undefined : 'right' } : c)));
  const toggleSunPinned = () =>
    setColumns((cols) => cols.map((c) => (c.key === 'sun' ? { ...c, pinned: c.pinned === 'right' ? undefined : 'right' } : c)));
  const toggleWedHidden = () =>
    setColumns((cols) => cols.map((c) => (c.key === 'wed' ? { ...c, visible: c.visible === false ? true : false } : c)));
  const moveNoteFirst = () =>
    setColumns((cols) => {
      const note = cols.find((c) => c.key === 'note');
      const rest = cols.filter((c) => c.key !== 'note');
      const at = rest.findIndex((c) => c.key === 'mon');
      if (!note) return cols;
      return [...rest.slice(0, at), note, ...rest.slice(at)];
    });

  const showExport = () => {
    const data = gridRef.current?.getExportData({ includeCellSpans: true });
    if (!data) return;
    setExportText(JSON.stringify({ columns: data.columns.map((c) => c.key), cellSpans: data.cellSpans, firstRows: data.rows.slice(0, 6) }, null, 1));
  };
  const showCsv = () => setExportText(gridRef.current?.exportCsv() ?? '');

  const localeText = lang === 'en' ? localeTextEn : undefined;
  const pendingCount = pending.size;
  const status = useMemo(() => {
    if (save.kind === 'saving') return `Saving ${save.count} row(s)…`;
    if (save.kind === 'failed') return `Save failed (${pendingCount} unsaved)`;
    if (pendingCount > 0) return `${pendingCount} unsaved`;
    if (save.kind === 'saved') return 'All changes saved';
    return 'Up to date';
  }, [save, pendingCount]);

  const btn = 'rounded-md border px-2 py-1 text-xs hover:bg-accent whitespace-nowrap';
  return (
    <div className="flex h-dvh flex-col">
      <header className="flex flex-wrap items-center gap-2 border-b px-3 py-2">
        <h1 className="text-base font-semibold">Team weekly schedule</h1>
        <nav className="flex items-center gap-1 text-sm">
          <Link className={btn} href={`?week=${addDays(week, -7)}`}>
            ← Prev
          </Link>
          <span data-testid="week">Week of {week}</span>
          <Link className={btn} href={`?week=${addDays(week, 7)}`}>
            Next →
          </Link>
        </nav>
        <span data-testid="save-status" className="ml-auto text-xs text-muted-foreground">
          {status}
        </span>
        {save.kind === 'failed' && (
          <button className={btn} onClick={() => void flush(pending)}>
            Retry
          </button>
        )}
        <button className={btn} data-testid="theme" onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}>
          {!mounted ? 'Theme' : resolvedTheme === 'dark' ? 'Light' : 'Dark'}
        </button>
      </header>
      <div className="flex flex-wrap gap-1 border-b px-3 py-1">
        <button className={btn} onClick={toggleNotePinned} data-testid="pin-note">Pin note right</button>
        <button className={btn} onClick={toggleSunPinned} data-testid="pin-sun">Pin Sun right</button>
        <button className={btn} onClick={toggleWedHidden} data-testid="hide-wed">Hide/show Wed</button>
        <button className={btn} onClick={moveNoteFirst} data-testid="move-note">Note before Mon</button>
        <button className={btn} onClick={toggleClamp} data-testid="clamp">
          {clamp ? 'Spans: clamp to week' : 'Spans: no clamp'}
        </button>
        <button className={btn} onClick={showExport} data-testid="export">Export (spans)</button>
        <button className={btn} onClick={showCsv} data-testid="csv">CSV</button>
      </div>
      <main className="relative min-h-0 flex-1">
        <Grid
          ref={gridRef}
          className="schedule-grid"
          rows={rows}
          onRowsChange={onRowsChange}
          columns={columns}
          onColumnsChange={setColumns}
          rowKeyGetter={rowKeyGetter}
          localeText={localeText}
          theme="class"
          height="100%"
          onPasteSkipped={onPasteSkipped}
        />
      </main>
      {toast && (
        <div role="status" className="fixed bottom-3 left-1/2 z-50 -translate-x-1/2 rounded-md border bg-popover px-3 py-2 text-sm shadow">
          {toast}
        </div>
      )}
      {exportText !== null && (
        <div className="fixed inset-x-2 bottom-2 z-40 max-h-[40dvh] overflow-auto rounded-md border bg-card p-2 text-xs shadow">
          <button className={btn} onClick={() => setExportText(null)}>Close</button>
          <pre data-testid="export-text" className="whitespace-pre-wrap">{exportText}</pre>
        </div>
      )}
    </div>
  );
}
