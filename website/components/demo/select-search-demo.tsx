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
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';
import '@ishibashi0112/spreadsheet-grid/style.css';
import { useT } from '@/lib/use-lang';
import type { Lang } from '@/lib/i18n';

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

// 変更(英語版): 表の言葉は言語ごと(英語のページは英語の得意先・品名・倉庫。数と並びは同じ)。
const WORDS = {
  ja: {
    // 得意先: 地名 × 業種の 100 社。searchText に読みがなを入れると「とうきょう」「しょうじ」でも当たる。
    places: [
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
    ],
    trades: [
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
    ],
    join: '',
    parts: ['六角ボルト', '六角ナット', '平ワッシャー', 'ばね座金', '小ねじ', '止めねじ', '平行ピン', '割りピン', 'リベット', 'スペーサー'],
    materials: ['鉄', 'ステンレス', '真鍮'],
    owners: ['佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '山本'],
    warehouseKinds: ['第一倉庫', '第二倉庫', '配送センター'],
  },
  en: {
    // 英語の得意先は読みがなの代わりに略号(TKY など)でも当たるようにする。
    places: [
      ['Tokyo', 'TKY'],
      ['Osaka', 'OSA'],
      ['Nagoya', 'NGO'],
      ['Sapporo', 'SPK'],
      ['Fukuoka', 'FUK'],
      ['Yokohama', 'YOK'],
      ['Kobe', 'UKB'],
      ['Kyoto', 'KYO'],
      ['Sendai', 'SDJ'],
      ['Hiroshima', 'HIJ'],
    ],
    trades: [
      ['Trading', 'trd'],
      ['Industries', 'ind'],
      ['Supply', 'sup'],
      ['Works', 'wks'],
      ['Electric', 'ele'],
      ['Logistics', 'log'],
      ['Chemical', 'chm'],
      ['Foods', 'fds'],
      ['Precision', 'prc'],
      ['Construction', 'cst'],
    ],
    join: ' ',
    parts: ['Hex bolt', 'Hex nut', 'Flat washer', 'Spring washer', 'Machine screw', 'Set screw', 'Dowel pin', 'Split pin', 'Rivet', 'Spacer'],
    materials: ['steel', 'stainless', 'brass'],
    owners: ['Sato', 'Suzuki', 'Takahashi', 'Tanaka', 'Ito', 'Watanabe', 'Yamamoto'],
    warehouseKinds: ['Warehouse 1', 'Warehouse 2', 'Distribution center'],
  },
} satisfies Record<Lang, unknown>;

const MATERIAL_MARKS: [string, number][] = [
  ['S', 1],
  ['U', 2.4],
  ['B', 3.1],
];
const SIZES = ['M3', 'M4', 'M5', 'M6', 'M8', 'M10', 'M12', 'M14', 'M16', 'M18', 'M20', 'M24', 'M27', 'M30', 'M33', 'M36', 'M39', 'M42', 'M45', 'M48'];

function makeData(lang: Lang) {
  const w = WORDS[lang];
  const customers: GridSelectEditorOption[] = w.places.flatMap(([place, placeKana], p) =>
    w.trades.map(([trade, tradeKana], t) => {
      const code = `C-${String(p * 10 + t + 1).padStart(3, '0')}`;
      return { value: code, label: `${place}${w.join}${trade}`, description: code, searchText: `${placeKana}${tradeKana}` };
    }),
  );
  const customerName = new Map(customers.map((option) => [option.value, option.label]));
  // 品番: 部品 × 材質 × 寸法の 600 品目。label は品番、補足(description)は品名、data に品目そのもの。
  const products: Product[] = w.parts.flatMap((part, p) =>
    MATERIAL_MARKS.flatMap(([mark, factor], m) =>
      SIZES.map((size, s) => ({
        code: `${String(p + 1).padStart(2, '0')}${mark}-${size}`,
        name: `${part} ${size} ${w.materials[m]}`,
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
  const owners: GridSelectEditorOption[] = w.owners.map((name) => ({ value: name, label: name }));
  // 倉庫: 擬似サーバーが持つ一覧(loadOptions でだけ取る。options は空)。
  const warehouses = w.places.flatMap(([place], p) =>
    w.warehouseKinds.map((kind) => `${place}${w.join}${kind}`).slice(0, p % 2 === 0 ? 3 : 2),
  );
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
      warehouse: i < 4 ? (warehouses[i * 3] ?? '') : '',
    };
  });
  return { customers, customerName, productOptions, owners, warehouses, initialRows };
}
const DATA = { ja: makeData('ja'), en: makeData('en') };

const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(new DOMException('aborted', 'AbortError'));
    });
  });

const priceFormatter = numberFormatter<Row>();

export function SelectSearchDemo() {
  const { lang, t } = useT();
  const { customers, customerName, productOptions, owners, warehouses, initialRows } = DATA[lang];
  const gridRef = useRef<SpreadsheetGridHandle<Row>>(null);
  const [rows, setRows] = useState<Row[]>(initialRows);
  const [undoState, setUndoState] = useState<UndoRedoState>({ canUndo: false, canRedo: false });
  const [failServer, setFailServer] = useState(false);
  const [requests, setRequests] = useState<string[]>([]);

  const columns = useMemo<GridColumn<Row>[]>(() => {
    const loadWarehouses = async ({ query, signal }: GridSelectLoadOptionsParams<Row>) => {
      setRequests((current) => [lang === 'en' ? `"${query}"` : `「${query}」`, ...current].slice(0, 4));
      await sleep(400, signal);
      if (failServer) {
        throw new Error(lang === 'en' ? 'The server did not respond' : 'サーバーが応答しませんでした');
      }
      const needle = query.toLowerCase();
      return warehouses.filter((name) => name.toLowerCase().includes(needle)).map((name) => ({ value: name, label: name }));
    };
    return [
      {
        key: 'customer',
        title: t('得意先', 'Customer'),
        width: 170,
        editable: true,
        editor: { type: 'select', options: customers, search: true },
        valueFormatter: ({ value }) => customerName.get(String(value ?? '')) ?? '',
      },
      {
        key: 'productCode',
        title: t('品番', 'Item code'),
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
      { key: 'productName', title: t('品名', 'Item'), width: 200, editable: false },
      { key: 'unitPrice', title: t('単価', 'Unit price'), width: 90, align: 'right', editable: false, valueFormatter: priceFormatter },
      { key: 'qty', title: t('数量', 'Qty'), width: 80, align: 'right', editable: true, editor: { type: 'number', min: 0, integer: true } },
      {
        key: 'owner',
        title: t('担当(自由入力)', 'Owner (free text)'),
        width: 130,
        editable: true,
        editor: { type: 'select', options: owners, search: true, allowFreeText: true },
      },
      {
        key: 'warehouse',
        title: t('倉庫(サーバー)', 'Warehouse (server)'),
        width: 160,
        editable: true,
        editor: { type: 'select', options: [], loadOptions: loadWarehouses },
      },
    ];
  }, [failServer, lang, customers, customerName, productOptions, owners, warehouses]);

  return (
    <div className="not-prose flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <button
          type="button"
          className="rounded border px-2 py-1 disabled:opacity-40"
          disabled={!undoState.canUndo}
          onClick={() => gridRef.current?.undo()}
        >
          {t('元に戻す', 'Undo')}
        </button>
        <button type="button" className="rounded border px-2 py-1" onClick={() => setRows(initialRows)}>
          {t('最初の状態へ', 'Reset')}
        </button>
        <label className="flex items-center gap-1">
          <input type="checkbox" checked={failServer} onChange={(event) => setFailServer(event.target.checked)} />
          {t('倉庫の候補の取得を失敗させる', 'Make loading warehouses fail')}
        </label>
        <span className="text-xs text-fd-muted-foreground">
          {t('倉庫の要求:', 'Warehouse requests:')} {requests.length === 0 ? t('まだありません', 'none yet') : requests.join(' ← ')}
        </span>
      </div>
      <SpreadsheetGrid
        ref={gridRef}
        rows={rows}
        columns={columns}
        theme="class"
        localeText={lang === 'en' ? localeTextEn : undefined}
        onRowsChange={setRows}
        onUndoRedoStateChange={setUndoState}
        rowKeyGetter={(row) => row.id}
        height={340}
      />
    </div>
  );
}