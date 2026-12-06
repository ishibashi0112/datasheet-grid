import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  SpreadsheetGrid,
  type GridColumn,
  type GridExportOptions,
  type GridPasteSkippedParams,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid';
import {
  customerByCode,
  customerOptions,
  lineAmount,
  productByCode,
  productOptions,
  yen,
  type InvoiceLine,
  type Product,
} from './data';
import { fetchInvoiceLines, saveInvoiceLines } from './fakeServer';
import { buildXlsx, downloadBlob } from './excel';
import { DraftGrid } from './DraftGrid';

type RowsChangeLogEntry = { at: number; changed: { id: string; fields: string[] }[] };

declare global {
  interface Window {
    __app: {
      grid: () => SpreadsheetGridHandle<InvoiceLine> | null;
      draft: () => SpreadsheetGridHandle<InvoiceLine> | null;
      rows: () => InvoiceLine[];
      rowsChangeLog: RowsChangeLogEntry[];
      pasteSkipped: GridPasteSkippedParams<InvoiceLine>[];
      lastXlsx: string | null;
      lastCsv: string | null;
      exportXlsx: (options?: GridExportOptions) => Promise<string>;
    };
  }
}

const rowKeyGetter = (row: InvoiceLine) => row.id;

function diffRows(prev: InvoiceLine[], next: InvoiceLine[]) {
  const byId = new Map(prev.map((row) => [row.id, row]));
  const changed: { id: string; fields: string[] }[] = [];
  for (const row of next) {
    const before = byId.get(row.id);
    if (!before) {
      changed.push({ id: row.id, fields: ['(new)'] });
      continue;
    }
    if (before === row) continue;
    const fields = (Object.keys(row) as (keyof InvoiceLine)[]).filter((key) => !Object.is(before[key], row[key]));
    if (fields.length > 0) changed.push({ id: row.id, fields });
  }
  return changed;
}

export function App() {
  const gridRef = useRef<SpreadsheetGridHandle<InvoiceLine>>(null);
  const draftRef = useRef<SpreadsheetGridHandle<InvoiceLine>>(null);
  const [rows, setRows] = useState<InvoiceLine[]>([]);
  const [loading, setLoading] = useState(true);
  const [unsaved, setUnsaved] = useState({ rowCount: 0, cellCount: 0 });
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ text: string; error?: boolean }>({ text: '' });
  const [paged, setPaged] = useState(false);
  const [spanItems, setSpanItems] = useState(false);
  const [hideUnit, setHideUnit] = useState(false);
  const [dark, setDark] = useState(false);
  // 列の並び・表示・固定・幅は利用者が変えられる(列メニュー / 列の表示 / 見出しのドラッグ)
  const [smartSpan, setSmartSpan] = useState(false);
  const [layout, setLayout] = useState<{ key: string; visible?: boolean; pinned?: 'left' | 'right'; width: number }[] | null>(null);
  const rowsRef = useRef<InvoiceLine[]>([]);
  rowsRef.current = rows;

  useEffect(() => {
    let cancelled = false;
    fetchInvoiceLines().then((loaded) => {
      if (cancelled) return;
      setRows(loaded);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    document.body.classList.toggle('dark', dark);
  }, [dark]);

  // 請求ごとの小計(計算列の金額で使う)
  const subtotals = useMemo(() => {
    const map = new Map<string, number>();
    for (const row of rows) {
      if (row.kind !== 'line') continue;
      map.set(row.invoiceNo, (map.get(row.invoiceNo) ?? 0) + lineAmount(row));
    }
    return map;
  }, [rows]);

  // 小計のセルが覆う列の数。smartSpan のときは今の列の並びで「品目から単価まで(金額は覆わない)」を数える
  const spanCount = useMemo(() => {
    if (!smartSpan || !layout) return smartSpan && hideUnit ? 3 : 4;
    const shown = layout.filter((c) => c.visible !== false && !(c.key === 'unit' && hideUnit));
    const pane = (c: { pinned?: string }) => c.pinned ?? 'center';
    const start = shown.findIndex((c) => c.key === 'itemCode');
    let n = 0;
    for (let i = start; i < shown.length; i++) {
      const c = shown[i]!;
      if (pane(c) !== pane(shown[start]!) || c.key === 'amount') break;
      n++;
      if (c.key === 'unitPrice') break;
    }
    return Math.max(1, n);
  }, [smartSpan, layout, hideUnit]);

  const baseColumns = useMemo<GridColumn<InvoiceLine>[]>(
    () => [
      { key: 'invoiceNo', title: '請求番号', width: 150, pinned: 'left', editable: false, spanRows: true },
      {
        key: 'customer',
        title: '取引先',
        width: 190,
        // 同じ請求の中だけ結ぶ(同じ取引先の請求が続いても請求ごとに分ける)
        spanRows: ({ rowA, rowB, valueA, valueB }) => rowA.invoiceNo === rowB.invoiceNo && valueA === valueB,
        editor: { type: 'select', options: customerOptions, search: true },
        valueFormatter: ({ value }) => customerByCode.get(String(value))?.name ?? String(value ?? ''),
      },
      {
        key: 'itemCode',
        title: '品目',
        width: 200,
        spanRows: spanItems ? ({ rowA, rowB, valueA, valueB }) => rowA.invoiceNo === rowB.invoiceNo && valueA === valueB : undefined,
        // 小計の行は品目から単価までを 1 つのセルにして「小計」と書く
        colSpan: ({ row }) => (row.kind === 'subtotal' ? spanCount : 1),
        editor: {
          type: 'select',
          options: productOptions,
          search: true,
          fillRow: (option) => {
            const product = option.data as Product;
            return { unit: product.unit, unitPrice: product.price };
          },
        },
        valueFormatter: ({ row, value }) =>
          row?.kind === 'subtotal' ? '小計' : (productByCode.get(String(value))?.name ?? String(value ?? '')),
        formatClipboardValue: (value, row) => (row.kind === 'subtotal' ? '小計' : String(value ?? '')),
      },
      { key: 'qty', title: '数量', width: 80, align: 'right', editor: { type: 'number', min: 0, integer: true } },
      { key: 'unit', title: '単位', width: 70, editable: false, visible: !hideUnit },
      {
        key: 'unitPrice',
        title: '単価',
        width: 110,
        align: 'right',
        editor: { type: 'number', min: 0 },
        valueFormatter: ({ value }) => yen(value),
      },
      {
        key: 'amount',
        title: '金額',
        width: 130,
        align: 'right',
        editable: false,
        getValue: (row) => (row.kind === 'subtotal' ? (subtotals.get(row.invoiceNo) ?? 0) : lineAmount(row)),
        valueFormatter: ({ value }) => yen(value),
        // 合計行は明細だけを足す(小計の行を足すと二重になる)
        aggFunc: ({ rows: aggRows }) => aggRows.reduce((sum, row) => (row.kind === 'line' ? sum + lineAmount(row) : sum), 0),
      },
    ],
    [subtotals, spanItems, hideUnit, spanCount],
  );

  const columns = useMemo<GridColumn<InvoiceLine>[]>(() => {
    if (!layout) return baseColumns;
    const byKey = new Map(baseColumns.map((c) => [c.key, c]));
    return layout
      .map((l) => {
        const c = byKey.get(l.key);
        const col: GridColumn<InvoiceLine> | null = c ? { ...c, visible: c.key === 'unit' && hideUnit ? false : l.visible, pinned: l.pinned, width: l.width } : null;
        return col;
      })
      .filter((c): c is GridColumn<InvoiceLine> => c !== null);
  }, [baseColumns, layout, hideUnit]);

  const onRowsChange = useCallback((next: InvoiceLine[]) => {
    const changed = diffRows(rowsRef.current, next);
    window.__app.rowsChangeLog.push({ at: Date.now(), changed });
    setRows(next);
  }, []);

  const save = async () => {
    const grid = gridRef.current;
    if (!grid) return;
    if (grid.getInvalidCells().length > 0) {
      setStatus({ text: '入力に誤りのあるセルがあります', error: true });
      return;
    }
    const changes = grid.getChanges();
    if (changes.rowCount === 0) return;
    setSaving(true);
    setStatus({ text: `${changes.rowCount} 行を保存中…` });
    try {
      await saveInvoiceLines(changes.rows.map(({ rowKey, columnKeys, row }) => ({ id: String(rowKey), columnKeys, row })));
      grid.markChangesSaved(changes);
      setStatus({ text: `${changes.rowCount} 行を保存しました` });
    } catch (error) {
      setStatus({ text: `保存に失敗しました: ${(error as Error).message}`, error: true });
    } finally {
      setSaving(false);
    }
  };

  const exportXlsx = useCallback(async (options: GridExportOptions = {}) => {
    const grid = gridRef.current!;
    const data = grid.getExportData({ ...options, includeCellSpans: true });
    const buffer = await buildXlsx(data);
    const base64 = btoa(String.fromCharCode(...new Uint8Array(buffer)));
    window.__app.lastXlsx = base64;
    return base64;
  }, []);

  useEffect(() => {
    window.__app = {
      grid: () => gridRef.current,
      draft: () => draftRef.current,
      rows: () => rowsRef.current,
      rowsChangeLog: [],
      pasteSkipped: [],
      lastXlsx: null,
      lastCsv: null,
      exportXlsx,
    };
  }, [exportXlsx]);

  const downloadXlsx = async (options: GridExportOptions, name: string) => {
    const grid = gridRef.current!;
    const data = grid.getExportData({ ...options, includeCellSpans: true });
    const buffer = await buildXlsx(data);
    downloadBlob(new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), name);
  };

  return (
    <div className="app">
      <h1>請求書の明細(2026 年 11 月締め)</h1>
      <div className="toolbar">
        <button type="button" disabled={unsaved.rowCount === 0 || saving} onClick={() => void save()}>
          保存{unsaved.rowCount > 0 ? `(${unsaved.rowCount} 行)` : ''}
        </button>
        <button type="button" disabled={unsaved.rowCount === 0} onClick={() => gridRef.current?.revertChanges()}>
          変更をすべて取り消す
        </button>
        <button type="button" onClick={() => void downloadXlsx({}, '請求明細.xlsx')}>Excel に出力</button>
        <button type="button" onClick={() => void downloadXlsx({ scope: 'page' }, '請求明細_ページ.xlsx')}>
          このページを Excel に
        </button>
        <button type="button" onClick={() => void downloadXlsx({ scope: 'selection' }, '請求明細_選択.xlsx')}>
          選んだ範囲を Excel に
        </button>
        <button type="button" onClick={() => gridRef.current?.downloadCsv('請求明細.csv')}>CSV</button>
        <button
          type="button"
          onClick={() => {
            const tsv = gridRef.current?.exportCsv({ delimiter: '\t' }) ?? '';
            window.__app.lastCsv = tsv;
            void navigator.clipboard.writeText(tsv);
          }}
        >
          TSV をコピー
        </button>
        <label>
          <input type="checkbox" checked={paged} onChange={(e) => setPaged(e.target.checked)} /> ページ送り
        </label>
        <label>
          <input type="checkbox" checked={spanItems} onChange={(e) => setSpanItems(e.target.checked)} /> 同じ品目を結合
        </label>
        <label>
          <input type="checkbox" checked={hideUnit} onChange={(e) => setHideUnit(e.target.checked)} /> 単位を隠す
        </label>
        <label>
          <input type="checkbox" checked={smartSpan} onChange={(e) => setSmartSpan(e.target.checked)} /> 小計は金額を覆わない
        </label>
        <label>
          <input type="checkbox" checked={dark} onChange={(e) => setDark(e.target.checked)} /> ダーク
        </label>
      </div>
      <div className={`status${status.error ? ' error' : ''}`} role="status">
        {status.text} {unsaved.rowCount > 0 ? `未保存 ${unsaved.rowCount} 行・${unsaved.cellCount} セル` : ''}
      </div>
      <div style={{ height: 520 }}>
        <SpreadsheetGrid
          ref={gridRef}
          className="invoice-grid"
          rows={rows}
          onRowsChange={onRowsChange}
          columns={columns}
          onColumnsChange={(next) => setLayout(next.map((c) => ({ key: c.key, visible: c.visible, pinned: c.pinned, width: c.width })))}
          rowKeyGetter={rowKeyGetter}
          height="100%"
          loading={loading}
          theme={dark ? 'dark' : 'light'}
          canEditCell={(_rowIndex, _colIndex, row, column) => row.kind === 'line' || column.key === 'customer'}
          getRowClassName={(row) => (row.kind === 'subtotal' ? 'subtotal-row' : undefined)}
          totalRow={{ label: '合計' }}
          copyFormat="rich"
          copyHeaders
          trackChanges
          onChangesChange={setUnsaved}
          enableContextMenu
          getContextMenuItems={(params) => [...(params.revertItems ?? [])]}
          find={{ replace: true }}
          pagination={paged ? { pageSize: 50 } : undefined}
          onPasteSkipped={(params) => {
            window.__app.pasteSkipped.push(params);
            setStatus({ text: `貼り付けで ${params.cells.length} セルを書きませんでした(${params.cells.map((c) => c.reason).join(', ')})`, error: true });
          }}
        />
      </div>
      <h2>コピー先(見積の下書き)</h2>
      <DraftGrid gridRef={draftRef} dark={dark} />
    </div>
  );
}
