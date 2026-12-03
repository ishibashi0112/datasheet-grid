'use client';

import { useEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import { useRouter } from 'next/navigation';
import type { SpreadsheetGridHandle, SpreadsheetGridProps } from '@ishibashi0112/spreadsheet-grid/lite';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';
import type { Expense, Person, SavePayload } from '@/lib/types';
import { buildColumns } from './columns';
import { Button } from './ui/button';
import { ThemeToggle } from './theme-toggle';

type GridComponent = ComponentType<SpreadsheetGridProps<Expense> & { ref?: React.Ref<SpreadsheetGridHandle<Expense>> }>;

const rowKeyGetter = (row: Expense) => row.id;

declare global {
  interface Window {
    __grid?: SpreadsheetGridHandle<Expense> | null;
    __rowsChanges?: Expense[][];
    __rows?: Expense[];
    __saves?: { payload: SavePayload; status: number }[];
  }
}

export function ExpensesApp({
  Grid,
  initialRows,
  people,
  lang,
  title,
  pinExtra = false,
}: {
  Grid: GridComponent;
  initialRows: Expense[];
  people: Person[];
  lang: 'ja' | 'en';
  title: string;
  pinExtra?: boolean | string;
}) {
  const router = useRouter();
  const gridRef = useRef<SpreadsheetGridHandle<Expense>>(null);
  const [rows, setRows] = useState(initialRows);
  const [unsaved, setUnsaved] = useState({ rowCount: 0, cellCount: 0 });
  const [status, setStatus] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [failNext, setFailNext] = useState(false);
  const columns = useMemo(() => buildColumns(people, pinExtra), [people, pinExtra]);

  // router.refresh() で届いた行を保存済みとして渡す(ガイド「変更の追跡」の書き方)
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    gridRef.current?.applyRows(initialRows, { asSaved: true });
  }, [initialRows]);

  useEffect(() => {
    window.__grid = gridRef.current;
    window.__rows = rows;
  });

  const save = async () => {
    const grid = gridRef.current;
    if (!grid) return;
    if (grid.getInvalidCells().length > 0) {
      setStatus('Fix the invalid cells first.');
      return;
    }
    const changes = grid.getChanges();
    if (changes.rowCount === 0) return;
    const payload: SavePayload = {
      changes: changes.rows.map(({ rowKey, columnKeys, row }) => ({ id: rowKey as number, columnKeys, row })),
    };
    setSaving(true);
    setStatus('Saving…');
    try {
      const res = await fetch('/api/expenses', {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...(failNext ? { 'x-fail': '1' } : {}) },
        body: JSON.stringify(payload),
      });
      (window.__saves ??= []).push({ payload, status: res.status });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        setStatus(`Save failed: ${body.error ?? res.status}`);
        return;
      }
      grid.markChangesSaved(changes);
      setStatus(`Saved ${payload.changes.length} row(s).`);
      router.refresh();
    } catch (error) {
      setStatus(`Save failed: ${(error as Error).message}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex h-dvh flex-col gap-3 p-4">
      <header className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-lg font-semibold">{title}</h1>
        <span data-testid="unsaved" className="text-sm text-muted-foreground">
          {unsaved.rowCount} unsaved row(s) · {unsaved.cellCount} cell(s)
        </span>
        <label className="flex items-center gap-1 text-sm">
          <input type="checkbox" data-testid="fail-next" checked={failNext} onChange={(e) => setFailNext(e.target.checked)} />
          Fail save
        </label>
        <Button variant="outline" size="sm" onClick={() => gridRef.current?.revertChanges()} disabled={unsaved.rowCount === 0}>
          Discard
        </Button>
        <Button size="sm" data-testid="save" onClick={() => void save()} disabled={saving || unsaved.rowCount === 0}>
          {saving ? 'Saving…' : 'Save'}
        </Button>
        <ThemeToggle />
      </header>
      <p data-testid="status" className="min-h-5 text-sm text-muted-foreground" role="status">
        {status}
      </p>
      <div className="min-h-0 flex-1" data-pinned-debug={columns.filter((c) => c.pinned).map((c) => `${c.key}:${c.pinned}`).join()}>
        <Grid
          ref={gridRef}
          rows={rows}
          onRowsChange={(next) => {
            (window.__rowsChanges ??= []).push(next);
            setRows(next);
          }}
          columns={columns}
          rowKeyGetter={rowKeyGetter}
          height="100%"
          theme="class"
          localeText={lang === 'en' ? localeTextEn : undefined}
          trackChanges
          onChangesChange={({ rowCount, cellCount }) => setUnsaved({ rowCount, cellCount })}
        />
      </div>
    </div>
  );
}
