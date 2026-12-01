'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import type {
  GridChanges,
  GridContextMenuItem,
  GridContextMenuParams,
  SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid/lite';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';
import type { Employee, EmployeePatch } from '@/lib/types';
import { saveEmployees, setFailMode, simulateExternalUpdate, type FailMode } from './actions';
import { columns } from './columns';
import { EmployeeGrid } from './grid';

type Props = { initialRows: Employee[]; lang: 'ja' | 'en' };

type Editable = Omit<Employee, 'id' | 'updatedAt'>;

// 未保存の列を、届いた行に重ねる(ガイド「外から rows を差し替えたとき」の最後の項目)
function overlayUnsaved(next: Employee[], changes: GridChanges<Employee> | undefined): Employee[] {
  if (!changes || changes.rowCount === 0) return next;
  const byKey = new Map(changes.rows.map((r) => [r.rowKey, r]));
  return next.map((row) => {
    const changed = byKey.get(row.id);
    if (!changed) return row;
    const merged = { ...row } as Record<string, unknown>;
    for (const k of changed.columnKeys) merged[k] = (changed.row as Record<string, unknown>)[k];
    return merged as Employee;
  });
}

// 点検用: ?keep=1 のとき、画面を移っても編集中の rows を残す(ストアに置くアプリの代わり)
let draftRows: Employee[] | null = null;
const keepMode = () => (typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('keep') : null);
const keepDrafts = () => keepMode() === '1' || keepMode() === '2';

export function EmployeeRoster({ initialRows, lang }: Props) {
  const router = useRouter();
  const gridRef = useRef<SpreadsheetGridHandle<Employee>>(null);
  const [rows, setRowsState] = useState(() => (keepMode() === '1' && draftRows) || initialRows);
  // ?keep=2: 保存済みの rows で描いてから、残しておいた rows を applyRows で渡す(グリッドの変更として追わせる)
  useEffect(() => {
    if (keepMode() === '2' && draftRows && gridRef.current) gridRef.current.applyRows(draftRows, { undoable: true });
  }, []);
  const setRows = useCallback((next: Employee[]) => {
    if (keepDrafts()) draftRows = next;
    setRowsState(next);
  }, []);
  const [unsaved, setUnsaved] = useState({ rowCount: 0, cellCount: 0 });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ tone: 'ok' | 'error' | 'info'; text: string } | null>(null);
  const [failMode, setFailModeState] = useState<FailMode>('random');
  const [undoState, setUndoState] = useState({ canUndo: false, canRedo: false });

  // router.refresh() の後、サーバーの値を取り込む(未保存の列は重ねて残す)
  const lastInitialRows = useRef(initialRows);
  useEffect(() => {
    if (lastInitialRows.current === initialRows) return;
    lastInitialRows.current = initialRows;
    const mode = new URLSearchParams(window.location.search).get('sync');
    if (mode === 'naive') {
      setRows(initialRows);
    } else if (mode === 'applyRows' && gridRef.current) {
      gridRef.current.applyRows(overlayUnsaved(initialRows, gridRef.current.getChanges()), { undoable: false });
    } else {
      setRows(overlayUnsaved(initialRows, gridRef.current?.getChanges()));
    }
  }, [initialRows]);

  // 点検用: ハンドルを window に出す
  useEffect(() => {
    (window as unknown as { __grid?: unknown }).__grid = gridRef.current;
  });

  // 未保存があるときにタブを閉じる / 再読み込みする前の確認
  useEffect(() => {
    if (unsaved.rowCount === 0) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [unsaved.rowCount]);

  const save = useCallback(async () => {
    const grid = gridRef.current;
    if (!grid || saving) return;
    const invalid = grid.getInvalidCells();
    if (invalid.length > 0) {
      const first = invalid[0]!;
      const r = grid.getViewRowIndex(first.rowKey);
      const c = grid.getColIndex(first.columnKey);
      if (r >= 0 && c >= 0) grid.selectCell(r, c, { scrollIntoView: true });
      grid.focus();
      setMessage({ tone: 'error', text: `Fix ${invalid.length} invalid cell(s) before saving: ${first.message}` });
      return;
    }
    const changes = grid.getChanges();
    if (changes.rowCount === 0) return;
    const patches: EmployeePatch[] = changes.rows.map(({ rowKey, row, original, columnKeys }) => {
      const pick = (src: Employee) =>
        Object.fromEntries(columnKeys.map((k) => [k, src[k as keyof Employee]])) as Partial<Editable>;
      return { id: String(rowKey), changes: pick(row), original: pick(original) };
    });
    setSaving(true);
    setMessage({ tone: 'info', text: `Saving ${changes.rowCount} employee(s)…` });
    try {
      const result = await saveEmployees(patches);
      if (!result.ok) {
        setMessage({ tone: 'error', text: `Save failed: ${result.error} Your changes are kept.` });
        return;
      }
      const saved = new Set(result.saved);
      // 成功した行の「送った値」だけを保存済みにする
      grid.markChangesSaved({
        ...changes,
        rows: changes.rows.filter((r) => saved.has(String(r.rowKey))),
      });
      if (result.failed.length > 0) {
        setMessage({
          tone: 'error',
          text: `Saved ${result.saved.length}, failed ${result.failed.length}: ${result.failed
            .slice(0, 3)
            .map((f) => `${f.id} (${f.reason})`)
            .join(', ')}`,
        });
      } else {
        setMessage({ tone: 'ok', text: `Saved ${result.saved.length} employee(s).` });
      }
      router.refresh();
    } catch (err) {
      setMessage({ tone: 'error', text: `Network error: ${(err as Error).message}` });
    } finally {
      setSaving(false);
    }
  }, [router, saving]);

  const discardAll = () => {
    gridRef.current?.revertChanges();
    setMessage({ tone: 'info', text: 'All unsaved changes were discarded. Press Ctrl+Z to bring them back.' });
  };

  const syncFromHr = async () => {
    // ほかの人(人事システム)が先頭の 3 人の office と phone を更新した
    await simulateExternalUpdate(['E00001', 'E00002', 'E00003'], { office: 'Osaka', phone: '06-0000-0000' });
    router.refresh();
    setMessage({ tone: 'info', text: 'Refreshed with updates from the HR system.' });
  };

  const getContextMenuItems = useCallback(
    (params: GridContextMenuParams<Employee>) => {
      const items: GridContextMenuItem[] = [...(params.revertItems ?? [])];
      if (items.length > 0) items.push({ kind: 'separator', id: 'sep-revert' });
      const row = params.target.row as Employee | undefined;
      if (row) {
        items.push({
          id: 'copy-email',
          label: 'Copy email address',
          onSelect: () => void navigator.clipboard?.writeText(row.email),
        });
      }
      items.push({
        id: 'save-now',
        label: 'Save all changes',
        disabled: unsaved.rowCount === 0,
        onSelect: () => void save(),
      });
      return items;
    },
    [save, unsaved.rowCount],
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2" role="toolbar" aria-label="Roster actions">
        <button
          type="button"
          id="save"
          className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground disabled:opacity-50"
          disabled={unsaved.rowCount === 0 || saving}
          onClick={() => void save()}
        >
          {saving ? 'Saving…' : `Save${unsaved.rowCount ? ` (${unsaved.rowCount})` : ''}`}
        </button>
        <button
          type="button"
          id="discard"
          className="rounded-md border px-3 py-1.5 text-sm disabled:opacity-50"
          disabled={unsaved.rowCount === 0}
          onClick={discardAll}
        >
          Discard all
        </button>
        <button
          type="button"
          id="undo"
          className="rounded-md border px-3 py-1.5 text-sm disabled:opacity-50"
          disabled={!undoState.canUndo}
          onClick={() => gridRef.current?.undo()}
        >
          Undo
        </button>
        <button
          type="button"
          id="redo"
          className="rounded-md border px-3 py-1.5 text-sm disabled:opacity-50"
          disabled={!undoState.canRedo}
          onClick={() => gridRef.current?.redo()}
        >
          Redo
        </button>
        <button type="button" id="hr-sync" className="rounded-md border px-3 py-1.5 text-sm" onClick={() => void syncFromHr()}>
          Sync from HR
        </button>
        <label className="ml-auto flex items-center gap-1 text-xs text-muted-foreground">
          Server
          <select
            id="fail-mode"
            className="rounded border bg-background px-1 py-0.5"
            value={failMode}
            onChange={(e) => {
              const mode = e.target.value as FailMode;
              setFailModeState(mode);
              void setFailMode(mode);
            }}
          >
            <option value="random">random failures</option>
            <option value="none">always succeed</option>
            <option value="all">always fail</option>
            <option value="odd-rows">fail every 2nd row</option>
          </select>
        </label>
      </div>
      <p
        id="status"
        aria-live="polite"
        className={`min-h-5 text-sm ${message?.tone === 'error' ? 'text-destructive' : message?.tone === 'ok' ? 'text-green-600' : 'text-muted-foreground'}`}
      >
        {message?.text ?? (unsaved.rowCount ? `${unsaved.cellCount} unsaved cell(s) in ${unsaved.rowCount} employee(s)` : '')}
      </p>
      <div className="min-h-0 flex-1">
        <EmployeeGrid
          ref={gridRef}
          rows={rows}
          onRowsChange={setRows}
          rowKeyGetter={(row) => row.id}
          columns={columns}
          localeText={lang === 'en' ? localeTextEn : undefined}
          theme="class"
          height="100%"
          trackChanges
          onChangesChange={setUnsaved}
          onUndoRedoStateChange={setUndoState}
          enableContextMenu
          getContextMenuItems={getContextMenuItems}
        />
      </div>
    </div>
  );
}
