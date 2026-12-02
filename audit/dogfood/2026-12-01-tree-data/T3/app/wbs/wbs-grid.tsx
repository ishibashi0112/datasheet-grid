'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  changeTrackingFeature,
  contextMenuFeature,
  createSpreadsheetGrid,
  findFeature,
  numberFormatter,
  standardFeatures,
  totalRowFeature,
  treeDataFeature,
  type GridCellRef,
  type GridColumn,
  type GridContextMenuItem,
  type GridContextMenuParams,
  type GridState,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid/lite';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';
import { ASSIGNEES } from '@/lib/generate';
import type { Task } from '@/lib/types';

// Create once at module scope (docs: /lite).
const Grid = createSpreadsheetGrid({
  features: {
    ...standardFeatures,
    treeData: treeDataFeature,
    find: findFeature,
    changeTracking: changeTrackingFeature,
    contextMenu: contextMenuFeature,
    totalRow: totalRowFeature,
  },
});

const earliest = ({ values }: { values: unknown[] }) =>
  values.filter((v): v is string => typeof v === 'string' && v !== '').sort()[0] ?? '';
const latest = ({ values }: { values: unknown[] }) =>
  values.filter((v): v is string => typeof v === 'string' && v !== '').sort().at(-1) ?? '';

const columns: GridColumn<Task>[] = [
  {
    key: 'name',
    title: 'Task',
    width: 300,
    pinned: 'left',
    filterType: 'text',
    validate: ({ value }) => String(value ?? '').trim() !== '' || 'Task name is required',
    renderCell: ({ value, tree }) => (
      <span style={{ fontWeight: tree?.hasChildren ? 600 : 400 }}>{String(value ?? '')}</span>
    ),
  },
  { key: 'code', title: 'WBS', width: 90, editable: false },
  {
    key: 'assignee',
    title: 'Owner',
    width: 130,
    editor: { type: 'select', options: ASSIGNEES.map((a) => ({ value: a, label: a })) },
    filterType: 'set',
  },
  { key: 'start', title: 'Start', width: 120, editor: { type: 'date' }, aggFunc: earliest, filterType: 'dateSet' },
  { key: 'end', title: 'Finish', width: 120, editor: { type: 'date' }, aggFunc: latest, filterType: 'dateSet' },
  {
    key: 'effort',
    title: 'Effort (d)',
    width: 110,
    align: 'right',
    editor: { type: 'number', min: 0 },
    aggFunc: 'sum',
    filterType: 'numberSet',
    valueFormatter: numberFormatter({ maximumFractionDigits: 1 }),
  },
  {
    key: 'progress',
    title: 'Progress',
    width: 120,
    align: 'right',
    editor: { type: 'number', min: 0, max: 100, integer: true },
    aggFunc: 'avg',
    filterType: 'number',
    valueFormatter: ({ value }) => (value == null || value === '' ? '' : `${Math.round(Number(value))}%`),
  },
  { key: 'done', title: 'Done', width: 70, editor: { type: 'checkbox' }, filterType: 'set' },
];

type SaveState = { kind: 'idle' } | { kind: 'saving' } | { kind: 'saved'; at: string } | { kind: 'error'; message: string };

function useServerPrefs() {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  return useCallback((state: GridState) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      void fetch('/api/prefs', {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ closedTreeRows: state.closedTreeRows ?? [] }),
      });
    }, 300);
  }, []);
}

export function WbsGrid({
  initialRows,
  lang,
  savedClosedTreeRows,
  flat = false,
}: {
  initialRows: Task[];
  lang: 'ja' | 'en';
  savedClosedTreeRows: string[] | null;
  flat?: boolean;
}) {
  const router = useRouter();
  const gridRef = useRef<SpreadsheetGridHandle<Task>>(null);
  const [rows, setRows] = useState(initialRows);
  // Sync when the server component re-renders with new data (router.refresh()).
  const [prevInitial, setPrevInitial] = useState(initialRows);
  if (prevInitial !== initialRows) {
    setPrevInitial(initialRows);
    setRows(initialRows);
  }
  const [active, setActive] = useState<GridCellRef<Task> | null>(null);
  const [unsaved, setUnsaved] = useState({ rowCount: 0, cellCount: 0 });
  const [save, setSave] = useState<SaveState>({ kind: 'idle' });
  const [failRate, setFailRate] = useState(0);
  const [busy, setBusy] = useState(false);
  const [goto, setGoto] = useState('');
  const [csv, setCsv] = useState<string | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const savePrefs = useServerPrefs();

  // e2e hook
  useEffect(() => {
    (window as unknown as { __wbsGrid?: unknown }).__wbsGrid = gridRef.current;
  });

  const phases = useMemo(() => rows.filter((r) => r.parentId === null), [rows]);

  const headers = useMemo(() => ({ 'content-type': 'application/json', 'x-fail-rate': String(failRate) }), [failRate]);

  const saveChanges = useCallback(async () => {
    const grid = gridRef.current;
    if (!grid) return true;
    const changes = grid.getChanges();
    if (changes.rowCount === 0) return true;
    setSave({ kind: 'saving' });
    try {
      const res = await fetch('/api/tasks', {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ rows: changes.rows.map((c) => c.row) }),
      });
      if (!res.ok) throw new Error((await res.json()).error ?? res.statusText);
      grid.markChangesSaved(changes);
      setSave({ kind: 'saved', at: new Date().toLocaleTimeString('en-US') });
      return true;
    } catch (e) {
      setSave({ kind: 'error', message: e instanceof Error ? e.message : String(e) });
      return false;
    }
  }, [headers]);

  const addSubtask = useCallback(
    async (parent: Task) => {
      if (!(await saveChanges())) return;
      setBusy(true);
      try {
        const today = new Date().toISOString().slice(0, 10);
        const res = await fetch('/api/tasks', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            parentId: parent.id,
            name: 'New subtask',
            assignee: parent.assignee,
            start: parent.start || today,
            end: parent.end || today,
            effort: 1,
            progress: 0,
            done: false,
          }),
        });
        if (!res.ok) throw new Error((await res.json()).error ?? res.statusText);
        const { task } = (await res.json()) as { task: Task };
        router.refresh();
        // After the refresh lands, reveal the new row.
        setPendingReveal(task.id);
      } catch (e) {
        setSave({ kind: 'error', message: e instanceof Error ? e.message : String(e) });
      } finally {
        setBusy(false);
      }
    },
    [headers, router, saveChanges],
  );

  const [pendingReveal, setPendingReveal] = useState<string | null>(null);
  useEffect(() => {
    if (!pendingReveal || !rows.some((r) => r.id === pendingReveal)) return;
    const key = pendingReveal;
    setPendingReveal(null);
    const grid = gridRef.current;
    if (!grid) return;
    grid.revealRow(key);
    requestAnimationFrame(() => {
      const viewRow = grid.getViewRowIndex(key);
      const col = grid.getColIndex('name');
      if (viewRow >= 0) grid.selectCell(viewRow, col, { scrollIntoView: true });
      grid.focus();
    });
  }, [pendingReveal, rows]);

  const deleteTask = useCallback(
    async (task: Task) => {
      if (!window.confirm(`Delete "${task.name}" and all of its subtasks?`)) return;
      if (!(await saveChanges())) return;
      setBusy(true);
      try {
        const res = await fetch(`/api/tasks?id=${encodeURIComponent(task.id)}`, { method: 'DELETE', headers });
        if (!res.ok) throw new Error((await res.json()).error ?? res.statusText);
        router.refresh();
      } catch (e) {
        setSave({ kind: 'error', message: e instanceof Error ? e.message : String(e) });
      } finally {
        setBusy(false);
      }
    },
    [headers, router, saveChanges],
  );

  const moveTask = useCallback(
    async (task: Task, parentId: string) => {
      if (!(await saveChanges())) return;
      setBusy(true);
      try {
        const res = await fetch('/api/tasks', { method: 'PUT', headers, body: JSON.stringify({ id: task.id, parentId }) });
        if (!res.ok) throw new Error((await res.json()).error ?? res.statusText);
        router.refresh();
      } catch (e) {
        setSave({ kind: 'error', message: e instanceof Error ? e.message : String(e) });
      } finally {
        setBusy(false);
      }
    },
    [headers, router, saveChanges],
  );

  const activeTask = active ? rows.find((r) => r.id === active.rowKey) ?? null : null;

  const getContextMenuItems = useCallback(
    (params: GridContextMenuParams<Task>): GridContextMenuItem[] => {
      const task = params.target.row;
      const revertItems = params.revertItems ?? [];
      if (!task) return revertItems;
      return [
        { id: 'add', label: 'Add subtask', onSelect: () => void addSubtask(task) },
        { id: 'reveal', label: 'Collapse siblings', onSelect: () => {
          for (const r of rows) if (r.parentId === task.parentId && r.id !== task.id) gridRef.current?.setTreeRowOpen(r.id, false);
        } },
        { kind: 'separator', id: 'sep1' },
        ...revertItems,
        ...(revertItems.length ? [{ kind: 'separator' as const, id: 'sep2' }] : []),
        { id: 'delete', label: 'Delete task', danger: true, onSelect: () => void deleteTask(task) },
      ];
    },
    [addSubtask, deleteTask, rows],
  );

  const onRowsChange = useCallback((next: Task[]) => {
    setRows(next);
  }, []);

  const doGoto = () => {
    const q = goto.trim().toLowerCase();
    if (!q) return;
    const hit = rows.find((r) => r.id.toLowerCase() === q || r.code === q || r.name.toLowerCase().includes(q));
    if (!hit) {
      setLog((l) => [`Not found: ${goto}`, ...l].slice(0, 5));
      return;
    }
    const grid = gridRef.current!;
    grid.revealRow(hit.id);
    requestAnimationFrame(() => {
      const viewRow = grid.getViewRowIndex(hit.id);
      if (viewRow >= 0) grid.selectCell(viewRow, grid.getColIndex('name'), { scrollIntoView: true });
      grid.focus();
    });
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 p-3">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <button type="button" data-testid="expand-all" className="rounded-md border px-2.5 py-1 hover:bg-accent" onClick={() => gridRef.current?.expandAllTreeRows()}>
          Expand all
        </button>
        <button type="button" data-testid="collapse-all" className="rounded-md border px-2.5 py-1 hover:bg-accent" onClick={() => gridRef.current?.collapseAllTreeRows()}>
          Collapse all
        </button>
        <span className="mx-1 h-5 w-px bg-border" />
        <button
          type="button"
          data-testid="add-subtask"
          disabled={!activeTask || busy}
          className="rounded-md bg-primary px-2.5 py-1 text-primary-foreground disabled:opacity-50"
          onClick={() => activeTask && void addSubtask(activeTask)}
        >
          Add subtask
        </button>
        <button
          type="button"
          data-testid="delete-task"
          disabled={!activeTask || busy}
          className="rounded-md border border-destructive px-2.5 py-1 text-destructive disabled:opacity-50"
          onClick={() => activeTask && void deleteTask(activeTask)}
        >
          Delete
        </button>
        <select
          data-testid="move-to"
          disabled={!activeTask || busy || activeTask.parentId === null}
          className="rounded-md border bg-background px-2 py-1 disabled:opacity-50"
          value=""
          onChange={(e) => activeTask && e.target.value && void moveTask(activeTask, e.target.value)}
        >
          <option value="">Move to phase…</option>
          {phases.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        <span className="mx-1 h-5 w-px bg-border" />
        <input
          data-testid="goto"
          className="w-48 rounded-md border bg-background px-2 py-1"
          placeholder="Go to task (ID / code / name)"
          value={goto}
          onChange={(e) => setGoto(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && doGoto()}
        />
        <button type="button" data-testid="goto-btn" className="rounded-md border px-2.5 py-1 hover:bg-accent" onClick={doGoto}>
          Go
        </button>
        <span className="mx-1 h-5 w-px bg-border" />
        <button
          type="button"
          data-testid="save"
          disabled={unsaved.rowCount === 0 || save.kind === 'saving'}
          className="rounded-md bg-primary px-2.5 py-1 text-primary-foreground disabled:opacity-50"
          onClick={() => void saveChanges()}
        >
          Save{unsaved.rowCount ? ` (${unsaved.rowCount})` : ''}
        </button>
        <button type="button" data-testid="reload" className="rounded-md border px-2.5 py-1 hover:bg-accent" onClick={() => router.refresh()}>
          Reload
        </button>
        <button type="button" data-testid="export" className="rounded-md border px-2.5 py-1 hover:bg-accent" onClick={() => setCsv(gridRef.current?.exportCsv({ treeIndent: '  ' }) ?? '')}>
          Export CSV
        </button>
        <label className="flex items-center gap-1 text-xs text-muted-foreground">
          <input type="checkbox" data-testid="fail" checked={failRate > 0} onChange={(e) => setFailRate(e.target.checked ? 1 : 0)} />
          Simulate server errors
        </label>
        <span data-testid="save-status" className="text-xs text-muted-foreground">
          {save.kind === 'saving' && 'Saving…'}
          {save.kind === 'saved' && `Saved at ${save.at}`}
          {save.kind === 'error' && <span className="text-destructive">Save failed: {save.message}</span>}
        </span>
      </div>
      <div className="min-h-0 flex-1">
        <Grid
          ref={gridRef}
          rows={rows}
          onRowsChange={onRowsChange}
          columns={columns}
          rowKeyGetter={(row) => row.id}
          treeData={flat ? undefined : { getParentKey: (row) => row.parentId, column: 'name', defaultOpenDepth: 1 }}
          initialState={savedClosedTreeRows ? { closedTreeRows: savedClosedTreeRows } : undefined}
          onStateChange={savePrefs}
          onTreeRowOpenChange={({ rowKey, open }) => {
            const w = window as unknown as { __treeEvents?: string[] };
            (w.__treeEvents ??= []).push(`${open ? 'open' : 'close'}:${String(rowKey)}`);
            setLog((l) => [`${open ? 'opened' : 'closed'} ${String(rowKey)}`, ...l].slice(0, 5));
          }}
          onActiveCellChange={setActive}
          localeText={lang === 'en' ? localeTextEn : undefined}
          theme="class"
          height="100%"
          find
          trackChanges
          onChangesChange={setUnsaved}
          totalRow={{ label: 'Project total' }}
          enableContextMenu
          getContextMenuItems={getContextMenuItems}
        />
      </div>
      <div data-testid="event-log" className="text-xs text-muted-foreground">
        {log.join(' · ')}
      </div>
      {csv !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={() => setCsv(null)}>
          <pre data-testid="csv" className="max-h-[70vh] w-[80vw] overflow-auto rounded-lg bg-background p-4 text-xs" onClick={(e) => e.stopPropagation()}>
            {csv.split('\r\n').slice(0, 40).join('\n')}
          </pre>
        </div>
      )}
    </div>
  );
}
