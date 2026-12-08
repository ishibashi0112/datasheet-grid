'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  numberFormatter,
  type createSpreadsheetGrid,
  type GridCellNote,
  type GridCellNoteChange,
  type GridColumn,
  type GridContextMenuItem,
  type GridContextMenuItemName,
  type GridContextMenuParams,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid/lite';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';
import type { Order, OrderStatus, Region } from './data';
import { loadLocalNotes, saveNoteChange } from './notes-store';

type GridComponent = ReturnType<typeof createSpreadsheetGrid>;

const REGION_OPTIONS: { value: Region; label: string }[] = [
  { value: 'na', label: 'North America' },
  { value: 'emea', label: 'EMEA' },
  { value: 'apac', label: 'APAC' },
  { value: 'jp', label: 'Japan' },
  { value: 'latam', label: 'LATAM' },
];
const STATUS_OPTIONS: { value: OrderStatus; label: string }[] = [
  { value: 'pending', label: 'Pending' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'shipped', label: 'Shipped' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'cancelled', label: 'Cancelled' },
];

const regionLabel = new Map<string, string>(REGION_OPTIONS.map((o) => [o.value, o.label]));
const statusLabel = new Map<string, string>(STATUS_OPTIONS.map((o) => [o.value, o.label]));

const usd = numberFormatter({ minimumFractionDigits: 2, maximumFractionDigits: 2 });

const columns: GridColumn<Order>[] = [
  { key: 'orderNo', title: 'Order no.', width: 150, pinned: 'left', readOnly: true, filterType: 'text' },
  { key: 'customer', title: 'Customer', width: 240, filterType: 'textSet' },
  {
    key: 'region',
    title: 'Region',
    width: 140,
    editor: { type: 'select', options: REGION_OPTIONS, clipboard: 'label' },
    valueFormatter: ({ value }) => regionLabel.get(String(value)) ?? String(value ?? ''),
    filterType: 'select',
  },
  {
    key: 'amount',
    title: 'Amount (USD)',
    width: 140,
    align: 'right',
    editor: { type: 'number', min: 0 },
    valueFormatter: (p) => (p.value == null || p.value === '' ? '' : `$${usd(p)}`),
    filterType: 'number',
    cellNote: ({ value }) => (typeof value === 'number' && value > 75000 ? 'Needs approval (over $75,000)' : undefined),
  },
  { key: 'orderedAt', title: 'Ordered at', width: 130, editor: { type: 'date' }, filterType: 'date' },
  {
    key: 'status',
    title: 'Status',
    width: 130,
    editor: { type: 'select', options: STATUS_OPTIONS, clipboard: 'label' },
    valueFormatter: ({ value }) => statusLabel.get(String(value)) ?? String(value ?? ''),
    filterType: 'select',
  },
  { key: 'note', title: 'Note', width: 260, filterType: 'text' },
];

let seq = 0;
const newOrder = (): Order => {
  seq += 1;
  return {
    id: `new-${Date.now().toString(36)}-${seq}`,
    orderNo: `SO-NEW-${String(seq).padStart(3, '0')}`,
    customer: '',
    region: null,
    amount: null,
    orderedAt: null,
    status: 'pending',
    note: '',
  };
};

declare global {
  interface Window {
    __mn2?: {
      rowsChanges: { at: number; length: number; ids: string[] }[];
      notesChanges: { next: GridCellNote[]; change: GridCellNoteChange }[];
      ownItems: string[];
      handle: () => SpreadsheetGridHandle<Order> | null;
      rows: () => Order[];
      notes: () => GridCellNote[];
      toasts: string[];
    };
  }
}

export type OrdersAppProps = {
  Grid: GridComponent;
  initialRows: Order[];
  initialNotes: GridCellNote[];
  /** what the page wants to demo; the grid itself is fixed per route */
  variant: string;
  withMenu?: boolean;
  withNotes?: boolean;
};

export function OrdersApp({ Grid, initialRows, initialNotes, variant, withMenu = true, withNotes = true }: OrdersAppProps) {
  const [rows, setRows] = useState<Order[]>(initialRows);
  const [notes, setNotes] = useState<GridCellNote[]>(initialNotes);
  const [toasts, setToasts] = useState<{ id: number; text: string }[]>([]);
  const [lastChange, setLastChange] = useState<GridCellNoteChange | null>(null);
  const [exported, setExported] = useState<string>('');
  const gridRef = useRef<SpreadsheetGridHandle<Order>>(null);
  const rowsRef = useRef(rows);
  const notesRef = useRef(notes);
  useEffect(() => {
    rowsRef.current = rows;
    notesRef.current = notes;
  });

  // merge the user's own notes saved in localStorage after hydration
  useEffect(() => {
    const local = loadLocalNotes();
    if (local.length === 0) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNotes((prev) => {
      const keyOf = (n: GridCellNote) => `${n.rowKey}\u0000${n.columnKey}`;
      const map = new Map(prev.map((n) => [keyOf(n), n]));
      for (const n of local) if (!map.get(keyOf(n))?.readOnly) map.set(keyOf(n), n);
      return [...map.values()];
    });
  }, []);

  useEffect(() => {
    window.__mn2 = {
      rowsChanges: window.__mn2?.rowsChanges ?? [],
      notesChanges: window.__mn2?.notesChanges ?? [],
      ownItems: window.__mn2?.ownItems ?? [],
      toasts: window.__mn2?.toasts ?? [],
      handle: () => gridRef.current,
      rows: () => rowsRef.current,
      notes: () => notesRef.current,
    };
  }, []);

  const toast = useCallback((text: string) => {
    const id = Date.now() + Math.random();
    window.__mn2?.toasts.push(text);
    setToasts((t) => [...t, { id, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4000);
  }, []);

  const onRowsChange = useCallback((next: Order[]) => {
    window.__mn2?.rowsChanges.push({ at: Date.now(), length: next.length, ids: next.map((r) => r.id) });
    setRows(next);
  }, []);

  const onCellNotesChange = useCallback(
    (next: GridCellNote[], change: GridCellNoteChange) => {
      window.__mn2?.notesChanges.push({ next, change });
      setNotes(next);
      setLastChange(change);
      saveNoteChange(change).catch((err: unknown) => {
        // roll back just this cell's note
        setNotes((cur) => {
          const rest = cur.filter((n) => !(n.rowKey === change.rowKey && n.columnKey === change.columnKey));
          return change.previous ? [...rest, change.previous] : rest;
        });
        toast(`Couldn't save the note on ${String(change.rowKey)} / ${change.columnKey}: ${(err as Error).message}`);
      });
    },
    [toast],
  );

  const isMac = typeof navigator !== 'undefined' && /Mac/i.test(navigator.platform);

  const getContextMenuItems = useCallback(
    (params: GridContextMenuParams<Order>): (GridContextMenuItem | GridContextMenuItemName)[] => {
      const row = params.target.row;
      const own: GridContextMenuItem[] = [
        { kind: 'label', label: `Order ${row.orderNo}` },
        {
          id: 'copy-link',
          label: 'Copy order link',
          shortcut: isMac ? '⌘L' : 'Ctrl+L',
          onSelect: () => {
            window.__mn2?.ownItems.push(`copy-link:${row.id}`);
            void navigator.clipboard?.writeText(`${location.origin}/orders/${row.id}`);
          },
        },
        {
          id: 'duplicate',
          label: 'Duplicate order',
          onSelect: () => {
            window.__mn2?.ownItems.push(`duplicate:${row.id}`);
            setRows((cur) => {
              const i = cur.findIndex((r) => r.id === row.id);
              const copy = { ...row, ...newOrder(), customer: row.customer, region: row.region, amount: row.amount };
              return [...cur.slice(0, i + 1), copy, ...cur.slice(i + 1)];
            });
          },
        },
        {
          id: 'cancel',
          label: 'Cancel order',
          danger: true,
          disabled: row.status === 'cancelled',
          onSelect: () => {
            window.__mn2?.ownItems.push(`cancel:${row.id}`);
            setRows((cur) => cur.map((r) => (r.id === row.id ? { ...r, status: 'cancelled' } : r)));
          },
        },
      ];
      return [...(params.defaultItems ?? []), 'separator', ...own];
    },
    [isMac],
  );

  const [dark, setDark] = useState(false);
  const [flags, setFlags] = useState({ roNotes: false, readOnly: false });
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFlags({ roNotes: q.has('ro'), readOnly: q.has('readonly') });
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
  }, [dark]);

  const userNotes = useMemo(() => notes.filter((n) => !n.readOnly).length, [notes]);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 p-3 sm:p-6">
      <header className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-xl font-semibold">Orders</h1>
        <span className="text-sm text-muted-foreground" data-testid="counts">
          {rows.length.toLocaleString('en-US')} orders · {notes.length} notes ({userNotes} yours) · {variant}
        </span>
        <button
          type="button"
          className="rounded-md border border-border px-3 py-1.5 text-sm hover:bg-accent"
          onClick={() => setDark((d) => !d)}
          data-testid="dark"
        >
          {dark ? 'Light' : 'Dark'}
        </button>
        <button
          type="button"
          className="rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground"
          data-testid="export"
          onClick={() => {
            const data = gridRef.current?.getExportData({ includeNotes: true });
            setExported(JSON.stringify(data?.notes ?? null));
          }}
        >
          Export notes
        </button>
        <button
          type="button"
          className="rounded-md border border-border px-3 py-1.5 text-sm"
          data-testid="open-note"
          onClick={() => {
            const ok = gridRef.current?.openCellNote();
            if (!ok) toast('Select a cell first');
          }}
        >
          Note…
        </button>
      </header>
      <div className="h-[560px] min-h-0 max-h-[calc(100dvh-160px)]">
        <Grid<Order>
          ref={gridRef}
          ariaLabel="Orders"
          theme="class"
          height="100%"
          rows={rows}
          onRowsChange={onRowsChange}
          columns={columns}
          rowKeyGetter={(row) => row.id}
          createRow={newOrder}
          localeText={localeTextEn}
          globalFilterMatch="both"
          enableContextMenu={withMenu ? 'standard' : false}
          getContextMenuItems={withMenu ? getContextMenuItems : undefined}
          cellNotes={withNotes ? notes : undefined}
          onCellNotesChange={withNotes && !flags.roNotes ? onCellNotesChange : undefined}
          readOnly={flags.readOnly}
        />
      </div>
      <section className="text-xs text-muted-foreground">
        <div data-testid="last-change">Last note change: {lastChange ? JSON.stringify(lastChange) : '—'}</div>
        <div data-testid="exported" className="break-all">{exported}</div>
      </section>
      <div className="pointer-events-none fixed bottom-4 right-4 flex flex-col gap-2" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} role="status" className="rounded-md bg-destructive px-3 py-2 text-sm text-white shadow">
            {t.text}
          </div>
        ))}
      </div>
    </div>
  );
}
