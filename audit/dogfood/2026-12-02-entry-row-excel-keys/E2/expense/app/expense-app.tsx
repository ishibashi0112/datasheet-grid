'use client';

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ComponentType } from 'react';
import { useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';
import type {
  GridChangesSummary,
  GridColumn,
  GridSelectEditorOption,
  SpreadsheetGridHandle,
  SpreadsheetGridProps,
} from '@ishibashi0112/spreadsheet-grid/lite';
import type { Expense, SavePayload, SaveResult } from '@/lib/types';

const CATEGORY_OPTIONS: GridSelectEditorOption[] = [
  { value: 'travel', label: 'Travel' },
  { value: 'meals', label: 'Meals' },
  { value: 'lodging', label: 'Lodging' },
  { value: 'supplies', label: 'Supplies' },
  { value: 'software', label: 'Software' },
  { value: 'other', label: 'Other' },
];
const TAX_OPTIONS: GridSelectEditorOption[] = [
  { value: 'std10', label: '10%' },
  { value: 'red8', label: '8% (reduced)' },
  { value: 'exempt', label: 'Exempt' },
];
const labelOf = (options: GridSelectEditorOption[], value: unknown) =>
  options.find((option) => option.value === value)?.label ?? (value == null ? '' : String(value));

const yen = new Intl.NumberFormat('ja-JP', { style: 'currency', currency: 'JPY' });

const columns: GridColumn<Expense>[] = [
  {
    key: 'date',
    title: 'Date',
    width: 112,
    pinned: 'left',
    editor: { type: 'date' },
    validate: ({ value }) => (value ? true : 'Date is required'),
  },
  {
    key: 'category',
    title: 'Category',
    width: 120,
    editor: { type: 'select', options: CATEGORY_OPTIONS, clipboard: 'label' },
    valueFormatter: ({ value }) => labelOf(CATEGORY_OPTIONS, value),
    filterType: 'set',
    validate: ({ value }) => (value ? true : 'Choose a category'),
  },
  { key: 'description', title: 'Description', width: 220, filterType: 'text' },
  {
    key: 'amount',
    title: 'Amount',
    width: 112,
    align: 'right',
    editor: { type: 'number', min: 0, integer: true },
    valueFormatter: ({ value }) => (typeof value === 'number' ? yen.format(value) : ''),
    validate: ({ value }) => (value == null ? 'Amount is required' : true),
    filterType: 'number',
  },
  {
    key: 'taxCode',
    title: 'Tax',
    width: 112,
    editor: { type: 'select', options: TAX_OPTIONS, clipboard: 'label' },
    valueFormatter: ({ value }) => labelOf(TAX_OPTIONS, value),
  },
  { key: 'receipt', title: 'Receipt', width: 84, align: 'center', editor: { type: 'checkbox' } },
  { key: 'memo', title: 'Memo', width: 180 },
  {
    key: 'no',
    title: 'No.',
    width: 96,
    editable: false,
    valueFormatter: ({ value }) => (typeof value === 'string' ? value : '—'),
  },
];

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const createExpense = (): Expense => {
  if (typeof window !== 'undefined') {
    const w = window as unknown as { __createCount?: number };
    w.__createCount = (w.__createCount ?? 0) + 1;
  }
  return newExpense();
};

const newExpense = (): Expense => ({
  id: crypto.randomUUID(),
  no: null,
  date: today(),
  category: null,
  description: '',
  amount: null,
  taxCode: 'std10',
  receipt: false,
  memo: '',
});

const rowKeyGetter = (row: Expense) => row.id;

type GridComponent = ComponentType<SpreadsheetGridProps<Expense>>;

export function ExpenseApp({
  Grid,
  initialRows,
  lang,
  syncMode = 'applyRows',
}: {
  Grid: GridComponent;
  initialRows: Expense[];
  lang: 'ja' | 'en';
  syncMode?: 'applyRows' | 'setRows';
}) {
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  // next-themes only knows the theme on the client: render the toggle label after hydration.
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const gridRef = useRef<SpreadsheetGridHandle<Expense>>(null);
  const [rows, setRows] = useState(initialRows);
  const [summary, setSummary] = useState<GridChangesSummary>({ rowCount: 0, cellCount: 0 });
  const [selectedCount, setSelectedCount] = useState(0);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ kind: 'ok' | 'error' | 'info'; text: string } | null>(null);

  // router.refresh() delivers a new initialRows array: take it in as the server's current values.
  const lastInitialRows = useRef(initialRows);
  useEffect(() => {
    if (lastInitialRows.current === initialRows) return;
    lastInitialRows.current = initialRows;
    if (syncMode === 'setRows') setRows(initialRows);
    else gridRef.current?.applyRows(initialRows, { asSaved: true });
  }, [initialRows, syncMode]);

  // Test hook: expose the handle and the current rows to Playwright.
  useEffect(() => {
    const w = window as unknown as { __grid?: unknown; __rows?: unknown; __summary?: unknown };
    w.__grid = gridRef.current;
    w.__rows = rows;
    w.__summary = summary;
  });

  const pending = summary.rowCount + (summary.addedCount ?? 0) + (summary.removedCount ?? 0);

  const save = async () => {
    const grid = gridRef.current;
    if (!grid || saving) return;
    const changes = grid.getChanges();
    if (changes.rowCount === 0 && !changes.addedCount && !changes.removedCount) {
      setStatus({ kind: 'info', text: 'Nothing to save.' });
      return;
    }
    // Only block on errors in cells we are about to send (edited cells + added rows).
    const edited = new Set(changes.rows.flatMap((c) => c.columnKeys.map((key) => `${String(c.rowKey)}:${key}`)));
    const added = new Set((changes.added ?? []).map((a) => a.rowKey));
    const invalid = grid
      .getInvalidCells()
      .filter((cell) => added.has(cell.rowKey) || edited.has(`${String(cell.rowKey)}:${cell.columnKey}`));
    if (invalid.length > 0) {
      setStatus({ kind: 'error', text: `Fix ${invalid.length} invalid cell(s) before saving.` });
      return;
    }
    const payload: SavePayload = {
      insert: changes.added?.map(({ row }) => row) ?? [],
      update: changes.rows.map(({ rowKey, row, columnKeys }) => ({ id: String(rowKey), columnKeys, row })),
      delete: changes.removed?.map(({ rowKey }) => String(rowKey)) ?? [],
    };
    setSaving(true);
    setStatus({ kind: 'info', text: 'Saving…' });
    (window as unknown as { __lastPayload?: SavePayload }).__lastPayload = payload;
    try {
      const response = await fetch('/api/expenses', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const result = (await response.json()) as SaveResult;
      if (!result.ok) {
        setStatus({ kind: 'error', text: `Save failed: ${result.error}` });
        return;
      }
      grid.markChangesSaved(changes);
      setStatus({
        kind: 'ok',
        text: `Saved: ${result.inserted} added, ${result.updated} updated, ${result.deleted} deleted.`,
      });
      router.refresh();
    } catch (error) {
      setStatus({ kind: 'error', text: `Save failed: ${String(error)}` });
    } finally {
      setSaving(false);
    }
  };

  const deleteSelected = () => {
    const grid = gridRef.current;
    if (!grid) return;
    const keys = new Set(grid.getSelectedRowKeys());
    if (keys.size === 0) return;
    grid.applyRows((prev) => prev.filter((row) => !keys.has(row.id)));
    grid.clearRowSelection?.();
  };

  const localeText = lang === 'en' ? localeTextEn : undefined;
  const theme = useMemo(() => 'class' as const, []);

  return (
    <div className="flex h-dvh flex-col gap-2 p-2 sm:p-4">
      <header className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-lg font-semibold">Expenses</h1>
        <button
          type="button"
          className="rounded-md border px-3 py-1.5 text-sm hover:bg-accent"
          onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
          data-testid="theme-toggle"
        >
          {!mounted ? 'Theme' : resolvedTheme === 'dark' ? 'Light' : 'Dark'}
        </button>
        <button
          type="button"
          className="rounded-md border px-3 py-1.5 text-sm hover:bg-accent"
          onClick={() => router.refresh()}
          data-testid="reload"
        >
          Reload
        </button>
      </header>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="rounded-md border px-3 py-1.5 text-sm hover:bg-accent"
          onClick={() => gridRef.current?.focusNewRow()}
          data-testid="add"
        >
          + Add expense
        </button>
        <button
          type="button"
          className="rounded-md border px-3 py-1.5 text-sm hover:bg-accent disabled:opacity-50"
          disabled={selectedCount === 0}
          onClick={deleteSelected}
          data-testid="delete"
        >
          Delete selected{selectedCount > 0 ? ` (${selectedCount})` : ''}
        </button>
        <button
          type="button"
          className="rounded-md border px-3 py-1.5 text-sm hover:bg-accent disabled:opacity-50"
          disabled={pending === 0}
          onClick={() => gridRef.current?.revertChanges()}
          data-testid="discard"
        >
          Discard all
        </button>
        <button
          type="button"
          className="ml-auto rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground disabled:opacity-50"
          disabled={saving || pending === 0}
          onClick={() => void save()}
          data-testid="save"
        >
          {saving ? 'Saving…' : `Save${pending > 0 ? ` (${pending})` : ''}`}
        </button>
      </div>
      {status && (
        <p
          role="status"
          data-testid="status"
          className={
            status.kind === 'error'
              ? 'text-sm text-destructive'
              : status.kind === 'ok'
                ? 'text-sm text-green-700 dark:text-green-400'
                : 'text-sm text-muted-foreground'
          }
        >
          {status.text}
        </p>
      )}
      <div className="min-h-0 flex-1">
        <Grid
          ref={gridRef}
          ariaLabel="Expenses"
          height="100%"
          theme={theme}
          localeText={localeText}
          rows={rows}
          onRowsChange={setRows}
          columns={columns}
          rowKeyGetter={rowKeyGetter}
          createRow={createExpense}
          newRow
          trackChanges={{ rows: true }}
          onChangesChange={setSummary}
          excelShortcuts
          enableRowSelection
          onRowSelectionChange={() => setSelectedCount(gridRef.current?.getSelectedRowCount() ?? 0)}
        />
      </div>
    </div>
  );
}
