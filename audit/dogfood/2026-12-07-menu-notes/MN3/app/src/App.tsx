import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  SpreadsheetGrid,
  numberFormatter,
  type GridCellNote,
  type GridCellNoteChange,
  type GridColumn,
  type GridContextMenuParams,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid';
import { ACCOUNTS, DEPTS, PEOPLE, STATUSES, fetchNotes, fetchRows, saveNote, saveRows, serverConfig, type Txn } from './data';

const yen = numberFormatter();
const toOptions = (list: string[]) => list.map((v) => ({ value: v, label: v }));
const rowKeyGetter = (row: Txn) => row.id;
const getParentKey = (row: Txn) => row.parentId;

type Toggles = {
  pagination: boolean;
  rowGroup: boolean;
  tree: boolean;
  newRow: boolean;
  span: boolean;
  headerFilters: boolean;
  track: boolean;
  diff: boolean;
  pinned: boolean;
  readOnly: boolean;
  loading: boolean;
  customItems: boolean;
};

const TOGGLE_LABELS: Record<keyof Toggles, string> = {
  pagination: 'ページ送り',
  rowGroup: '部門でグループ',
  tree: 'ツリー(伝票と明細)',
  newRow: '入力行',
  span: 'セルの結合(日付・部門)',
  headerFilters: '見出しのフィルター欄',
  track: '変更の追跡',
  diff: '差分の表示',
  pinned: '固定行と合計行',
  readOnly: '読み取り専用',
  loading: '読み込み中',
  customItems: '自分の項目も出す',
};

function readInitialToggles(): Toggles {
  const q = new URLSearchParams(location.search);
  const on = (k: string) => q.get(k) === '1';
  return {
    pagination: on('pagination'),
    rowGroup: on('rowGroup'),
    tree: on('tree'),
    newRow: on('newRow'),
    span: on('span'),
    headerFilters: on('headerFilters'),
    track: on('track'),
    diff: on('diff'),
    pinned: on('pinned'),
    readOnly: on('readOnly'),
    loading: on('loading'),
    customItems: on('customItems'),
  };
}

const PAGE_SCROLL = new URLSearchParams(location.search).get('pageScroll') === '1';
const PLAIN_MENU = new URLSearchParams(location.search).get('plain') === '1';
const ROW_COUNT = Number(new URLSearchParams(location.search).get('rows') ?? 200000);
if (new URLSearchParams(location.search).has('failRate')) {
  serverConfig.failRate = Number(new URLSearchParams(location.search).get('failRate'));
}

type Toast = { id: number; text: string; tone: 'error' | 'ok' };

declare global {
  interface Window {
    __mn3: {
      grid: () => SpreadsheetGridHandle<Txn> | null;
      rows: () => Txn[];
      notes: () => readonly GridCellNote[];
      rowsChanges: { at: number; length: number; ms: number }[];
      noteChanges: { next: GridCellNote[]; change: GridCellNoteChange }[];
      menuOpens: { target: unknown; defaultItems: unknown }[];
      setToggle: (k: keyof Toggles, v: boolean) => void;
      lastRowsChangeAt: number;
    };
  }
}

const log = {
  rowsChanges: [] as { at: number; length: number; ms: number }[],
  noteChanges: [] as { next: GridCellNote[]; change: GridCellNoteChange }[],
  menuOpens: [] as { target: unknown; defaultItems: unknown }[],
};

export function App() {
  const gridRef = useRef<SpreadsheetGridHandle<Txn>>(null);
  const [rows, setRows] = useState<Txn[]>([]);
  const [baseline, setBaseline] = useState<Txn[] | null>(null);
  const [fetching, setFetching] = useState(true);
  const [notes, setNotes] = useState<GridCellNote[]>([]);
  const [toggles, setToggles] = useState<Toggles>(readInitialToggles);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [lastNoteChange, setLastNoteChange] = useState<GridCellNoteChange | null>(null);
  const rowsRef = useRef<Txn[]>(rows);
  const notesRef = useRef<GridCellNote[]>(notes);
  rowsRef.current = rows;
  notesRef.current = notes;

  const toast = useCallback((text: string, tone: Toast['tone'] = 'error') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, text, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4000);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setFetching(true);
    void fetchRows(ROW_COUNT).then((r) => {
      if (cancelled) return;
      setRows(r);
      setBaseline(r);
      setFetching(false);
    });
    const loadNotes = (attempt: number) => {
      fetchNotes()
        .then((n) => !cancelled && setNotes(n))
        .catch((e: Error) => {
          if (cancelled) return;
          if (attempt < 3) loadNotes(attempt + 1);
          else toast(e.message);
        });
    };
    loadNotes(1);
    return () => {
      cancelled = true;
    };
  }, [toast]);

  useEffect(() => {
    window.__mn3 = {
      grid: () => gridRef.current,
      rows: () => rowsRef.current,
      notes: () => notesRef.current,
      rowsChanges: log.rowsChanges,
      noteChanges: log.noteChanges,
      menuOpens: log.menuOpens,
      setToggle: (k, v) => setToggles((t) => ({ ...t, [k]: v })),
      lastRowsChangeAt: 0,
    };
  }, []);

  const handleRowsChange = useCallback((next: Txn[]) => {
    const t0 = performance.now();
    setRows(next);
    log.rowsChanges.push({ at: Date.now(), length: next.length, ms: performance.now() - t0 });
    window.__mn3.lastRowsChangeAt = performance.now();
  }, []);

  // メモ: 楽観的に反映してサーバーへ。失敗したらこの変更だけ戻す
  const handleNotesChange = useCallback(
    (next: GridCellNote[], change: GridCellNoteChange) => {
      log.noteChanges.push({ next, change });
      setNotes(next);
      setLastNoteChange(change);
      saveNote(change).catch((e: Error) => {
        setNotes((current) => {
          const same = (n: GridCellNote) => n.rowKey === change.rowKey && n.columnKey === change.columnKey;
          const now = current.find(same);
          // 失敗した変更の後にもう一度書かれていたら、新しい方を残す
          if (change.note ? now !== change.note : now !== undefined) return current;
          const rest = current.filter((n) => !same(n));
          return change.previous ? [...rest, change.previous] : rest;
        });
        toast(`${e.message}。メモを元に戻しました`);
      });
    },
    [toast],
  );

  const columns = useMemo<GridColumn<Txn>[]>(
    () => [
      {
        key: 'date',
        title: '日付',
        width: 116,
        pinned: 'left',
        editor: { type: 'date' },
        filterType: 'date',
        spanRows: toggles.span || undefined,
      },
      {
        key: 'dept',
        title: '部門',
        width: 100,
        editor: { type: 'select', options: toOptions(DEPTS) },
        filterType: 'select',
        rowGroup: toggles.rowGroup || undefined,
        spanRows: toggles.span || undefined,
      },
      { key: 'account', title: '勘定科目', width: 120, editor: { type: 'select', options: toOptions(ACCOUNTS) }, filterType: 'set' },
      { key: 'memo', title: '摘要', width: 220, filterType: 'text' },
      {
        key: 'amount',
        title: '金額',
        width: 120,
        align: 'right',
        editor: { type: 'number', min: 0 },
        filterType: 'number',
        valueFormatter: yen,
        aggFunc: 'sum',
        cellNote: ({ value }) => (typeof value === 'number' && value >= 190000 ? '高額の取引(部長の承認が必要)' : undefined),
      },
      { key: 'person', title: '担当', width: 120, editor: { type: 'select', options: toOptions(PEOPLE) }, filterType: 'set' },
      {
        key: 'status',
        title: '状態',
        width: 96,
        pinned: 'right',
        editor: { type: 'select', options: toOptions(STATUSES) },
        filterType: 'select',
      },
    ],
    [toggles.span, toggles.rowGroup],
  );

  const createRow = useCallback(
    (): Txn => ({
      id: `N${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`,
      parentId: null,
      date: new Date().toISOString().slice(0, 10),
      dept: '',
      account: '',
      memo: '',
      amount: null,
      person: '',
      status: '未承認',
    }),
    [],
  );

  const getContextMenuItems = useCallback(
    (params: GridContextMenuParams<Txn>) => {
      log.menuOpens.push({ target: { type: params.target.type, rowKey: params.target.rowKey, rowIndex: params.target.rowIndex }, defaultItems: params.defaultItems });
      if (!toggles.customItems) return params.defaultItems ?? [];
      const rowKey = params.target.rowKey;
      return [
        ...(params.defaultItems ?? []),
        'separator' as const,
        { label: '仕訳の詳細を開く', shortcut: 'Enter', onSelect: () => toast(`仕訳 ${String(rowKey)} の詳細(ダミー)`, 'ok') },
        {
          label: 'この行を複製',
          disabled: toggles.readOnly || toggles.tree,
          onSelect: () =>
            setRows((prev) => {
              const i = prev.findIndex((r) => r.id === rowKey);
              if (i < 0) return prev;
              const copy = { ...prev[i]!, id: createRow().id };
              return [...prev.slice(0, i + 1), copy, ...prev.slice(i + 1)];
            }),
        },
      ];
    },
    [toggles.customItems, toggles.readOnly, toggles.tree, toast, createRow],
  );

  const pinnedTop = useMemo<Txn[]>(
    () => [{ id: 'budget', parentId: null, date: '', dept: '', account: '', memo: '今月の予算', amount: 5000000000, person: '', status: '' }],
    [],
  );

  const save = async () => {
    const grid = gridRef.current;
    if (!grid) return;
    const changes = grid.getChanges();
    try {
      await saveRows(changes.rows.length);
      grid.markChangesSaved(changes);
      toast(`${changes.rows.length} 行を保存しました`, 'ok');
    } catch (e) {
      toast((e as Error).message);
    }
  };

  const exportNotes = () => {
    const data = gridRef.current?.getExportData({ includeNotes: true, scope: 'view' });
    console.log('export notes', data?.notes);
    toast(`メモ ${data?.notes?.length ?? 0} 件を書き出しました`, 'ok');
  };

  return (
    <div className={`flex flex-col gap-2 bg-slate-50 p-3 text-slate-900 ${PAGE_SCROLL ? 'min-h-[2400px]' : 'h-screen'}`}>
      <header className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <h1 className="text-lg font-bold">取引明細</h1>
        <span className="text-sm text-slate-500">{rows.length.toLocaleString()} 件</span>
        <button type="button" className="rounded bg-blue-600 px-3 py-1 text-sm text-white" onClick={() => void save()}>
          変更を保存
        </button>
        <button type="button" className="rounded border border-slate-300 px-3 py-1 text-sm" onClick={exportNotes}>
          メモを書き出す
        </button>
        <button type="button" className="rounded border border-slate-300 px-3 py-1 text-sm" onClick={() => gridRef.current?.openCellNote()}>
          メモを書く
        </button>
      </header>
      <fieldset className="flex flex-wrap gap-x-3 gap-y-1 text-sm" aria-label="表示の切り替え">
        {(Object.keys(TOGGLE_LABELS) as (keyof Toggles)[]).map((k) => (
          <label key={k} className="flex items-center gap-1">
            <input type="checkbox" data-toggle={k} checked={toggles[k]} onChange={(e) => setToggles((t) => ({ ...t, [k]: e.target.checked }))} />
            {TOGGLE_LABELS[k]}
          </label>
        ))}
      </fieldset>
      <div className={PAGE_SCROLL ? 'mt-[300px] h-[420px]' : 'min-h-0 flex-1'}>
        <SpreadsheetGrid<Txn>
          ref={gridRef}
          ariaLabel="取引明細"
          height="100%"
          rows={rows}
          onRowsChange={handleRowsChange}
          columns={columns}
          rowKeyGetter={rowKeyGetter}
          createRow={createRow}
          enableContextMenu="standard"
          getContextMenuItems={PLAIN_MENU ? undefined : getContextMenuItems}
          cellNotes={notes}
          onCellNotesChange={handleNotesChange}
          pagination={toggles.pagination ? { pageSize: 100 } : undefined}
          treeData={toggles.tree ? { getParentKey, column: 'memo' } : undefined}
          newRow={toggles.newRow}
          headerFilters={toggles.headerFilters}
          trackChanges={toggles.diff && baseline ? { baseline, showRemoved: true } : toggles.track}
          pinnedTopRows={toggles.pinned ? pinnedTop : undefined}
          totalRow={toggles.pinned}
          readOnly={toggles.readOnly}
          loading={fetching || toggles.loading}
        />
      </div>
      <footer className="text-xs text-slate-600" aria-live="polite">
        最後のメモの変更: {lastNoteChange ? `${lastNoteChange.type} ${String(lastNoteChange.rowKey)} / ${lastNoteChange.columnKey}` : 'なし'}
      </footer>
      <div className="fixed right-4 bottom-4 flex flex-col gap-2">
        {toasts.map((t) => (
          <div key={t.id} role="status" className={`rounded px-3 py-2 text-sm shadow ${t.tone === 'error' ? 'bg-red-600 text-white' : 'bg-emerald-600 text-white'}`}>
            {t.text}
          </div>
        ))}
      </div>
    </div>
  );
}
