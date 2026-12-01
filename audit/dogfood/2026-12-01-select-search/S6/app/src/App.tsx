import { useEffect, useMemo, useRef, useState } from 'react';
import {
  SpreadsheetGrid,
  numberFormatter,
  type GridColumn,
  type GridColumnGroup,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid';
import {
  CATEGORY_OPTIONS,
  PART_OPTIONS,
  PARTS,
  PRODUCT_OPTIONS,
  SUPPLIER_OPTIONS,
  UNITS,
  UNIT_OPTIONS,
  categoryLabel,
  makeRows,
  newRowId,
  partByCode,
  productName,
  supplierName,
  type BomRow,
  type Part,
} from './data';

const params = new URLSearchParams(location.search);
// 比較用: ?nosearch=1 で部品の列を search の無い select にする
const NO_SEARCH = params.get('nosearch') === '1';
// ?group=0 で製品のグループ化をやめる
const GROUP_BY_PRODUCT = params.get('group') !== '0';
// ?ime=0 で IME オンのままの打ち始めを止める
const IME_DIRECT = params.get('ime') !== '0';
// ?inline=1 で部品の候補をレンダーのたびに作る(ガイドの例のように列の定義の中で map する書き方)
const INLINE = params.get('inline') === '1';
// ?partlabel=1 で部品の列も clipboard: 'label'(コピー・CSV を名前に)
const PART_LABEL = params.get('partlabel') === '1';

// 単位の表記ゆれを直す(貼り付け・自由入力・Delete で共通)
function normalizeUnit(raw: string): string {
  const s = raw.trim().normalize('NFKC');
  const aliases: Record<string, string> = { pcs: '個', PCS: '個', ケ: '個', ヶ: '個', M: 'm', KG: 'kg', Kg: 'kg', ℓ: 'L', l: 'L', set: 'セット', SET: 'セット' };
  return aliases[s] ?? s;
}

const yen = numberFormatter({ maximumFractionDigits: 1 });

declare global {
  interface Window {
    __grid?: SpreadsheetGridHandle<BomRow> | null;
    __rows?: BomRow[];
    __rowsChanges?: number;
    __fillRowCalls?: number;
  }
}
window.__rowsChanges = 0;
window.__fillRowCalls = 0;

export function App() {
  const [rows, setRows] = useState<BomRow[]>(() => makeRows());
  const gridRef = useRef<SpreadsheetGridHandle<BomRow>>(null);
  const [csv, setCsv] = useState('');
  window.__rows = rows;
  useEffect(() => {
    window.__grid = gridRef.current;
  });

  const initialColumns = useMemo<GridColumn<BomRow>[]>(
    () => [
      {
        key: 'product',
        title: '製品',
        width: 180,
        rowGroup: GROUP_BY_PRODUCT,
        groupLabel: 'formatted',
        editable: true,
        editor: { type: 'select', options: PRODUCT_OPTIONS, search: true },
        valueFormatter: ({ value }) => productName.get(String(value)) ?? String(value ?? ''),
      },
      { key: 'lineNo', title: '項番', width: 64, editor: { type: 'number', integer: true, min: 1 } },
      {
        key: 'partCode',
        title: '部品',
        width: 220,
        editable: true,
        editor: {
          type: 'select',
          options: PART_OPTIONS,
          search: !NO_SEARCH,
          clipboard: PART_LABEL ? 'label' : 'value',
          fillRow: (option) => {
            window.__fillRowCalls = (window.__fillRowCalls ?? 0) + 1;
            const part = option.data as Part;
            return {
              spec: part.spec,
              unit: part.unit,
              supplier: part.supplier,
              category: part.category,
              unitPrice: part.price,
            };
          },
        },
        valueFormatter: ({ value }) => {
          const part = partByCode.get(String(value));
          return part ? part.name : String(value ?? '');
        },
      },
      { key: 'spec', title: '規格', width: 160, editable: false },
      {
        key: 'unit',
        title: '単位',
        width: 72,
        editable: true,
        editor: { type: 'select', options: UNIT_OPTIONS, allowFreeText: true },
        parseClipboardValue: (raw) => normalizeUnit(raw),
        validate: ({ value }) =>
          value == null || value === '' || (UNITS as readonly string[]).includes(String(value)) || '登録されていない単位です',
        validationMode: 'mark',
      },
      {
        key: 'supplier',
        title: '仕入先',
        width: 170,
        editable: true,
        editor: { type: 'select', options: SUPPLIER_OPTIONS, search: true, clipboard: 'label' },
        valueFormatter: ({ value }) => supplierName.get(String(value)) ?? String(value ?? ''),
        filterType: 'set',
        filterOptions: SUPPLIER_OPTIONS,
      },
      {
        key: 'category',
        title: '区分',
        width: 110,
        editable: true,
        editor: { type: 'select', options: CATEGORY_OPTIONS },
        valueFormatter: ({ value }) => categoryLabel.get(String(value)) ?? String(value ?? ''),
        conditionalFormat: {
          chips: { purchase: 'info', machined: 'good', outsourced: 'warning', supplied: 'neutral' },
        },
        filterType: 'set',
        filterOptions: CATEGORY_OPTIONS,
      },
      { key: 'unitPrice', title: '単価', width: 90, editor: { type: 'number', min: 0 }, valueFormatter: yen },
      { key: 'qty', title: '数量', width: 72, editor: { type: 'number', min: 0, integer: true }, aggFunc: 'sum' },
      {
        key: 'amount',
        title: '金額',
        width: 110,
        editable: false,
        getValue: (row) => (row.unitPrice ?? 0) * (row.qty ?? 0),
        aggFunc: 'sum',
        valueFormatter: yen,
      },
      { key: 'note', title: '備考', width: 200 },
    ],
    [],
  );
  const [columns, setColumns] = useState(initialColumns);
  const inlinePartOptions = INLINE
    ? PARTS.map((p) => ({ value: p.code, label: p.name, description: p.spec, searchText: p.reading, data: p }))
    : null;
  const effectiveColumns = inlinePartOptions
    ? columns.map((c) =>
        c.key === 'partCode' && c.editor?.type === 'select' ? { ...c, editor: { ...c.editor, options: inlinePartOptions } } : c,
      )
    : columns;

  const columnGroups = useMemo<GridColumnGroup[]>(
    () => [
      { key: 'part', title: '部品', collapsible: { keep: ['partCode'] }, children: ['partCode', 'spec', 'unit'] },
      {
        key: 'procure',
        title: '調達',
        collapsible: { keep: ['supplier'] },
        children: ['supplier', 'category', 'unitPrice'],
      },
    ],
    [],
  );

  function addRow() {
    const next: BomRow = {
      id: newRowId(),
      product: rows[rows.length - 1]?.product ?? 'PRD-01A',
      lineNo: (rows[rows.length - 1]?.lineNo ?? 0) + 10,
      partCode: null,
      spec: '',
      unit: '',
      supplier: null,
      category: null,
      unitPrice: null,
      qty: null,
      note: '',
    };
    setRows([...rows, next]);
  }

  return (
    <div className="flex h-screen flex-col gap-3 bg-slate-50 p-4 text-slate-900">
      <header className="flex flex-wrap items-center gap-2">
        <h1 className="mr-4 text-xl font-bold">部品表の編集</h1>
        <button type="button" className="rounded border border-slate-300 bg-white px-3 py-1 text-sm hover:bg-slate-100" onClick={addRow}>
          行を追加
        </button>
        <button
          type="button"
          className="rounded border border-slate-300 bg-white px-3 py-1 text-sm hover:bg-slate-100"
          onClick={() => gridRef.current?.downloadCsv('bom.csv')}
        >
          CSV をダウンロード
        </button>
        <button
          type="button"
          data-testid="show-csv"
          className="rounded border border-slate-300 bg-white px-3 py-1 text-sm hover:bg-slate-100"
          onClick={() => setCsv(gridRef.current?.exportCsv() ?? '')}
        >
          CSV を表示
        </button>
        <button
          type="button"
          className="rounded border border-slate-300 bg-white px-3 py-1 text-sm hover:bg-slate-100"
          onClick={() => gridRef.current?.openFind()}
        >
          検索
        </button>
        <input data-testid="outside-input" className="rounded border border-slate-300 px-2 py-1 text-sm" placeholder="メモ(グリッドの外)" />
        <span className="text-sm text-slate-500">
          {rows.length.toLocaleString()} 行 / 部品マスタ {PART_OPTIONS.length.toLocaleString()} 件{NO_SEARCH ? '(検索なし)' : ''}
        </span>
      </header>
      <main className="min-h-0 flex-1">
        <SpreadsheetGrid
          ref={gridRef}
          rows={rows}
          onRowsChange={(next) => {
            window.__rowsChanges = (window.__rowsChanges ?? 0) + 1;
            setRows(next);
          }}
          columns={effectiveColumns}
          onColumnsChange={setColumns}
          columnGroups={columnGroups}
          rowKeyGetter={(row) => row.id}
          height="100%"
          find
          totalRow
          globalFilterMatch="both"
          imeDirectInput={IME_DIRECT}
        />
      </main>
      {csv && (
        <pre data-testid="csv" className="max-h-40 overflow-auto rounded border border-slate-300 bg-white p-2 text-xs">
          {csv.slice(0, 3000)}
        </pre>
      )}
    </div>
  );
}
