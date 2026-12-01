'use client';

// 検索できる選択エディタのデモ: 受注の明細で、得意先(100 社。読みがなでも探せる)・品番(600 品目。選ぶと品名と単価も
//   埋まる = fillRow)を打って絞り、担当は候補に無い名前も入れられる(allowFreeText)。倉庫は候補をサーバーから取る
//   (loadOptions。ブラウザの中の擬似サーバーで 400ms 待つ。「失敗させる」で取れなかったときの再試行を試せる)。
import { useMemo, useRef, useState } from 'react';
import {
  SpreadsheetGrid,
  numberFormatter,
  type GridColumn,
  type GridSelectEditorOption,
  type GridSelectLoadOptionsParams,
  type SpreadsheetGridHandle,
  type UndoRedoState,
} from '@ishibashi0112/spreadsheet-grid';
import '@ishibashi0112/spreadsheet-grid/style.css';

type Row = {
  id: number;
  customer: string;
  productCode: string;
  productName: string;
  unitPrice: number | null;
  qty: number | null;
  owner: string;
  warehouse: string;
};

type Product = { code: string; name: string; price: number };

// 得意先: 地名 × 業種の 100 社。searchText に読みがなを入れると「とうきょう」「しょうじ」でも当たる。
const PLACES: [string, string][] = [
  ['東京', 'とうきょう'],
  ['大阪', 'おおさか'],
  ['名古屋', 'なごや'],
  ['札幌', 'さっぽろ'],
  ['福岡', 'ふくおか'],
  ['横浜', 'よこはま'],
  ['神戸', 'こうべ'],
  ['京都', 'きょうと'],
  ['仙台', 'せんだい'],
  ['広島', 'ひろしま'],
];
const TRADES: [string, string][] = [
  ['商事', 'しょうじ'],
  ['工業', 'こうぎょう'],
  ['物産', 'ぶっさん'],
  ['製作所', 'せいさくしょ'],
  ['電機', 'でんき'],
  ['運輸', 'うんゆ'],
  ['化学', 'かがく'],
  ['食品', 'しょくひん'],
  ['精機', 'せいき'],
  ['建設', 'けんせつ'],
];
const customers: GridSelectEditorOption[] = PLACES.flatMap(([place, placeKana], p) =>
  TRADES.map(([trade, tradeKana], t) => {
    const code = `C-${String(p * 10 + t + 1).padStart(3, '0')}`;
    return { value: code, label: `${place}${trade}`, description: code, searchText: `${placeKana}${tradeKana}` };
  }),
);
const customerName = new Map(customers.map((option) => [option.value, option.label]));

// 品番: 部品 × 材質 × 寸法の 600 品目。label は品番、補足(description)は品名、data に品目そのもの。
const PARTS = ['六角ボルト', '六角ナット', '平ワッシャー', 'ばね座金', '小ねじ', '止めねじ', '平行ピン', '割りピン', 'リベット', 'スペーサー'];
const MATERIALS: [string, string, number][] = [
  ['鉄', 'S', 1],
  ['ステンレス', 'U', 2.4],
  ['真鍮', 'B', 3.1],
];
const SIZES = ['M3', 'M4', 'M5', 'M6', 'M8', 'M10', 'M12', 'M14', 'M16', 'M18', 'M20', 'M24', 'M27', 'M30', 'M33', 'M36', 'M39', 'M42', 'M45', 'M48'];
const products: Product[] = PARTS.flatMap((part, p) =>
  MATERIALS.flatMap(([material, mark, factor]) =>
    SIZES.map((size, s) => ({
      code: `${String(p + 1).padStart(2, '0')}${mark}-${size}`,
      name: `${part} ${size} ${material}`,
      price: Math.round((8 + p * 3 + s * 4) * factor),
    })),
  ),
);
const productOptions: GridSelectEditorOption[] = products.map((product) => ({
  value: product.code,
  label: product.code,
  description: product.name,
  data: product,
}));

const owners: GridSelectEditorOption[] = ['佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '山本'].map((name) => ({
  value: name,
  label: name,
}));

// 倉庫: 擬似サーバーが持つ一覧(loadOptions でだけ取る。options は空)。
const WAREHOUSES = PLACES.flatMap(([place], p) =>
  ['第一倉庫', '第二倉庫', '配送センター'].map((kind) => `${place}${kind}`).slice(0, p % 2 === 0 ? 3 : 2),
);

const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(new DOMException('中断しました', 'AbortError'));
    });
  });

const initialRows: Row[] = Array.from({ length: 30 }, (_, i) => {
  const product = i < 4 ? products[i * 37] : undefined;
  return {
    id: i + 1,
    customer: i < 4 ? (customers[i * 23]?.value ?? '') : '',
    productCode: product?.code ?? '',
    productName: product?.name ?? '',
    unitPrice: product?.price ?? null,
    qty: i < 4 ? (i + 1) * 10 : null,
    owner: i < 4 ? (owners[i]?.value ?? '') : '',
    warehouse: i < 4 ? (WAREHOUSES[i * 3] ?? '') : '',
  };
});

const priceFormatter = numberFormatter<Row>();

export function SelectSearchDemo() {
  const gridRef = useRef<SpreadsheetGridHandle<Row>>(null);
  const [rows, setRows] = useState<Row[]>(initialRows);
  const [undoState, setUndoState] = useState<UndoRedoState>({ canUndo: false, canRedo: false });
  const [failServer, setFailServer] = useState(false);
  const [requests, setRequests] = useState<string[]>([]);

  const columns = useMemo<GridColumn<Row>[]>(() => {
    const loadWarehouses = async ({ query, signal }: GridSelectLoadOptionsParams<Row>) => {
      setRequests((current) => [`「${query}」`, ...current].slice(0, 4));
      await sleep(400, signal);
      if (failServer) {
        throw new Error('サーバーが応答しませんでした');
      }
      return WAREHOUSES.filter((name) => name.includes(query)).map((name) => ({ value: name, label: name }));
    };
    return [
      {
        key: 'customer',
        title: '得意先',
        width: 170,
        editable: true,
        editor: { type: 'select', options: customers, search: true },
        valueFormatter: ({ value }) => customerName.get(String(value ?? '')) ?? '',
      },
      {
        key: 'productCode',
        title: '品番',
        width: 120,
        editable: true,
        editor: {
          type: 'select',
          options: productOptions,
          search: true,
          // 選んだ品目で品名と単価も同じ 1 回の編集で書く(元に戻すも 1 回)
          fillRow: (option) => {
            const product = option.data as Product;
            return { productName: product.name, unitPrice: product.price };
          },
        },
      },
      { key: 'productName', title: '品名', width: 200, editable: false },
      { key: 'unitPrice', title: '単価', width: 90, align: 'right', editable: false, valueFormatter: priceFormatter },
      { key: 'qty', title: '数量', width: 80, align: 'right', editable: true, editor: { type: 'number', min: 0, integer: true } },
      {
        key: 'owner',
        title: '担当(自由入力)',
        width: 130,
        editable: true,
        editor: { type: 'select', options: owners, search: true, allowFreeText: true },
      },
      {
        key: 'warehouse',
        title: '倉庫(サーバー)',
        width: 160,
        editable: true,
        editor: { type: 'select', options: [], loadOptions: loadWarehouses },
      },
    ];
  }, [failServer]);

  return (
    <div className="not-prose flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <button
          type="button"
          className="rounded border px-2 py-1 disabled:opacity-40"
          disabled={!undoState.canUndo}
          onClick={() => gridRef.current?.undo()}
        >
          元に戻す
        </button>
        <button type="button" className="rounded border px-2 py-1" onClick={() => setRows(initialRows)}>
          最初の状態へ
        </button>
        <label className="flex items-center gap-1">
          <input type="checkbox" checked={failServer} onChange={(event) => setFailServer(event.target.checked)} />
          倉庫の候補の取得を失敗させる
        </label>
        <span className="text-xs text-fd-muted-foreground">
          倉庫の要求: {requests.length === 0 ? 'まだありません' : requests.join(' ← ')}
        </span>
      </div>
      <SpreadsheetGrid
        ref={gridRef}
        rows={rows}
        columns={columns}
        theme="class"
        onRowsChange={setRows}
        onUndoRedoStateChange={setUndoState}
        rowKeyGetter={(row) => row.id}
        height={340}
      />
    </div>
  );
}