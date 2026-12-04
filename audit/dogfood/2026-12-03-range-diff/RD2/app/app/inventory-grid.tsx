'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import {
  createSpreadsheetGrid,
  standardFeatures,
  changeTrackingFeature,
  diffViewFeature,
  rangeDecorationsFeature,
  totalRowFeature,
  contextMenuFeature,
  type GridRangeDecoration,
  type SpreadsheetGridHandle,
  type GridChanges,
} from '@ishibashi0112/spreadsheet-grid/lite';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';
import '@ishibashi0112/spreadsheet-grid/style.css';
import '@ishibashi0112/spreadsheet-grid/themes/shadcn.css';
import type { Item } from '@/lib/inventory';
import { columns, rowKey } from './columns';

// モジュールの先頭で 1 回だけ作る
const Grid = createSpreadsheetGrid({
  features: {
    ...standardFeatures,
    changeTracking: changeTrackingFeature,
    diffView: diffViewFeature,
    rangeDecorations: rangeDecorationsFeature,
    totalRow: totalRowFeature,
    contextMenu: contextMenuFeature,
  },
});

type CompareMode = 'november' | 'saved';
type SavePayload = { insert: Item[]; update: Item[]; delete: string[] };

// 「先月と比べる」の間は getChanges() が先月との差になるので、保存に送る内容は保存済みの今月と比べて自分で作る
function diffAgainstSaved(saved: readonly Item[], rows: readonly Item[]): SavePayload {
  const savedByKey = new Map(saved.map((r) => [r.sku, r]));
  const rowKeys = new Set(rows.map((r) => r.sku));
  const insert: Item[] = [];
  const update: Item[] = [];
  for (const row of rows) {
    const before = savedByKey.get(row.sku);
    if (!before) insert.push(row);
    else if (before !== row && JSON.stringify(before) !== JSON.stringify(row)) update.push(row);
  }
  const del = saved.filter((r) => !rowKeys.has(r.sku)).map((r) => r.sku);
  return { insert, update, delete: del };
}

function payloadFromChanges(changes: GridChanges<Item>): SavePayload {
  return {
    insert: changes.added?.map(({ row }) => row) ?? [],
    update: changes.rows.map(({ row }) => row),
    delete: changes.removed?.map(({ rowKey }) => String(rowKey)) ?? [],
  };
}

declare global {
  interface Window {
    __rd2?: {
      grid: () => SpreadsheetGridHandle<Item> | null;
      rows: () => readonly Item[];
      baseline: () => readonly Item[];
      sent: SavePayload[];
      rowsChanges: number;
      onChanges: unknown[];
      setDecorationsMoving: (on: boolean) => void;
    };
  }
}

export function InventoryGrid({ november, december, lang }: { november: Item[]; december: Item[]; lang: 'en' | 'ja' }) {
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const gridRef = useRef<SpreadsheetGridHandle<Item>>(null);

  // 今の行と、サーバーに保存してある今月の行(router.refresh() の後に props が新しい配列になったら取り込む)
  const [rows, setRows] = useState<Item[]>(december);
  const [saved, setSaved] = useState<Item[]>(december);
  const [prevDecember, setPrevDecember] = useState(december);
  if (december !== prevDecember) {
    setPrevDecember(december);
    setRows(december);
    setSaved(december);
  }

  const [mode, setMode] = useState<CompareMode>('november');
  const [showRemoved, setShowRemoved] = useState(true);
  const [changedOnly, setChangedOnly] = useState(false);
  const [showOriginal, setShowOriginal] = useState(false);
  const [moving, setMoving] = useState(false);
  const [cursor, setCursor] = useState(0);
  const [status, setStatus] = useState<{ kind: 'idle' | 'saving' | 'ok' | 'error'; text: string }>({ kind: 'idle', text: '' });

  const baseline = mode === 'november' ? november : saved;

  // 範囲の飾り: 数量が大きく動いた行は「Recount」(破線)、単価が変わった行は「Price review」(塗り)、棚卸し中の人(動く)
  const novemberByKey = useMemo(() => new Map(november.map((r) => [r.sku, r])), [november]);
  const decorations = useMemo<GridRangeDecoration[]>(() => {
    const list: GridRangeDecoration[] = [];
    const priceKeys: string[] = [];
    for (const row of rows) {
      const before = novemberByKey.get(row.sku);
      if (!before) continue;
      const dq = Math.abs((row.qty ?? 0) - (before.qty ?? 0));
      if (dq >= 100) list.push({ id: `recount-${row.sku}`, rowKeys: [row.sku], columnKeys: ['qty'], label: 'Recount', color: '#dc2626', lineStyle: 'dashed' });
      if (row.unitPrice !== before.unitPrice) priceKeys.push(row.sku);
    }
    if (priceKeys.length) list.push({ id: 'price-review', rowKeys: priceKeys, columnKeys: ['unitPrice'], label: 'Price review', color: '#7c3aed', fill: true });
    if (moving) {
      const sku = rows[cursor % rows.length]?.sku;
      if (sku) list.push({ id: 'counter-sato', rowKeys: [sku], columnKeys: ['warehouse', 'qty'], label: '佐藤 (counting)', color: '#0284c7' });
    }
    return list;
  }, [rows, novemberByKey, moving, cursor]);

  useEffect(() => {
    if (!moving) return;
    const t = setInterval(() => setCursor((c) => c + 1), 1500);
    return () => clearInterval(t);
  }, [moving]);

  const sentRef = useRef<SavePayload[]>([]);
  const statsRef = useRef({ rowsChanges: 0, onChanges: [] as unknown[] });
  useEffect(() => {
    window.__rd2 = {
      grid: () => gridRef.current,
      rows: () => rows,
      baseline: () => baseline,
      sent: sentRef.current,
      rowsChanges: statsRef.current.rowsChanges,
      onChanges: statsRef.current.onChanges,
      setDecorationsMoving: setMoving,
    };
  });

  const save = useCallback(async () => {
    const grid = gridRef.current;
    if (!grid) return;
    const sending = rows;
    const payload = mode === 'saved' ? payloadFromChanges(grid.getChanges()) : diffAgainstSaved(saved, rows);
    if (!payload.insert.length && !payload.update.length && !payload.delete.length) {
      setStatus({ kind: 'ok', text: 'Nothing to save.' });
      return;
    }
    sentRef.current.push(payload);
    setStatus({ kind: 'saving', text: `Saving ${payload.update.length} updated, ${payload.insert.length} new, ${payload.delete.length} removed…` });
    try {
      const res = await fetch('/api/inventory', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? res.statusText);
      setSaved(sending); // ガイドどおり、保存した行を新しい比べる相手に
      setStatus({ kind: 'ok', text: 'Saved.' });
      router.refresh();
    } catch (e) {
      setStatus({ kind: 'error', text: `Save failed: ${(e as Error).message}. Try again.` });
    }
  }, [mode, rows, saved, router]);

  const dirty = useMemo(() => {
    const p = diffAgainstSaved(saved, rows);
    return p.insert.length + p.update.length + p.delete.length;
  }, [saved, rows]);

  const btn =
    'inline-flex h-8 items-center gap-1 rounded-md border border-input bg-background px-3 text-sm font-medium shadow-xs hover:bg-accent hover:text-accent-foreground disabled:pointer-events-none disabled:opacity-50';
  const primary =
    'inline-flex h-8 items-center gap-1 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground shadow-xs hover:bg-primary/90 disabled:pointer-events-none disabled:opacity-50';

  return (
    <section className="flex min-h-0 flex-1 flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2 text-sm" data-testid="toolbar">
        <label className="flex items-center gap-1">
          <span className="text-muted-foreground">Compare with</span>
          <select
            className="h-8 rounded-md border border-input bg-background px-2"
            value={mode}
            onChange={(e) => setMode(e.target.value as CompareMode)}
            data-testid="mode"
          >
            <option value="november">November (last month)</option>
            <option value="saved">Last saved</option>
          </select>
        </label>
        <label className="flex items-center gap-1">
          <input type="checkbox" checked={showRemoved} onChange={(e) => setShowRemoved(e.target.checked)} data-testid="showRemoved" /> Removed rows
        </label>
        <label className="flex items-center gap-1">
          <input type="checkbox" checked={changedOnly} onChange={(e) => setChangedOnly(e.target.checked)} data-testid="changedOnly" /> Changed only
        </label>
        <label className="flex items-center gap-1">
          <input type="checkbox" checked={showOriginal} onChange={(e) => setShowOriginal(e.target.checked)} data-testid="showOriginal" /> Show previous
        </label>
        <label className="flex items-center gap-1">
          <input type="checkbox" checked={moving} onChange={(e) => setMoving(e.target.checked)} data-testid="moving" /> Live stocktake
        </label>
        <span className="flex-1" />
        <button type="button" className={btn} onClick={() => gridRef.current?.goToPrevChange()} data-testid="prev">
          ↑ Prev
        </button>
        <button type="button" className={btn} onClick={() => gridRef.current?.goToNextChange()} data-testid="next">
          ↓ Next
        </button>
        <button type="button" className={btn} onClick={() => setRows(saved)} disabled={dirty === 0} data-testid="discard">
          Discard edits
        </button>
        <button type="button" className={btn} onClick={() => router.refresh()} data-testid="reload">
          Reload
        </button>
        <button type="button" className={primary} onClick={save} disabled={status.kind === 'saving'} data-testid="save">
          Save{dirty ? ` (${dirty})` : ''}
        </button>
        <button
          type="button"
          className={btn}
          aria-label="Toggle dark mode"
          onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
          data-testid="theme"
        >
          <span className="dark:hidden">☾</span>
          <span className="hidden dark:inline">☀</span>
        </button>
      </div>
      {status.text ? (
        <p
          role="status"
          data-testid="status"
          className={status.kind === 'error' ? 'text-destructive text-sm' : 'text-muted-foreground text-sm'}
        >
          {status.text}
        </p>
      ) : null}
      <div className="min-h-0 flex-1" data-testid="grid-wrap">
        <Grid
          ref={gridRef}
          rows={rows}
          onRowsChange={(next) => {
            statsRef.current.rowsChanges++;
            setRows(next);
          }}
          columns={columns}
          rowKeyGetter={rowKey}
          height="100%"
          theme="class"
          localeText={lang === 'en' ? localeTextEn : undefined}
          trackChanges={{ baseline, showRemoved, changedOnly, showOriginal }}
          onChangesChange={(c) => {
            statsRef.current.onChanges.push(c);
          }}
          rangeDecorations={decorations}
          totalRow={{ label: lang === 'en' ? 'Total' : '合計' }}
          enableContextMenu
          getContextMenuItems={(params) => {
            (window as unknown as { __lastCtx: unknown }).__lastCtx = { target: params.target.type, rowKey: (params.target as { rowKey?: unknown }).rowKey, revert: params.revertItems?.map((i) => ('label' in i ? i.label : i)) };
            return [...(params.revertItems ?? [])];
          }}
        />
      </div>
    </section>
  );
}
