'use client';

// /lite のデモ: 機能を選んで createSpreadsheetGrid でグリッドを作り直す。入れていない機能の prop / メソッドは何もしない。
//   どの機能でも違いが見えるよう、全機能の prop を常に渡している(入れていない機能の分は何も起きない)。
//   作ったコンポーネントは機能の組み合わせごとにモジュール直下の Map に置く(描画のたびに作ると状態が消えるため)。
import { useMemo, useRef, useState } from 'react';
import {
  createSpreadsheetGrid,
  standardFeatures,
  findFeature,
  fillHandleFeature,
  columnReorderFeature,
  rowDragFeature,
  scrollHintFeature,
  columnAutosizeFeature,
  totalRowFeature,
  imeDirectInputFeature,
  contextMenuFeature,
  conditionalFormatFeature,
  selectionAggregatesFeature,
  motionExtrasFeature,
  exportFeature,
  columnMenuFeature,
  toolPanelFeature,
  autoHeightFeature,
  filteringFeature,
  serverSideFeature,
  labelRowFeature,
  groupingFeature,
  numberFormatter,
  type GridColumn,
  type GridFeatures,
  type ServerSideDataSource,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid/lite';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';
import '@ishibashi0112/spreadsheet-grid/style.css';
import { trDeep } from '@/lib/demo-text';
import type { Lang } from '@/lib/i18n';
import { useT } from '@/lib/use-lang';

type FeatureKey = keyof GridFeatures;

// 機能の一覧(サイズは API リファレンスの表と同じ。esbuild・gzip の初期 JS の増分)。
// 変更(英語版): 名前と試し方に英語(labelEn / howToEn)。
const FEATURES: {
  key: FeatureKey;
  part: NonNullable<GridFeatures[FeatureKey]>;
  label: string;
  size: string;
  howTo: string;
  labelEn: string;
  howToEn: string;
}[] = [
  { key: 'filtering', part: filteringFeature, label: 'フィルター', size: '+13.8KB', howTo: '上部の検索欄 / 列メニューの「フィルター…」', labelEn: 'Filtering', howToEn: 'Search box at the top / "Filter…" in the column menu' },
  { key: 'columnMenu', part: columnMenuFeature, label: '列メニュー', size: '+3.5KB', howTo: '列見出しの右端のボタン(ソート・固定)', labelEn: 'Column menu', howToEn: 'Button at the right of a column header (sort, pin)' },
  { key: 'toolPanel', part: toolPanelFeature, label: 'ツールパネル', size: '+2.0KB', howTo: '「フィルター管理を開く」/ 列メニューの「列の表示」', labelEn: 'Tool panel', howToEn: '"Open filter manager" / "Show columns" in the column menu' },
  { key: 'columnAutosize', part: columnAutosizeFeature, label: '列幅の自動調整', size: '+2.5KB', howTo: '列見出しの境界をダブルクリック', labelEn: 'Column autosize', howToEn: 'Double-click a column header border' },
  { key: 'export', part: exportFeature, label: 'エクスポート', size: '+2.4KB', howTo: '「CSV を見る」', labelEn: 'Export', howToEn: '"Show CSV"' },
  { key: 'find', part: findFeature, label: 'セル内検索', size: '+3.8KB', howTo: 'グリッドをクリックして Ctrl / ⌘ + F、または「検索を開く」', labelEn: 'Find', howToEn: 'Click the grid and press Ctrl / ⌘ + F, or "Open find"' },
  { key: 'fillHandle', part: fillHandleFeature, label: 'フィルハンドル', size: '+9.3KB', howTo: '選択範囲の右下の四角を下へ引く', labelEn: 'Fill handle', howToEn: 'Drag the square at the bottom right of the selection down' },
  { key: 'columnReorder', part: columnReorderFeature, label: '列の並べ替え', size: '+6.0KB', howTo: '列見出しをドラッグ', labelEn: 'Column reordering', howToEn: 'Drag a column header' },
  { key: 'rowDrag', part: rowDragFeature, label: '行の並べ替え', size: '+5.3KB', howTo: '左端のつまみで行をドラッグ', labelEn: 'Row dragging', howToEn: 'Drag a row by the grip at the left' },
  { key: 'scrollHint', part: scrollHintFeature, label: 'スクロール位置', size: '+2.3KB', howTo: '縦にスクロールすると右に位置の目印', labelEn: 'Scroll hint', howToEn: 'Scroll down and a position marker appears at the right' },
  { key: 'totalRow', part: totalRowFeature, label: '合計行', size: '+1.7KB', howTo: '表の下端に合計行', labelEn: 'Total row', howToEn: 'A total row at the bottom of the table' },
  { key: 'imeDirectInput', part: imeDirectInputFeature, label: 'IME の直接入力', size: '+1.2KB', howTo: 'セルを選んで IME オンのまま打ち始める', labelEn: 'Direct IME input', howToEn: 'Select a cell and start typing with the IME on' },
  { key: 'contextMenu', part: contextMenuFeature, label: '右クリックメニュー', size: '+2.2KB', howTo: 'セルを右クリック', labelEn: 'Context menu', howToEn: 'Right-click a cell' },
  { key: 'conditionalFormat', part: conditionalFormatFeature, label: '条件付き書式', size: '+1.3KB', howTo: '数量の帯・状態のチップ', labelEn: 'Conditional formatting', howToEn: 'Bars in Qty, chips in Status' },
  { key: 'selectionAggregates', part: selectionAggregatesFeature, label: '選択範囲の集計', size: '+2.2KB', howTo: '数量を 2 セル以上選ぶと下に合計', labelEn: 'Selection totals', howToEn: 'Select two or more Qty cells and the sum shows below' },
  { key: 'motionExtras', part: motionExtrasFeature, label: '動きの追加分', size: '+1.5KB', howTo: 'コピーで点線 / 十字のホバー / 値の変更で光る', labelEn: 'Extra motion', howToEn: 'Marching ants on copy / crosshair hover / flash on change' },
  { key: 'autoHeight', part: autoHeightFeature, label: '行の高さの実測', size: '+1.2KB', howTo: '備考の長い文が折り返して行が伸びる', labelEn: 'Measured row height', howToEn: 'Long notes wrap and the row grows' },
  { key: 'serverSide', part: serverSideFeature, label: 'サーバーサイド', size: '+5.1KB', howTo: 'データを「サーバーサイド」にする(無いと通常の 300 行で動く)', labelEn: 'Server-side', howToEn: 'Set the data to "Server-side" (without it, the normal 300 rows are used)' },
  { key: 'labelRow', part: labelRowFeature, label: 'ラベル行', size: '+1.8KB', howTo: 'データを「ラベル行」にする', labelEn: 'Label rows', howToEn: 'Set the data to "Label rows"' },
  { key: 'grouping', part: groupingFeature, label: '行グルーピング', size: '+2.7KB', howTo: 'データを「グループ化」にする', labelEn: 'Row grouping', howToEn: 'Set the data to "Group by region"' },
];

const STANDARD_KEYS = Object.keys(standardFeatures) as FeatureKey[];
const ALL_KEYS = FEATURES.map((feature) => feature.key);

type LiteGrid = ReturnType<typeof createSpreadsheetGrid>;
const gridCache = new Map<string, LiteGrid>();

// 機能の組み合わせごとに 1 回だけ作る(同じ組み合わせへ戻したときは同じコンポーネント)。
function getGrid(keys: readonly FeatureKey[]): LiteGrid {
  const cacheKey = [...keys].sort().join(',');
  const cached = gridCache.get(cacheKey);
  if (cached !== undefined) return cached;
  const features: GridFeatures = {};
  for (const feature of FEATURES) {
    if (keys.includes(feature.key)) Object.assign(features, { [feature.key]: feature.part });
  }
  const grid = createSpreadsheetGrid({ features });
  gridCache.set(cacheKey, grid);
  return grid;
}

type Order = {
  id: number;
  kind?: 'label';
  region: string;
  product: string;
  status: string;
  qty: number;
  price: number;
  note: string;
};

const REGIONS = ['東日本', '西日本', '九州', '北海道'];
const PRODUCTS = ['六角ボルト', 'ナイロンナット', '平座金', 'ばね座金', '止め輪', 'ベアリング'];
const STATUSES = ['受注', '出荷済', '保留'];
const NOTES = [
  '',
  '至急',
  '先方の倉庫が改装中のため、納品は来月の第 2 週以降にしてほしいとの連絡あり。',
  '数量の変更があり得る',
  '前回の納品で梱包の破損があったので、今回は緩衝材を多めに入れて発送すること。担当者に要確認。',
];

const makeOrder = (i: number): Order => ({
  id: i + 1,
  region: REGIONS[(i * 7) % REGIONS.length],
  product: PRODUCTS[(i * 5) % PRODUCTS.length],
  status: STATUSES[(i * 7) % STATUSES.length],
  qty: (i * 37) % 500,
  price: 80 + ((i * 53) % 40) * 10,
  note: NOTES[(i * 11) % NOTES.length],
});

const CLIENT_ROWS: Order[] = Array.from({ length: 300 }, (_, i) => makeOrder(i));

// ラベル行を混ぜたデータ(地域ごとに見出し行を差し込む)。
const LABELED_ROWS: Order[] = REGIONS.flatMap((region, index) => [
  { id: -(index + 1), kind: 'label' as const, region, product: region, status: '', qty: 0, price: 0, note: '' },
  ...CLIENT_ROWS.filter((row) => row.region === region),
]);

const regionOptions = REGIONS.map((value) => ({ label: value, value }));
const statusOptions = STATUSES.map((value) => ({ label: value, value }));

// 追加(英語版): このデモの言葉の英語(英語のページでは行と列定義を trDeep で英語にする)。
const EN_WORDS: Record<string, string> = {
  東日本: 'East',
  西日本: 'West',
  九州: 'Kyushu',
  北海道: 'Hokkaido',
  ナイロンナット: 'Nylon nut',
  ばね座金: 'Spring washer',
  止め輪: 'Retaining ring',
  受注: 'Ordered',
  出荷済: 'Shipped',
  保留: 'On hold',
  至急: 'Urgent',
  '先方の倉庫が改装中のため、納品は来月の第 2 週以降にしてほしいとの連絡あり。':
    'The customer says their warehouse is being renovated, so please deliver in the second week of next month or later.',
  数量の変更があり得る: 'The quantity may change',
  '前回の納品で梱包の破損があったので、今回は緩衝材を多めに入れて発送すること。担当者に要確認。':
    'The packaging was damaged on the last delivery, so ship with extra cushioning this time. Check with the person in charge.',
  地域: 'Region',
  品名: 'Item',
  状態: 'Status',
  数量: 'Qty',
  単価: 'Unit price',
  備考: 'Notes',
};

const makeColumns = (groupByRegion: boolean): GridColumn<Order>[] => [
  { key: 'id', title: 'No.', width: 70, align: 'right', readOnly: true, aggFunc: 'count' },
  { key: 'region', title: '地域', width: 100, filterType: 'set', filterOptions: regionOptions, rowGroup: groupByRegion },
  { key: 'product', title: '品名', width: 150, filterType: 'text' },
  {
    key: 'status',
    title: '状態',
    width: 110,
    filterType: 'set',
    filterOptions: statusOptions,
    editor: { type: 'select', options: statusOptions },
    conditionalFormat: { chips: { 受注: 'info', 出荷済: 'good', 保留: 'warning' } },
  },
  {
    key: 'qty',
    title: '数量',
    width: 120,
    align: 'right',
    filterType: 'number',
    aggFunc: 'sum',
    editor: { type: 'number', min: 0 },
    conditionalFormat: { dataBar: {} },
  },
  { key: 'price', title: '単価', width: 110, align: 'right', aggFunc: 'avg', valueFormatter: numberFormatter() },
  { key: 'note', title: '備考', width: 260, autoHeight: true },
];

// サーバーサイドのデータ(このページの中だけで返す。並べ替えと検索欄だけ反映する)。
// 変更(英語版): 言語ごとに 1 つ(英語のページは英語の行)。
const serverDataSources: Partial<Record<Lang, ServerSideDataSource<Order>>> = {};
function getServerDataSource(lang: Lang): ServerSideDataSource<Order> {
  const cached = serverDataSources[lang];
  if (cached !== undefined) return cached;
  const serverRows: Order[] = trDeep(lang, Array.from({ length: 20_000 }, (_, i) => makeOrder(i)), EN_WORDS).slice();
  const source: ServerSideDataSource<Order> = {
    getRows: async ({ startIndex, endIndex, query, signal }) => {
      await new Promise((resolve) => setTimeout(resolve, 250));
      if (signal.aborted) throw new DOMException('aborted', 'AbortError');
      const text = query.globalText?.trim() ?? '';
      let rows = text === '' ? serverRows : serverRows.filter((row) => row.product.includes(text) || row.note.includes(text));
      const sort = query.sort?.[0];
      if (sort !== undefined) {
        const key = sort.columnKey as keyof Order;
        const sign = sort.direction === 'asc' ? 1 : -1;
        rows = [...rows].sort((a, b) => ((a[key] ?? '') > (b[key] ?? '') ? sign : (a[key] ?? '') < (b[key] ?? '') ? -sign : 0));
      }
      return { rows: rows.slice(startIndex, endIndex), totalRowCount: rows.length };
    },
    updateRows: async ({ updates }) => {
      await new Promise((resolve) => setTimeout(resolve, 250));
      for (const update of updates) {
        const index = serverRows.findIndex((row) => row.id === update.row.id);
        if (index !== -1) serverRows[index] = update.row;
      }
    },
    initialRowCount: serverRows.length,
    blockSize: 100,
  };
  serverDataSources[lang] = source;
  return source;
}

type DataMode = 'client' | 'label' | 'group' | 'server';

const buttonClass = 'rounded-md border px-2 py-1 hover:bg-fd-accent';

export function LiteDemo() {
  const { lang, t } = useT();
  const [keys, setKeys] = useState<FeatureKey[]>(STANDARD_KEYS);
  const [mode, setMode] = useState<DataMode>('client');
  const [clientRows, setClientRows] = useState<Order[]>(() => trDeep(lang, CLIENT_ROWS, EN_WORDS));
  const [labeledRows, setLabeledRows] = useState<Order[]>(() => trDeep(lang, LABELED_ROWS, EN_WORDS));
  const [csv, setCsv] = useState('');
  const gridRef = useRef<SpreadsheetGridHandle<Order>>(null);

  const Grid = getGrid(keys);
  const columns = useMemo(() => trDeep(lang, makeColumns(mode === 'group'), EN_WORDS), [mode, lang]);
  const [columnOrder, setColumnOrder] = useState<GridColumn<Order>[] | null>(null);
  const shownColumns = columnOrder ?? columns;

  const toggle = (key: FeatureKey) => {
    setKeys((current) => (current.includes(key) ? current.filter((k) => k !== key) : [...current, key]));
    setCsv('');
  };
  const choose = (next: FeatureKey[]) => {
    setKeys(next);
    setCsv('');
  };
  const changeMode = (next: DataMode) => {
    setMode(next);
    setColumnOrder(null);
    setCsv('');
  };

  const rows = mode === 'label' ? labeledRows : clientRows;
  const onRowsChange = mode === 'label' ? setLabeledRows : setClientRows;
  // 機能のキーと構成をキーにして作り直す(機能の組み合わせやデータの渡し方を変えたら状態を捨てる)。
  const gridKey = `${[...keys].sort().join(',')}|${mode}`;

  return (
    <div className="not-prose flex flex-col gap-3 text-sm">
      <div className="flex flex-col gap-2 rounded-md border p-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium">{t('機能:', 'Features:')}</span>
          <button type="button" className={buttonClass} onClick={() => choose([])}>
            {t('なし', 'None')}
          </button>
          <button type="button" className={buttonClass} onClick={() => choose(STANDARD_KEYS)}>
            standardFeatures
          </button>
          <button type="button" className={buttonClass} onClick={() => choose(ALL_KEYS)}>
            {t('すべて(全部入りと同じ)', 'All (same as the full build)')}
          </button>
          <span className="text-fd-muted-foreground">
            {keys.length} / 20 {t('機能', 'features')}
          </span>
        </div>
        <div className="grid gap-x-4 gap-y-1 sm:grid-cols-2">
          {FEATURES.map((feature) => (
            <label key={feature.key} className="flex items-start gap-1.5" title={t(feature.howTo, feature.howToEn)}>
              <input
                type="checkbox"
                className="mt-1"
                checked={keys.includes(feature.key)}
                onChange={() => toggle(feature.key)}
              />
              <span>
                {t(feature.label, feature.labelEn)} <code className="text-xs">{feature.key}</code>{' '}
                <span className="text-xs text-fd-muted-foreground">
                  {feature.size} · {t(feature.howTo, feature.howToEn)}
                </span>
              </span>
            </label>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-1">
          {t('データ:', 'Data:')}
          <select
            className="rounded-md border bg-transparent px-2 py-1"
            value={mode}
            onChange={(event) => changeMode(event.target.value as DataMode)}
          >
            <option value="client">{t('通常(300 行)', 'Normal (300 rows)')}</option>
            <option value="label">{t('ラベル行を混ぜる', 'Label rows')}</option>
            <option value="group">{t('地域でグループ化', 'Group by region')}</option>
            <option value="server">{t('サーバーサイド(2 万行)', 'Server-side (20,000 rows)')}</option>
          </select>
        </label>
        <button type="button" className={buttonClass} onClick={() => gridRef.current?.openFind(t('ボルト', 'bolt'))}>
          {t('検索を開く', 'Open find')}
        </button>
        <button type="button" className={buttonClass} onClick={() => gridRef.current?.openFilterManager()}>
          {t('フィルター管理を開く', 'Open filter manager')}
        </button>
        <button type="button" className={buttonClass} onClick={() => setCsv(gridRef.current?.exportCsv() ?? '')}>
          {t('CSV を見る', 'Show CSV')}
        </button>
      </div>
      <Grid
        key={gridKey}
        ref={gridRef}
        rows={rows}
        onRowsChange={onRowsChange}
        // dataSource があれば rows は使われない(serverSide が入っていなければ dataSource が外れて rows で動く)
        dataSource={mode === 'server' ? getServerDataSource(lang) : undefined}
        columns={shownColumns}
        onColumnsChange={setColumnOrder}
        rowKeyGetter={(row) => row.id}
        height={420}
        theme="class"
        enableGlobalFilter
        find
        fillHandle
        enableRowDrag={mode === 'client'}
        scrollHint
        totalRow={mode === 'server' ? undefined : { label: t('合計', 'Total') }}
        localeText={lang === 'en' ? localeTextEn : undefined}
        imeDirectInput
        enableContextMenu
        highlightChanges
        hoverHighlight="cross"
        autoHeight={mode !== 'server'}
        labelRow={
          mode === 'label'
            ? { isLabelRow: (row) => row.kind === 'label', getLabel: (row) => t(`${row.region}地区`, `${row.region} area`), sticky: true }
            : undefined
        }
      />
      {csv === '' ? (
        <p className="text-fd-muted-foreground">
          {t(
            '入れていない機能の prop やボタンは何も起きません(開発ビルドではコンソールに足すべき機能の警告が出ます。このサイトは本番ビルドなので出ません)。',
            'Props and buttons for features you left out do nothing (in a development build, the console warns which feature to add; this site is a production build, so it does not).',
          )}
        </p>
      ) : (
        <pre className="max-h-40 overflow-auto rounded border bg-gray-50 p-2 text-xs dark:bg-gray-900">
          {csv.split('\r\n').slice(0, 6).join('\n')}
        </pre>
      )}
    </div>
  );
}