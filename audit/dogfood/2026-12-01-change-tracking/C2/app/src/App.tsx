import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  SpreadsheetGrid,
  numberFormatter,
  type GridChanges,
  type GridColumn,
  type GridContextMenuItem,
  type GridContextMenuParams,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid';
import '@ishibashi0112/spreadsheet-grid/style.css';
import { COUNTERS, makeRows, type StockRow } from './data';
import { FakeServer, type Conflict, type RowPatch, type SaveItem, type SocketMessage } from './fakeServer';
import { ConflictDialog, type ConflictChoice } from './ConflictDialog';

const params = new URLSearchParams(location.search);
const ITEMS = Number(params.get('items') ?? 5000);
const initialRows = makeRows(ITEMS);
// サーバーはページで 1 つ(StrictMode の二重の初期化で作り直さない)
const server = new FakeServer(initialRows);
if (params.get('fail')) server.failRate = Number(params.get('fail'));
if (params.get('latency')) {
  const [lo, hi] = params.get('latency')!.split(',').map(Number);
  server.latency = [lo!, hi ?? lo!];
}
if (params.get('echo') === '0') server.echo = false;

type UpdateMode = 'setRows' | 'applyRows';
const TRACK = params.get('track') !== '0';

const pick = (row: StockRow, keys: string[]) => {
  const out: Record<string, unknown> = {};
  for (const k of keys) out[k] = (row as Record<string, unknown>)[k];
  return out;
};

// 届いた更新を今の行に当てる。keep があれば、未保存の列は自分の値を残す(ドキュメントの「重ねる」)。
function applyMessage(prev: StockRow[], m: SocketMessage, keep: Map<string, Set<string>> | null): StockRow[] {
  if (m.type === 'insert') return [...prev, ...m.rows.map((r) => ({ ...r }))];
  if (m.type === 'delete') {
    const ids = new Set(m.ids);
    return prev.filter((r) => !ids.has(r.id));
  }
  return applyPatches(prev, m.patches, keep);
}

function applyPatches(prev: StockRow[], patches: RowPatch[], keep: Map<string, Set<string>> | null = null) {
  const byId = new Map<string, Partial<StockRow>>();
  for (const p of patches) byId.set(p.id, { ...byId.get(p.id), ...p.changes });
  if (byId.size === 0) return prev;
  return prev.map((r) => {
    const ch = byId.get(r.id);
    if (!ch) return r;
    const next = { ...r, ...ch } as Record<string, unknown>;
    const cols = keep?.get(r.id);
    if (cols) for (const c of cols) if (c in ch) next[c] = (r as Record<string, unknown>)[c];
    return next as StockRow;
  });
}

// getChanges() の結果を、セルの集合で絞る(一部だけ書けたとき / 競合のセルだけ保存済みにするとき)。
function filterChanges(
  changes: GridChanges<StockRow>,
  keepCell: (rowKey: string, col: string) => boolean,
): GridChanges<StockRow> {
  const rows = changes.rows.flatMap((r) => {
    const columnKeys = r.columnKeys.filter((c) => keepCell(String(r.rowKey), c));
    return columnKeys.length > 0 ? [{ ...r, columnKeys }] : [];
  });
  return { rows, rowCount: rows.length, cellCount: rows.reduce((n, r) => n + r.columnKeys.length, 0) };
}

const qty = numberFormatter({ maximumFractionDigits: 0 });

export function App() {
  const gridRef = useRef<SpreadsheetGridHandle<StockRow>>(null);
  const [rows, setRows] = useState<StockRow[]>(initialRows);
  const [unsaved, setUnsaved] = useState({ rowCount: 0, cellCount: 0 });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string>('');
  const [conflicts, setConflicts] = useState<Conflict[]>([]);
  const [mode, setMode] = useState<UpdateMode>((params.get('mode') as UpdateMode) ?? 'applyRows');
  const [overlay, setOverlay] = useState(params.get('overlay') !== '0');
  const [live, setLive] = useState(params.get('auto') !== '0');
  const [grouped, setGrouped] = useState(params.get('group') !== '0');
  const [log, setLog] = useState<string[]>([]);
  const [lastMeasure, setLastMeasure] = useState('');

  const addLog = useCallback((s: string) => {
    const t = new Date().toLocaleTimeString('ja-JP');
    setLog((prev) => [`${t} ${s}`, ...prev].slice(0, 40));
    console.info(`[C2] ${s}`);
  }, []);

  // 外からの更新を当てる。mode と overlay で入れ方を変える(試すため)。
  const applyExternal = useCallback(
    (fn: (prev: StockRow[]) => StockRow[]) => {
      if (mode === 'applyRows' && gridRef.current) gridRef.current.applyRows(fn, { undoable: false });
      else setRows(fn);
    },
    [mode],
  );

  const unsavedColumnsByRow = useCallback((): Map<string, Set<string>> | null => {
    const grid = gridRef.current;
    if (!grid) return null;
    const changes = grid.getChanges();
    return new Map(changes.rows.map((r) => [String(r.rowKey), new Set(r.columnKeys)]));
  }, []);

  useEffect(() => {
    const off = server.subscribe((m) => {
      const keep = overlay && TRACK ? unsavedColumnsByRow() : null;
      applyExternal((prev) => applyMessage(prev, m, keep));
      const n = m.type === 'patch' ? m.patches.length : m.type === 'insert' ? m.rows.length : m.ids.length;
      if (m.type !== 'patch' || m.by !== 'ほかの人') addLog(`${m.by}: ${m.type} ${n} 行`);
    });
    return off;
  }, [applyExternal, overlay, unsavedColumnsByRow, addLog]);

  useEffect(() => {
    if (live) server.start(2000);
    else server.stop();
    return () => server.stop();
  }, [live]);

  // 試験のスクリプトから触るため
  useEffect(() => {
    (window as unknown as Record<string, unknown>).__rows = rows;
  }, [rows]);
  useEffect(() => {
    (window as unknown as Record<string, unknown>).__c2 = {
      grid: () => gridRef.current,
      server,
      applyPatches,
      setRows,
      pick,
    };
  }, []);

  const send = useCallback(
    async (changes: GridChanges<StockRow>, force: boolean) => {
      const items: SaveItem[] = changes.rows.map((r) => ({
        id: String(r.rowKey),
        values: pick(r.row, r.columnKeys),
        base: pick(r.original, r.columnKeys),
        force,
      }));
      const res = await server.save(items);
      const savedCells = new Map(res.saved.map((s) => [s.id, new Set(s.columns)]));
      // サーバーが書いた列だけを保存済みにする(競合の列とサーバーに無い行は残す)
      gridRef.current?.markChangesSaved(filterChanges(changes, (id, col) => savedCells.get(id)?.has(col) ?? false));
      // サーバーが直した値(前後の空白)は、保存済みにしてから差し替える(ドキュメントの順)
      if (res.normalized.length > 0) applyExternal((prev) => applyPatches(prev, res.normalized));
      return res;
    },
    [applyExternal],
  );

  const save = useCallback(async () => {
    const grid = gridRef.current;
    if (!grid || saving) return;
    const invalid = grid.getInvalidCells();
    if (invalid.length > 0) {
      setMessage(`入力エラーが ${invalid.length} 件あります`);
      return;
    }
    const t0 = performance.now();
    const changes = grid.getChanges();
    const t1 = performance.now();
    if (changes.rowCount === 0) return;
    setSaving(true);
    setMessage(`保存中… ${changes.rowCount} 行・${changes.cellCount} セル(getChanges ${(t1 - t0).toFixed(1)}ms)`);
    try {
      const res = await send(changes, false);
      const savedCount = res.saved.reduce((n, s) => n + s.columns.length, 0);
      setMessage(
        `保存しました: ${savedCount} セル` +
          (res.conflicts.length ? ` / 競合 ${res.conflicts.length} セル` : '') +
          (res.missing.length ? ` / 消えた行 ${res.missing.length}` : ''),
      );
      addLog(`保存 ${savedCount} セル 競合 ${res.conflicts.length} 消えた行 ${res.missing.length}`);
      if (res.conflicts.length > 0) setConflicts(res.conflicts);
    } catch (e) {
      setMessage(`保存に失敗しました: ${(e as Error).message}(未保存のまま残しています)`);
      addLog(`保存失敗 ${(e as Error).message}`);
    } finally {
      setSaving(false);
    }
  }, [saving, send, addLog]);

  // サーバーの値で上書きする: 保存済みにしてから、サーバーの値で差し替える。
  const acceptServerValues = useCallback(
    (cells: { id: string; column: string }[]) => {
      const grid = gridRef.current;
      if (!grid || cells.length === 0) return;
      const want = new Set(cells.map((c) => `${c.id}\u0000${c.column}`));
      grid.markChangesSaved(filterChanges(grid.getChanges(), (id, col) => want.has(`${id}\u0000${col}`)));
      const patches: RowPatch[] = cells.flatMap((c) => {
        const srv = server.rows.get(c.id);
        return srv ? [{ id: c.id, changes: { [c.column]: (srv as Record<string, unknown>)[c.column] } as Partial<StockRow> }] : [];
      });
      applyExternal((prev) => applyPatches(prev, patches));
    },
    [applyExternal],
  );

  const resolveConflicts = useCallback(
    async (choices: ConflictChoice[]) => {
      setConflicts([]);
      const grid = gridRef.current;
      if (!grid) return;
      acceptServerValues(choices.filter((c) => c.choice === 'theirs'));
      const mine = new Set(choices.filter((c) => c.choice === 'mine').map((c) => `${c.id}\u0000${c.column}`));
      if (mine.size === 0) return;
      const changes = filterChanges(grid.getChanges(), (id, col) => mine.has(`${id}\u0000${col}`));
      if (changes.cellCount === 0) return;
      setSaving(true);
      try {
        const res = await send(changes, true);
        setMessage(`自分の値で送り直しました: ${res.saved.reduce((n, s) => n + s.columns.length, 0)} セル`);
      } catch (e) {
        setMessage(`送り直しに失敗しました: ${(e as Error).message}(未保存のまま残しています)`);
      } finally {
        setSaving(false);
      }
    },
    [acceptServerValues, send],
  );

  const columns = useMemo<GridColumn<StockRow>[]>(
    () => [
      { key: 'warehouse', title: '倉庫', width: 120, rowGroup: grouped, editable: false, filterType: 'set' },
      { key: 'sku', title: '品番', width: 100, pinned: 'left', editable: false, filterType: 'text', aggFunc: 'count' },
      { key: 'name', title: '品名', width: 200, editable: false, filterType: 'text' },
      { key: 'category', title: '分類', width: 90, editable: false, filterType: 'set' },
      { key: 'location', title: '棚番', width: 90 },
      {
        key: 'bookQty',
        title: '帳簿数',
        width: 90,
        align: 'right',
        editable: false,
        aggFunc: 'sum',
        filterType: 'number',
        valueFormatter: qty,
      },
      {
        key: 'countQty',
        title: '実棚数',
        width: 90,
        align: 'right',
        editor: { type: 'number', min: 0, integer: true },
        aggFunc: 'sum',
        filterType: 'number',
        valueFormatter: qty,
      },
      {
        key: 'diff',
        title: '差異',
        width: 80,
        align: 'right',
        editable: false,
        getValue: (r) => (r.countQty == null ? null : r.countQty - r.bookQty),
        aggFunc: 'sum',
        valueFormatter: qty,
        cellClassName: ({ value }) => (typeof value === 'number' && value < 0 ? 'diff-minus' : undefined),
      },
      {
        key: 'counter',
        title: '担当',
        width: 90,
        editor: { type: 'select', options: COUNTERS.map((c) => ({ value: c, label: c })) },
        filterType: 'set',
      },
      { key: 'checked', title: '確認', width: 60, editor: { type: 'checkbox' } },
      { key: 'note', title: 'メモ', width: 220 },
      { key: 'updatedBy', title: '最終更新', width: 130, editable: false },
    ],
    [grouped],
  );

  const pinnedTopRows = useMemo<StockRow[]>(
    () => [
      {
        id: 'pinned-prev',
        warehouse: '',
        sku: '',
        name: '前回の棚卸し(2026年6月)',
        category: '',
        location: '',
        bookQty: 1248730,
        countQty: 1247911,
        counter: '',
        checked: false,
        note: '',
        updatedBy: '',
      },
    ],
    [],
  );

  const getContextMenuItems = useCallback(
    (p: GridContextMenuParams<StockRow>): GridContextMenuItem[] => {
      const items: GridContextMenuItem[] = [...(p.revertItems ?? [])];
      const t = p.target;
      if (t.type === 'cell' && p.revertItems && p.revertItems.length > 0) {
        const id = String(t.rowKey);
        const col = t.column.key;
        const srv = server.rows.get(id);
        if (srv && col in srv) {
          items.push({
            id: 'use-server',
            label: `サーバーの値にする(${String((srv as Record<string, unknown>)[col] ?? '空')})`,
            onSelect: () => acceptServerValues([{ id, column: col }]),
          });
        }
      }
      if (items.length > 0) items.push({ kind: 'separator', id: 'sep' });
      if (t.type === 'cell') {
        const id = String(t.rowKey);
        items.push({
          id: 'copy-sku',
          label: '品番をコピー',
          onSelect: () => void navigator.clipboard.writeText((t.row as StockRow | undefined)?.sku ?? id),
        });
      }
      items.push({ id: 'save', label: '保存', disabled: unsaved.rowCount === 0, onSelect: () => void save() });
      return items;
    },
    [acceptServerValues, save, unsaved.rowCount],
  );

  // 試験用: 直した行を N 行作る(グリッドの変更として applyRows で)
  const seedEdits = (n: number) => {
    const grid = gridRef.current;
    if (!grid) return;
    const t0 = performance.now();
    grid.applyRows((prev) => prev.map((r, i) => (i < n ? { ...r, countQty: r.bookQty + 1 } : r)));
    addLog(`試験: ${n} 行を直した(${(performance.now() - t0).toFixed(1)}ms)`);
  };

  const measure = () => {
    const grid = gridRef.current;
    if (!grid) return;
    const times: number[] = [];
    let count = 0;
    for (let i = 0; i < 5; i++) {
      const t0 = performance.now();
      const c = grid.getChanges();
      times.push(performance.now() - t0);
      count = c.rowCount;
    }
    const s = `getChanges ${count} 行: ${times.map((t) => t.toFixed(1)).join(' / ')} ms`;
    setLastMeasure(s);
    addLog(s);
  };

  return (
    <div className="app">
      <header className="toolbar">
        <h1>棚卸し — 実棚数の入力</h1>
        <button type="button" className="primary" disabled={unsaved.rowCount === 0 || saving} onClick={() => void save()}>
          {saving ? '保存中…' : `保存(${unsaved.rowCount} 行)`}
        </button>
        <button
          type="button"
          disabled={unsaved.rowCount === 0}
          onClick={() => {
            if (confirm('未保存の変更をすべて取り消しますか?')) gridRef.current?.revertChanges();
          }}
        >
          すべて取り消す
        </button>
        <button type="button" onClick={() => gridRef.current?.undo()}>
          元に戻す
        </button>
        <button type="button" onClick={() => gridRef.current?.redo()}>
          やり直す
        </button>
        <span className="sep" />
        <label>
          <input type="checkbox" checked={live} onChange={(e) => setLive(e.target.checked)} /> ほかの人の更新を受ける
        </label>
        <label>
          入れ方{' '}
          <select value={mode} onChange={(e) => setMode(e.target.value as UpdateMode)}>
            <option value="applyRows">applyRows(undoable: false)</option>
            <option value="setRows">setRows</option>
          </select>
        </label>
        <label>
          <input type="checkbox" checked={overlay} onChange={(e) => setOverlay(e.target.checked)} /> 未保存の列は自分の値を残す
        </label>
        <label>
          <input type="checkbox" checked={grouped} onChange={(e) => setGrouped(e.target.checked)} /> 倉庫でまとめる
        </label>
      </header>
      <div className="toolbar small">
        <span className="status" data-testid="status">
          未保存 {unsaved.rowCount} 行・{unsaved.cellCount} セル {message && `— ${message}`}
        </span>
        <span className="sep" />
        <button type="button" onClick={() => server.tick()}>
          更新を 1 回受ける
        </button>
        <button type="button" onClick={() => server.insertRow(0)}>
          外から行を足す
        </button>
        <button type="button" onClick={() => seedEdits(1000)}>
          1,000 行を直す
        </button>
        <button type="button" onClick={() => seedEdits(10000)}>
          10,000 行を直す
        </button>
        <button type="button" onClick={measure}>
          getChanges を測る
        </button>
        <span data-testid="measure">{lastMeasure}</span>
      </div>
      <div className="grid-wrap">
        <SpreadsheetGrid
          ref={gridRef}
          rows={rows}
          onRowsChange={setRows}
          rowKeyGetter={(row) => row.id}
          columns={columns}
          trackChanges={TRACK}
          onChangesChange={setUnsaved}
          totalRow
          pinnedTopRows={pinnedTopRows}
          enableContextMenu
          getContextMenuItems={getContextMenuItems}
          enableColumnFilter
          enableGlobalFilter
          fillHandle
          height="100%"
        />
      </div>
      <aside className="log">
        {log.map((l, i) => (
          <div key={i}>{l}</div>
        ))}
      </aside>
      {conflicts.length > 0 && (
        <ConflictDialog
          conflicts={conflicts}
          rows={rows}
          onResolve={(c) => void resolveConflicts(c)}
          onLater={() => setConflicts([])}
        />
      )}
    </div>
  );
}
