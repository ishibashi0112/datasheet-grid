// ファイルブラウザ。200,000 行のフォルダとファイルを treeData で木にする。
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import {
  SpreadsheetGrid,
  type GridCellRef,
  type GridColumn,
  type GridTreeDataOptions,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid';
import { OWNERS, createArrival, formatBytes, formatDateTime, generateEntries, type Entry } from './data';
import { fileApi } from './fakeServer';

const params = new URLSearchParams(location.search);
const FLAT = params.get('flat') === '1';
const STABLE = params.get('stable') === '1';
const ICON_MODE = params.get('icon') ?? 'tree'; // 'tree' = ctx.tree で分ける / 'kind' = 行の kind で分ける
const COUNT = Number(params.get('n') ?? '200000');
const ARRIVE_DEFAULT = params.get('arrive') !== '0';
const OPEN_DEPTH = params.get('depth');
const REVEAL_MODE = params.get('reveal') ?? 'sync';
const FOLLOW = params.get('follow') === 'row' ? 'row' : undefined;
const ARRIVE_TO = params.get('arriveTo');
const NO_AGG = params.get('noagg') === '1';
const MAX_FN = params.get('aggmax') === 'fn';

const t0 = performance.now();
const generated = generateEntries(COUNT);
const genMs = performance.now() - t0;

declare global {
  interface Window {
    __t2: {
      genMs: number;
      arrivals: number[];
      grid: () => SpreadsheetGridHandle<Entry> | null;
      rows: () => Entry[];
      deepFileId: string;
      bigFolderIds: string[];
      treeOpenEvents: { rowKey: string | number; open: boolean }[];
      stateChanges: number;
      flat: boolean;
    };
  }
}

let latestRows: Entry[] = generated.rows;
let gridHandle: SpreadsheetGridHandle<Entry> | null = null;
window.__t2 = {
  genMs,
  arrivals: [],
  grid: () => gridHandle,
  rows: () => latestRows,
  deepFileId: generated.deepFileId,
  bigFolderIds: generated.bigFolderIds,
  treeOpenEvents: [],
  stateChanges: 0,
  flat: FLAT,
};

// 大きなデータの注意(ドキュメント)どおり、rowKeyGetter はコンポーネントの外に。
const rowKeyGetter = (row: Entry) => row.id;

const stableTreeData: GridTreeDataOptions<Entry> = {
  getParentKey: (row) => row.parentId,
  column: 'name',
  defaultOpenDepth: OPEN_DEPTH === null ? 1 : OPEN_DEPTH === 'all' ? 'all' : Number(OPEN_DEPTH),
};

const iconFor = (ext: string) => {
  switch (ext) {
    case 'jpg':
    case 'png':
      return { color: 'text-emerald-600', label: '画像' };
    case 'mp4':
      return { color: 'text-fuchsia-600', label: '動画' };
    case 'pdf':
      return { color: 'text-red-600', label: 'PDF' };
    case 'xlsx':
    case 'csv':
      return { color: 'text-green-700', label: '表' };
    case 'docx':
    case 'md':
    case 'txt':
      return { color: 'text-blue-600', label: '文書' };
    case 'log':
      return { color: 'text-slate-500', label: 'ログ' };
    default:
      return { color: 'text-slate-600', label: 'ファイル' };
  }
};

function FolderIcon({ open }: { open: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="size-4 shrink-0 text-amber-500" fill="currentColor" aria-hidden="true">
      {open ? (
        <path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v1H7.5a2 2 0 0 0-1.9 1.4L3 18V6Zm1.3 14 2.9-8.6A1 1 0 0 1 8.1 11H22l-3 9H4.3Z" />
      ) : (
        <path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6Z" />
      )}
    </svg>
  );
}

function FileIcon({ ext }: { ext: string }) {
  const { color, label } = iconFor(ext);
  return (
    <svg viewBox="0 0 24 24" className={`size-4 shrink-0 ${color}`} fill="none" stroke="currentColor" strokeWidth="2" aria-label={label}>
      <path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8l-5-5Z" />
      <path d="M14 3v5h5" />
    </svg>
  );
}

const columns: GridColumn<Entry>[] = [
  {
    key: 'name',
    title: '名前',
    width: 340,
    filterType: 'text',
    renderCell: ({ row, value, tree }) => {
      const isFolder = ICON_MODE === 'tree' && !FLAT ? !!tree?.hasChildren : row.kind === 'folder';
      return (
        <span className="flex min-w-0 items-center gap-1.5" data-testid="name-cell">
          {isFolder ? <FolderIcon open={!!tree?.open} /> : <FileIcon ext={row.ext} />}
          <span className={`truncate ${isFolder ? 'font-medium' : ''}`}>{String(value ?? '')}</span>
        </span>
      );
    },
  },
  {
    key: 'size',
    title: 'サイズ',
    width: 110,
    align: 'right',
    aggFunc: NO_AGG ? undefined : 'sum',
    editable: false,
    filterType: 'number',
    valueFormatter: ({ value }) => formatBytes(value),
  },
  { key: 'type', title: '種類', width: 120, editable: false, filterType: 'set' },
  {
    key: 'modifiedAt',
    title: '更新日時',
    width: 170,
    aggFunc: NO_AGG
      ? undefined
      : MAX_FN
        ? ({ values }) => values.reduce<number | null>((m, v) => (typeof v === 'number' && (m === null || v > m) ? v : m), null)
        : 'max',
    editable: false,
    valueFormatter: ({ value }) => formatDateTime(value),
  },
  {
    key: 'owner',
    title: '所有者',
    width: 110,
    filterType: 'set',
    editor: { type: 'select', options: OWNERS.map((o) => ({ value: o, label: o })) },
  },
];

type Toast = { id: number; text: string; tone: 'ok' | 'error' };

// 行の索引(親をたどってパスを作る)。rows の参照ごとに作り直す。
const indexCache = new WeakMap<Entry[], { byId: Map<string, Entry>; children: Map<string | null, Entry[]> }>();
const indexOf = (rows: Entry[]) => {
  let index = indexCache.get(rows);
  if (!index) {
    const byId = new Map<string, Entry>();
    const children = new Map<string | null, Entry[]>();
    for (const r of rows) {
      byId.set(r.id, r);
      const list = children.get(r.parentId);
      if (list) list.push(r);
      else children.set(r.parentId, [r]);
    }
    index = { byId, children };
    indexCache.set(rows, index);
  }
  return index;
};
const pathOf = (rows: Entry[], id: string) => {
  const { byId } = indexOf(rows);
  const parts: string[] = [];
  let cur = byId.get(id);
  let guard = 0;
  while (cur && guard++ < 100) {
    parts.unshift(cur.name);
    cur = cur.parentId ? byId.get(cur.parentId) : undefined;
  }
  return parts.join('/');
};
const findByPath = (rows: Entry[], path: string) => {
  const { children } = indexOf(rows);
  let parent: string | null = null;
  let found: Entry | undefined;
  for (const part of path.split('/').filter(Boolean)) {
    found = (children.get(parent) ?? []).find((r) => r.name === part);
    if (!found) return undefined;
    parent = found.id;
  }
  return found;
};
const descendantsOf = (rows: Entry[], id: string) => {
  const { children } = indexOf(rows);
  const out = new Set<string>([id]);
  const stack = [id];
  while (stack.length) {
    const cur = stack.pop()!;
    for (const c of children.get(cur) ?? []) {
      out.add(c.id);
      stack.push(c.id);
    }
  }
  return out;
};

let pendingArrivalAt = 0;

export function App() {
  const [rows, setRows] = useState<Entry[]>(generated.rows);
  const [arrive, setArrive] = useState(ARRIVE_DEFAULT);
  const [active, setActive] = useState<GridCellRef<Entry> | null>(null);
  const [cut, setCut] = useState<string | null>(null);
  const [dark, setDark] = useState(false);
  const [path, setPath] = useState('プロジェクト/開発/2026年度/基盤チーム/リポジトリ/datasheet-grid/packages/core/src/logic/tree/深い階層のテスト.json');
  const [toasts, setToasts] = useState<Toast[]>([]);
  const gridRef = useRef<SpreadsheetGridHandle<Entry>>(null);

  useEffect(() => {
    latestRows = rows;
    if (pendingArrivalAt) {
      const started = pendingArrivalAt;
      pendingArrivalAt = 0;
      requestAnimationFrame(() => setTimeout(() => window.__t2.arrivals.push(performance.now() - started)));
    }
  }, [rows]);
  useEffect(() => {
    gridHandle = gridRef.current;
    (window as unknown as { __addRows: (r: Entry[]) => void }).__addRows = (extra) => setRows((cur) => [...cur, ...extra]);
  });
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
  }, [dark]);

  const toast = useCallback((text: string, tone: Toast['tone'] = 'ok') => {
    const id = Date.now() + Math.random();
    setToasts((list) => [...list, { id, text, tone }]);
    setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), 4000);
  }, []);

  const addArrival = useCallback(() => {
    const big = generated.bigFolderIds[0]!; // カメラロール
    const home = findByPath(latestRows, 'ホーム')?.id ?? big;
    const parentId = ARRIVE_TO === 'home' ? home : ARRIVE_TO === 'camera' ? big : Math.random() < 0.5 ? big : home;
    pendingArrivalAt = performance.now();
    const arrival = createArrival(parentId);
    setRows((current) => [...current, arrival]);
  }, []);

  useEffect(() => {
    if (!arrive) return;
    const timer = setInterval(addArrival, 1000);
    return () => clearInterval(timer);
  }, [arrive, addArrival]);

  // グリッドでの編集(名前・所有者)をサーバーへ送る。失敗したら戻す。
  const handleRowsChange = useCallback(
    (next: Entry[]) => {
      const prev = latestRows;
      setRows(next);
      if (next.length !== prev.length) return;
      const changed: { before: Entry; after: Entry }[] = [];
      for (let i = 0; i < next.length; i++) {
        if (next[i] !== prev[i]) changed.push({ before: prev[i]!, after: next[i]! });
      }
      for (const { before, after } of changed.slice(0, 200)) {
        const patch: Record<string, unknown> = {};
        if (before.name !== after.name) patch.name = after.name;
        if (before.owner !== after.owner) patch.owner = after.owner;
        fileApi.update(after.id, patch).catch((error: Error) => {
          toast(`${before.name}: ${error.message}`, 'error');
          setRows((current) => current.map((r) => (r.id === after.id && r.name === after.name && r.owner === after.owner ? before : r)));
        });
      }
    },
    [toast],
  );

  const activeEntry = active ? indexOf(rows).byId.get(String(active.rowKey)) : undefined;

  const moveHere = () => {
    if (!cut || !activeEntry) return;
    const target = activeEntry.kind === 'folder' ? activeEntry : activeEntry.parentId ? indexOf(rows).byId.get(activeEntry.parentId) : undefined;
    const targetId = target?.id ?? null;
    if (descendantsOf(rows, cut).has(targetId ?? '')) {
      toast('フォルダを自分の中へは移せません', 'error');
      return;
    }
    const moving = indexOf(rows).byId.get(cut);
    if (!moving) return;
    const oldParent = moving.parentId;
    setRows((current) => current.map((r) => (r.id === cut ? { ...r, parentId: targetId } : r)));
    setCut(null);
    fileApi
      .move(cut, targetId)
      .then(() => toast(`「${moving.name}」を「${target?.name ?? '(一番上)'}」へ移しました`))
      .catch((error: Error) => {
        toast(error.message, 'error');
        setRows((current) => current.map((r) => (r.id === moving.id ? { ...r, parentId: oldParent } : r)));
      });
  };

  const removeActive = () => {
    if (!activeEntry) return;
    const ids = descendantsOf(rows, activeEntry.id);
    const removed = rows.filter((r) => ids.has(r.id));
    setRows((current) => current.filter((r) => !ids.has(r.id)));
    fileApi
      .remove([...ids])
      .then(() => toast(`「${activeEntry.name}」(${ids.size.toLocaleString()} 件)を削除しました`))
      .catch((error: Error) => {
        toast(error.message, 'error');
        setRows((current) => [...current, ...removed]);
      });
  };

  // ほかの人がフォルダを消した(サーバーからの知らせ)。今いる行の親フォルダを子ごと消す。
  const remoteDeleteParent = () => {
    const parentId = activeEntry?.parentId;
    if (!parentId) return;
    const ids = descendantsOf(rows, parentId);
    setRows((current) => current.filter((r) => !ids.has(r.id)));
    toast(`ほかの人が「${indexOf(rows).byId.get(parentId)?.name}」を削除しました`);
  };

  const reveal = () => {
    const entry = findByPath(rows, path);
    if (!entry) {
      toast(`見つかりません: ${path}`, 'error');
      return;
    }
    const grid = gridRef.current;
    const select = () => {
      const viewRow = grid?.getViewRowIndex(entry.id) ?? -1;
      const col = grid?.getColIndex('name') ?? -1;
      if (viewRow >= 0 && col >= 0) grid?.selectCell(viewRow, col);
      (window as unknown as { __revealViewRow: number }).__revealViewRow = viewRow;
    };
    if (REVEAL_MODE === 'only') {
      grid?.revealRow(entry.id);
      return;
    }
    if (REVEAL_MODE === 'flushSync') {
      flushSync(() => grid?.revealRow(entry.id));
      select();
    } else if (REVEAL_MODE === 'raf') {
      grid?.revealRow(entry.id);
      requestAnimationFrame(select);
    } else {
      grid?.revealRow(entry.id);
      select();
    }
  };

  const treeData: GridTreeDataOptions<Entry> | undefined = FLAT
    ? undefined
    : STABLE
      ? stableTreeData
      : // ドキュメントの例と同じくその場で書く
        {
          getParentKey: (row) => row.parentId,
          column: 'name',
          defaultOpenDepth: OPEN_DEPTH === null ? 1 : OPEN_DEPTH === 'all' ? 'all' : Number(OPEN_DEPTH),
        };

  const btn = 'rounded-md border border-slate-300 bg-white px-2.5 py-1 text-sm text-slate-800 shadow-sm hover:bg-slate-50 disabled:opacity-40 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100';

  let status: ReactNode = 'セルを選ぶとパスが出ます';
  if (activeEntry) status = pathOf(rows, activeEntry.id);

  return (
    <div className="flex h-full flex-col gap-2 bg-white p-3 text-slate-900 dark:bg-slate-900 dark:text-slate-100">
      <header className="flex flex-wrap items-center gap-2">
        <h1 className="mr-2 text-lg font-bold">ファイル {FLAT ? '(平らな表)' : ''}</h1>
        <button type="button" className={btn} onClick={() => gridRef.current?.expandAllTreeRows()} data-testid="expand-all">
          全部開く
        </button>
        <button type="button" className={btn} onClick={() => gridRef.current?.collapseAllTreeRows()} data-testid="collapse-all">
          全部閉じる
        </button>
        <input
          className="w-96 rounded-md border border-slate-300 px-2 py-1 text-sm dark:border-slate-600 dark:bg-slate-800"
          value={path}
          onChange={(e) => setPath(e.target.value)}
          aria-label="パス"
          data-testid="path"
        />
        <button type="button" className={btn} onClick={reveal} data-testid="reveal">
          パスを表示
        </button>
        <button type="button" className={btn} disabled={!activeEntry} onClick={() => activeEntry && setCut(activeEntry.id)} data-testid="cut">
          切り取り
        </button>
        <button type="button" className={btn} disabled={!cut || !activeEntry} onClick={moveHere} data-testid="move">
          ここへ移動
        </button>
        <button type="button" className={btn} disabled={!activeEntry} onClick={removeActive} data-testid="delete">
          削除
        </button>
        <button type="button" className={btn} disabled={!activeEntry?.parentId} onClick={remoteDeleteParent} data-testid="remote-delete">
          (擬似)親フォルダが消される
        </button>
        <button type="button" className={btn} onClick={addArrival} data-testid="add-one">
          1 件届く
        </button>
        <label className="flex items-center gap-1 text-sm">
          <input type="checkbox" checked={arrive} onChange={(e) => setArrive(e.target.checked)} data-testid="arrive" />
          新着を受け取る(1 秒ごと)
        </label>
        <label className="flex items-center gap-1 text-sm">
          <input type="checkbox" checked={dark} onChange={(e) => setDark(e.target.checked)} data-testid="dark" />
          ダーク
        </label>
      </header>
      <p className="truncate text-xs text-slate-500 dark:text-slate-400" data-testid="status">
        {rows.length.toLocaleString()} 件 / {cut ? `切り取り中: ${pathOf(rows, cut)} / ` : ''}
        {status}
      </p>
      <div className="min-h-0 flex-1">
        <SpreadsheetGrid
          ref={gridRef}
          rows={rows}
          onRowsChange={handleRowsChange}
          columns={columns}
          rowKeyGetter={rowKeyGetter}
          treeData={treeData}
          onTreeRowOpenChange={(p) => window.__t2.treeOpenEvents.push(p)}
          onStateChange={() => {
            window.__t2.stateChanges += 1;
          }}
          onActiveCellChange={setActive}
          onCellDoubleClick={(p) => {
            // フォルダの名前をダブルクリックで開閉(ファイルブラウザの普通の操作)
            if (p.columnKey !== 'name' || p.row.kind !== 'folder') return;
            p.preventDefault();
            const grid = gridRef.current;
            if (!grid) return;
            const closed = new Set((grid.getState().closedTreeRows ?? []).map(String));
            grid.setTreeRowOpen(p.rowKey, closed.has(String(p.rowKey)));
          }}
          activeCellFollows={FOLLOW}
          totalRow={NO_AGG ? undefined : { label: '合計' }}
          find
          theme="class"
          height="100%"
        />
      </div>
      <div className="pointer-events-none fixed right-4 bottom-4 flex flex-col gap-2" data-testid="toasts">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`rounded-md px-3 py-2 text-sm text-white shadow ${t.tone === 'error' ? 'bg-red-600' : 'bg-slate-800'}`}
          >
            {t.text}
          </div>
        ))}
      </div>
    </div>
  );
}
