'use client';

// Props プレイグラウンド: 主要 props をその場で切り替えて挙動を試せる操作環境。
// 選択内容は下部の JSX スニペットへリアルタイム反映される(コピー可)。
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  SpreadsheetGrid,
  numberFormatter,
  type DetailRowOptions,
  type GetFilterOptionsParams,
  type GridCellNote,
  type GridCellRef,
  type GridChangesSummary,
  type GridColumn,
  type GridColumnGroup,
  type GridDensity,
  type GridGlobalFilterMatch,
  type GridMotion,
  type GridTheme,
  type RowSelectionMode,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';
import '@ishibashi0112/spreadsheet-grid/style.css';
import dynamic from 'next/dynamic';
import type { Lang } from '@/lib/i18n';
import { useLang } from '@/lib/use-lang';

// 追加(1.14.0): AI エージェントの道具の操作盤。入口 /ai を読み込むので、トグルを入れたときだけ読み込む。
const AgentToolsConsole = dynamic(() => import('../demo/agent-tools-console').then((m) => m.AgentToolsConsole), {
  ssr: false,
  loading: () => <AgentToolsLoading />,
}) as typeof import('../demo/agent-tools-console').AgentToolsConsole;

function AgentToolsLoading() {
  const lang = useLang();
  return <p className="text-sm text-fd-muted-foreground">{lang === 'en' ? 'Loading…' : '読み込み中…'}</p>;
}

type Row = {
  id: number;
  // ラベル行(見出し / 区切り行)の目印。labelRow トグル ON のとき 20 行ごとに差し込む(id は負値で一意にする)。
  kind?: 'label';
  name: string;
  category: string;
  status: string;
  qty: number;
  price: number;
  registered: string;
  active: boolean;
  // 追加(1.11.0): 時刻・日時のエディタ(dateTimeEditors のトグル)と複数選択(multiSelect のトグル)の列の値。
  shipTime?: string | null;
  checkedAt?: string | null;
  tags?: string[];
};

// 追加(英語版 2026-12-05): 表の中の言葉(列の名前・カテゴリ・状態・タグ・見本の行・メモ)。英語のページ(/en/playground)では
//   同じ形・同じ種の表を英語の言葉で作る。日本語のページは今までと同じ表。
type Words = {
  categories: string[];
  // 受注 / 出荷準備 / 出荷済 / キャンセル の順(並びで意味を決める: [0] = 受注、[2] = 出荷済、[3] = キャンセル)。
  statuses: string[];
  tags: { value: string; label: string }[];
  titles: Record<'name' | 'category' | 'status' | 'qty' | 'price' | 'registered' | 'active' | 'shipTime' | 'checkedAt' | 'tags', string>;
  groups: Record<'item' | 'order' | 'amount', string>;
  sample: (category: string, n: number) => string;
  longSample: (category: string, n: number) => string;
  added: string;
  target: string;
  lastYear: string;
  section: (n: number, first: number, last: number) => string;
  noteLowPrice: string;
  noteLowStock: string;
  blank: string;
  review: string;
  approval: string;
  detail: Record<'close' | 'category' | 'status' | 'subtotal' | 'registered', string>;
  money: (amount: number) => string;
};

const WORDS: Record<Lang, Words> = {
  ja: {
    categories: ['家電', '食品', '衣料', '書籍', '雑貨'],
    statuses: ['受注', '出荷準備', '出荷済', 'キャンセル'],
    tags: [
      { value: 'sale', label: 'セール' },
      { value: 'new', label: '新商品' },
      { value: 'gift', label: 'ギフト' },
      { value: 'limited', label: '数量限定' },
      { value: 'eco', label: 'エコ' },
      { value: 'bulk', label: 'まとめ買い' },
    ],
    titles: {
      name: '商品名',
      category: 'カテゴリ',
      status: '状態',
      qty: '数量',
      price: '単価',
      registered: '登録日',
      active: '有効',
      shipTime: '出荷時刻',
      checkedAt: '確認日時',
      tags: 'タグ',
    },
    groups: { item: '商品', order: '受注', amount: '数と値段' },
    sample: (category, n) => `${category} サンプル ${n}`,
    longSample: (category, n) => `${category} サンプル ${n}(季節限定のまとめ買いセット。倉庫 B の棚 3 から出荷します)`,
    added: '雑貨 サンプル(追加)',
    target: '目標',
    lastYear: '前年',
    section: (n, first, last) => `第 ${n} 節(ID ${first} 〜 ${last})`,
    noteLowPrice: '販売単価が 300 円未満です。\n仕入単価を確認してください。',
    noteLowStock: '在庫が少なくなっています。',
    blank: '(空白)',
    review: '確認中',
    approval: '要承認',
    detail: { close: '閉じる', category: 'カテゴリ', status: '状態', subtotal: '小計', registered: '登録日' },
    money: (amount) => `${amount.toLocaleString('ja-JP')} 円`,
  },
  en: {
    categories: ['Appliances', 'Food', 'Clothing', 'Books', 'Goods'],
    statuses: ['Ordered', 'Packing', 'Shipped', 'Canceled'],
    tags: [
      { value: 'sale', label: 'Sale' },
      { value: 'new', label: 'New' },
      { value: 'gift', label: 'Gift' },
      { value: 'limited', label: 'Limited' },
      { value: 'eco', label: 'Eco' },
      { value: 'bulk', label: 'Bulk' },
    ],
    titles: {
      name: 'Product',
      category: 'Category',
      status: 'Status',
      qty: 'Qty',
      price: 'Unit price',
      registered: 'Registered',
      active: 'Active',
      shipTime: 'Ship time',
      checkedAt: 'Checked at',
      tags: 'Tags',
    },
    groups: { item: 'Product', order: 'Order', amount: 'Qty & price' },
    sample: (category, n) => `${category} sample ${n}`,
    longSample: (category, n) => `${category} sample ${n} (seasonal bundle, limited time; ships from warehouse B, shelf 3)`,
    added: 'Goods sample (added)',
    target: 'Target',
    lastYear: 'Last year',
    section: (n, first, last) => `Section ${n} (ID ${first} – ${last})`,
    noteLowPrice: 'The selling price is under 300 yen.\nCheck the purchase price.',
    noteLowStock: 'Stock is running low.',
    blank: '(Blank)',
    review: 'In review',
    approval: 'Needs approval',
    detail: { close: 'Close', category: 'Category', status: 'Status', subtotal: 'Subtotal', registered: 'Registered' },
    money: (amount) => `¥${amount.toLocaleString('en-US')}`,
  },
};

// 単価の表示整形。合計行 ON のときは平均の小数を 1 桁に丸める版へ差し替える(単価は整数なのでデータ行の見た目は同じ)。
const priceFormatter = numberFormatter<Row>();
const priceFormatterForTotal = numberFormatter<Row>({ maximumFractionDigits: 1 });

// 言葉で決まる列定義・グループ・固定行・展開行。言語ごとに 1 回だけ作る(参照を変えないため)。
function makeData(w: Words) {
  const [ordered, packing, shipped, canceled] = w.statuses;
  // 追加(1.11.0): トグルで足す列(時刻・日時のエディタ = 出荷の時刻 / 確認日時、複数選択 = タグ)。列は state に持つので、
  //   トグルを外したら除き、入れたら末尾に足す(並べ替えた位置は state に残る)。
  const dateTimeColumns: GridColumn<Row>[] = [
    { key: 'shipTime', title: w.titles.shipTime, width: 90, editable: true, editor: { type: 'time', picker: 'list', step: 30 } },
    {
      key: 'checkedAt',
      title: w.titles.checkedAt,
      width: 160,
      editable: true,
      filterType: 'auto',
      editor: { type: 'datetime', defaultTime: '09:00', timeInput: true },
    },
  ];
  const multiSelectColumns: GridColumn<Row>[] = [
    { key: 'tags', title: w.titles.tags, width: 200, editable: true, filterType: 'set', editor: { type: 'select', multiple: true, options: w.tags } },
  ];
  // 初期の列定義。PlaygroundGrid では state に持ち onColumnsChange で controlled にする(列 D&D / 固定切替 / 表示切替 /
  //   列チューザーの並べ替えは controlled columns のときだけ有効 = ヘッダー右端の grip が出る)。
  const initialColumns: GridColumn<Row>[] = [
    { key: 'id', title: 'ID', width: 80, align: 'right', pinned: 'left' },
    { key: 'name', title: w.titles.name, width: 180, filterType: 'text', editable: true },
    { key: 'category', title: w.titles.category, width: 110, filterType: 'set' },
    {
      key: 'status',
      title: w.titles.status,
      width: 120,
      filterType: 'set',
      editable: true,
      editor: {
        type: 'select',
        options: w.statuses.map((v) => ({ label: v, value: v })),
      },
    },
    {
      key: 'qty',
      title: w.titles.qty,
      // 変更(2026-12-04): 100,000 行の合計(8 桁)が合計行で切れない幅に。
      width: 116,
      align: 'right',
      filterType: 'number',
      editable: true,
      // min / integer はそのまま値の検査になる(validate なしで、負数や小数に印とメッセージ)。
      editor: { type: 'number', min: 0, integer: true },
    },
    {
      key: 'price',
      title: w.titles.price,
      width: 120,
      align: 'right',
      filterType: 'number',
      valueFormatter: priceFormatter,
      editable: true,
      editor: { type: 'number', min: 0 },
    },
    { key: 'registered', title: w.titles.registered, width: 130, filterType: 'date', editable: true, editor: { type: 'date' } },
    { key: 'active', title: w.titles.active, width: 80, align: 'center', editable: true, editor: { type: 'checkbox' } },
  ];
  // 追加(1.6.0): 列のグループ(columnGroups)。ON で「商品」(商品名 / カテゴリ)と「受注」(状態 + 「数と値段」= 数量 / 単価)の
  //   見出しの段を足す。「受注」は開閉でき、閉じると状態だけを残す。ID・登録日・有効はグループに入らないので上まで伸びる。
  const columnGroups: GridColumnGroup[] = [
    { key: 'item', title: w.groups.item, children: ['name', 'category'] },
    {
      key: 'order',
      title: w.groups.order,
      collapsible: { keep: ['status'] },
      children: ['status', { key: 'amount', title: w.groups.amount, children: ['qty', 'price'] }],
    },
  ];
  // 固定行(pinnedTopRows / pinnedBottomRows)の行。本体とは別の配列で、id は本体と重ならない負値。
  const pinnedTop: Row[] = [{ id: -1001, name: w.target, category: '', status: '', qty: 300, price: 1500, registered: '', active: true }];
  const pinnedBottom: Row[] = [{ id: -1002, name: w.lastYear, category: '', status: '', qty: 240, price: 1350, registered: '', active: false }];
  const chips = {
    [ordered]: 'info',
    [packing]: 'warning',
    [shipped]: 'good',
    [canceled]: { tone: 'critical', icon: true },
  } as const satisfies Record<string, 'info' | 'warning' | 'good' | { tone: 'critical'; icon: true }>;
  // 展開行のカード(detailRow.render)。行の内訳を簡単な定義リストで見せる。
  const detailRow: DetailRowOptions<Row> = {
    height: 160,
    render: ({ row, collapse }) => (
      <div className="flex h-full flex-col gap-2 text-sm">
        <div className="flex items-center justify-between">
          <strong>
            #{row.id} {row.name}
          </strong>
          <button
            type="button"
            className="rounded-md border px-2 py-0.5 text-xs hover:bg-fd-accent"
            onClick={collapse}
          >
            {w.detail.close}
          </button>
        </div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
          <dt className="text-fd-muted-foreground">{w.detail.category}</dt>
          <dd>{row.category}</dd>
          <dt className="text-fd-muted-foreground">{w.detail.status}</dt>
          <dd>{row.status}</dd>
          <dt className="text-fd-muted-foreground">{w.detail.subtotal}</dt>
          <dd>{w.money(row.qty * row.price)}</dd>
          <dt className="text-fd-muted-foreground">{w.detail.registered}</dt>
          <dd>{row.registered}</dd>
        </dl>
      </div>
    ),
  };
  return { words: w, dateTimeColumns, multiSelectColumns, initialColumns, columnGroups, pinnedTop, pinnedBottom, chips, detailRow };
}

const DATA = { ja: makeData(WORDS.ja), en: makeData(WORDS.en) } satisfies Record<Lang, ReturnType<typeof makeData>>;

// 追加(1.9.0): ツリーデータ(treeData)の親。25 行ごとの行(ID 1・26・51…)を一番上に、その間の 5 行ごとの行を 2 段目に、
//   残りをその下(3 段目)に置く(ID 2〜5 の親は 1、7〜10 の親は 6)。ラベル行は一番上(ツリーデータが勝ち、ラベル行は効かない)。
const playgroundTreeParent = (row: Row): number | null => {
  if (row.kind === 'label' || row.id < 1) return null;
  const offset25 = (row.id - 1) % 25;
  if (offset25 === 0) return null;
  const offset5 = (row.id - 1) % 5;
  return offset5 === 0 ? row.id - offset25 : row.id - offset5;
};
const PLAYGROUND_TREE_DATA = { getParentKey: playgroundTreeParent, column: 'name' };

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// longNames: auto-height を試すとき、3 行に 1 行の商品名を長くする(列幅 180px で折り返して行が伸びる)。
function buildRows(count: number, longNames: boolean, w: Words): Row[] {
  const rand = mulberry32(42);
  const rows: Row[] = new Array(count);
  for (let i = 0; i < count; i++) {
    const category = w.categories[Math.floor(rand() * w.categories.length)];
    const month = 1 + Math.floor(rand() * 12);
    const day = 1 + Math.floor(rand() * 28);
    rows[i] = {
      id: i + 1,
      name: longNames && i % 3 === 1 ? w.longSample(category, i + 1) : w.sample(category, i + 1),
      category,
      status: w.statuses[Math.floor(rand() * w.statuses.length)],
      qty: Math.floor(rand() * 500),
      price: (1 + Math.floor(rand() * 300)) * 10,
      registered: `2026-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
      active: rand() > 0.3,
      shipTime: i % 4 === 3 ? null : `${String(9 + (i % 9)).padStart(2, '0')}:${i % 2 === 0 ? '00' : '30'}`,
      checkedAt: i % 3 === 2 ? null : `2026-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}T${String(8 + (i % 10)).padStart(2, '0')}:00`,
      tags: w.tags.filter((_, t) => (i + t) % 4 === 0 || (i * 7 + t) % 9 === 0).map((tag) => tag.value),
    };
  }
  return rows;
}

// ラベル行(見出し行)を 20 行ごとに差し込む。見出し行は rows に混在させ、labelRow.isLabelRow で識別する。
const LABEL_ROW_INTERVAL = 20;
function insertLabelRows(rows: Row[], w: Words): Row[] {
  const out: Row[] = [];
  for (let i = 0; i < rows.length; i++) {
    if (i % LABEL_ROW_INTERVAL === 0) {
      const section = i / LABEL_ROW_INTERVAL + 1;
      const last = Math.min(i + LABEL_ROW_INTERVAL, rows.length);
      out.push({
        id: -section,
        kind: 'label',
        name: w.section(section, rows[i].id, rows[last - 1].id),
        category: '',
        status: '',
        qty: 0,
        price: 0,
        registered: '',
        active: false,
      });
    }
    out.push(rows[i]);
  }
  return out;
}

type Settings = {
  theme: GridTheme;
  density: GridDensity;
  // モーション(アニメーション)。'auto' は OS の「視差効果を減らす」を尊重、'off' で全停止。
  motion: GridMotion;
  // 行の並び替えアニメ(ソート / フィルター / rows 差し替えで行が滑る + 現れた行のフェードイン)。既定 true。
  animateRows: boolean;
  // Ctrl/Cmd+C 後のコピー範囲の動く点線。既定 true。
  showCopyRange: boolean;
  // ホバーの強調範囲。'row'(既定)/ 'cross'(列ヘッダー・行番号・同じ列も染めるクロスヘア)。
  hoverHighlight: 'row' | 'cross';
  // 変更セルのフラッシュ + 数値のカウントアップ。ON でグリッド上に「外部更新」ボタンを出す。
  highlightChanges: boolean;
  height: number;
  rowCount: number;
  showTopBar: boolean;
  showBottomBar: boolean;
  // 2 セル以上を選んだときの平均 / データの個数 / 合計(既定 true)。
  showSelectionAggregates: boolean;
  showFilterChipBar: boolean;
  // グリッドの文言を英語に(localeText に /locales/en の localeTextEn。既定は日本語)。
  english: boolean;
  enableSorting: boolean;
  enableColumnFilter: boolean;
  enableGlobalFilter: boolean;
  // グローバルフィルターが照らし合わせる文字(1.1.0)。'value'(既定)= 値の文字 / 'display' = 画面の文字(単価の「1,200」など)/ 'both'。
  globalFilterMatch: GridGlobalFilterMatch;
  enableColumnMenu: boolean;
  enableRangeSelection: boolean;
  enableUndoRedo: boolean;
  enableClearOnDelete: boolean;
  readOnly: boolean;
  dimReadOnlyCells: boolean;
  showValidationMarks: boolean;
  enableRowSelection: boolean;
  rowSelectionMode: RowSelectionMode;
  enableSelectAllRows: boolean;
  scrollHint: boolean;
  // scrollHint のデータ量ゲート(minRows)。行数プリセット(100 / 1,000 / 100,000)と
  // 組み合わせると「しきい値未満では自動 OFF」を体験できる。
  scrollHintMinRows: number;
  // 展開行(Master/Detail)。ON でトグル列が先頭に入り、行の直下にカードを開ける。
  detailRow: boolean;
  // 行ドラッグ並び替え。ON でハンドル列(⋮⋮)が先頭に入り、行を上下へ動かせる(ソート / フィルター中は無効)。
  enableRowDrag: boolean;
  // 行ドラッグの表示方式。'ghost'(既定 = ゴースト + ガイド線)/ 'live'(掴んだ行が追従し周りの行が退避)。
  rowDragMotion: 'ghost' | 'live';
  // 列ドラッグ(列ヘッダーの grip)の表示方式。'ghost'(既定 = ゴースト + 縦線)/ 'live'(掴んだ列が追従し周りの列が退避)。
  columnDragMotion: 'ghost' | 'live';
  // ラベル行(見出し / 区切り行)。ON で rows に 20 行ごとの見出し行を混在させ、全幅の帯で描く。
  labelRow: boolean;
  // ラベル行の縦スクロール固定(現在セクションの見出しをヘッダー直下に固定)。
  labelRowSticky: boolean;
  // 手動フィルター / 手動ソート。ON でフィルター / ソートの UI と状態は動くが、行の絞り込み / 並べ替えは行わない
  // (絞り込み済みの rows をサーバから受け取る構成向け)。
  manualFiltering: boolean;
  manualSorting: boolean;
  // 候補の非同期取得(getFilterOptions)。ON で set 列の候補を 700ms 遅延 + 先頭 3 件で打ち切って返す疑似 DB から取る。
  asyncFilterOptions: boolean;
  // セル操作の通知(onCellClick / onCellDoubleClick / onActiveCellChange / onPasteSkipped)。ON でグリッド下にイベントログを出す。
  cellEventLog: boolean;
  // セルのメモ(GridColumn.cellNote)。ON で単価 / 数量の列にメモ(右上の印 + ツールチップ)を出す。
  cellNote: boolean;
  // IME オンのままの直接入力。ON でセルを選んだまま日本語を打ち始められる(Windows + MS-IME の実機確認用)。
  imeDirectInput: boolean;
  // セル内検索。ON で Ctrl/Cmd+F(グリッドにフォーカス)または右上の検索バーでヒットを強調 + 順送り。
  find: boolean;
  // 追加(1.12.0): 検索と置換(find={{ replace: true }})。ON で検索バーに置換の段(▸ / Ctrl+H)。find が OFF でも ON にする。
  findReplace: boolean;
  // 追加(1.12.0): 書式つきのコピー(copyFormat="rich")。ON で Ctrl+C が罫線・色の付いた表も書く(Excel やメールに貼る)。
  richCopy: boolean;
  // 追加(1.13.0): 差分の表示(trackChanges={{ baseline }})。ON にした時点の行を比べる相手にし、削除の行も出す(showRemoved)。
  //   上に ▲ ▼(goToPrevChange / goToNextChange)・「比べる相手を今の行にする」・「選んだ行を消す」のボタン。
  diffView: boolean;
  // 追加(1.13.0): 差分の表示の changedOnly(変更のある行だけ)と showOriginal(前の値も並べる)。
  diffChangedOnly: boolean;
  diffShowOriginal: boolean;
  // 追加(1.13.0): 範囲の飾り(rangeDecorations)。ON で「確認中」(塗り)と「要承認」(破線)の枠と名札を出し、上のボタンで
  //   「確認中」を 1 行ずつ下へ動かす(枠が滑る)。
  rangeDecorations: boolean;
  // 追加(1.14.0): AI エージェントの道具(/ai の useGridAgentTools)。ON で表の下に道具を呼ぶ操作盤を出す(グリッドの props は変えない)。
  agentTools: boolean;
  // 追加(1.12.0): コピーの先頭に列の名前の行(copyHeaders。列のグループの段も)。
  copyHeaders: boolean;
  // 条件付き書式。ON で数量にデータバー、単価にカラースケール、状態に状態チップを付ける。
  conditionalFormat: boolean;
  // 合計行。ON で表の下端に合計行を固定し、商品名 = 個数 / 数量 = 合計 / 単価 = 平均を出す(列の aggFunc)。
  totalRow: boolean;
  // 固定行(1.1.0)。ON で上に「目標」、下に「前年」の行を固定する(表示だけ。本体とは別の配列 pinnedTopRows / pinnedBottomRows)。
  pinnedRows: boolean;
  // 追加(1.15.0): ページ送り(pagination)。ON で 1 ページ 50 行に区切り、下部バーの右にページ送りを出す。
  pagination: boolean;
  // 追加(1.17.0): 見出しのフィルター欄(headerFilters)。'on' で列見出しの下に列ごとのフィルターの欄、'operators' は欄の左に条件の
  //   ボタン(以上・含む・で始まる など)も出す。
  headerFilters: 'off' | 'on' | 'operators';
  // 追加(1.17.0): 1 つの列に 2 つの条件(filterConditions={2})。ON で列フィルターの画面に「＋ 条件を追加」を出す。
  filterConditions: boolean;
  // 追加(1.16.0): セルの結合(列の spanRows)。ON でカテゴリと状態の列の同じ値の続く行を縦に 1 つのセルにする
  //   (カテゴリで並べ替えると結合が見える)。
  cellSpan: boolean;
  // 追加(1.15.0): 読み込み中の表示(loading)。ON で表を薄くして列見出しの下に動く線を出し、編集を止める(行があるとき)。
  loading: boolean;
  // フィルハンドル。ON で選択範囲の右下の四角を引いて連続データ / コピーで埋める(readOnly では出ない)。
  fillHandle: boolean;
  // 列見出しの寄せ(GridColumn.headerAlign)。'follow' は未指定(列の align に合わせる = 既定)、ほかは全列へ書く。
  headerAlign: 'follow' | 'left' | 'center' | 'right';
  // 行の高さを中身に合わせる(autoHeight)。ON で商品名の列が折り返し、3 行に 1 行の長い商品名で行が伸びる。
  autoHeight: boolean;
  // 伸びた行での縦の揃え(verticalAlign)。'unset' は未指定(auto-height の列は上、ほかは真ん中 = 既定)。
  verticalAlign: 'unset' | 'top' | 'center';
  // 商品名の列を複数行のエディタで編集する(editor: { type: 'text', multiline: true, enterKey })。'off' は 1 行の入力欄(既定)。
  multilineEditor: 'off' | 'commit' | 'newline';
  // ダイアログ(素の <dialog> の showModal())の中にグリッドを置く。ON でグリッドの代わりに「ダイアログで開く」ボタンを出す。
  inDialog: boolean;
  // ポップアップ(列メニュー / 列フィルター / 右クリック / select の候補 / ツールパネル / ツールチップ)を描く場所。
  //   'auto'(既定)はグリッドを囲むダイアログの中、無ければ body。'body' はいつも body(ダイアログの後ろに隠れる)。
  popupContainer: 'auto' | 'body';
  // 追加(1.2.0): 1 つのセルのコピーを範囲へ貼ると範囲いっぱいに書く(Excel と同じ。既定 true)。false で左上に 1 回だけ。
  pasteFillsSelection: boolean;
  // 追加(1.2.0): 登録日(date)のエディタの strict。日付として読めない値(「2026年11月4日」「来週」)に印を付ける
  //   (数量・単価は min があるので、strict が無くても読めない値に印が付く)。
  strictEditors: boolean;
  // 追加(1.2.0): 並びが変わったときのアクティブセル。'position'(既定)は表示位置に残り、'row' は押した行に付いていく。
  activeCellFollows: 'position' | 'row';
  // 追加(1.2.0): 1 秒ごとに数量を外から書き換える(applyRows の undoable: false)。数量で並べ替えて activeCellFollows を試す。
  liveUpdates: boolean;
  // 追加(1.2.0): 合計行があるときの下の固定行の位置(pinnedBottomRowsPlacement)。
  pinnedBottomRowsPlacement: 'aboveTotal' | 'belowTotal';
  // 追加(1.6.0): 列のグループ(多段の列見出し。columnGroups)。
  columnGroups: boolean;
  // 追加(1.7.0): 検索できる選択エディタ(select の search)。ON で状態の列を打って絞れるようにし、カテゴリの列を
  //   候補に無い文字も入れられる選択(search + allowFreeText)にする。
  selectSearch: boolean;
  // 追加(1.8.0): 変更の追跡(trackChanges)。ON で直したセルに未保存の印を付け、上に保存済みにする / 取り消すのボタンと、
  //   右クリックメニューに「変更を取り消す」を出す(params.revertItems)。
  trackChanges: boolean;
  // 追加(1.9.0): ツリーデータ(treeData)。ON で 25 行ごとの行を一番上・5 行ごとの行を 2 段目にした 3 段の木にし、
  //   数量に子を持つ行の合計を出す(aggFunc: 'sum')。
  treeData: boolean;
  // 追加(1.10.0): 入力行(newRow)。ON で表の最後に入力行を出し、打つと行が増える(createRow で次の ID の行を作る)。
  newRow: boolean;
  // 追加(1.10.0): trackChanges={{ rows: true }}(変更の追跡が ON のとき)。足した行と消した行も数え、上に
  //   「選んだ行を消す」のボタンを出す。
  trackRowChanges: boolean;
  // 追加(1.10.0): Excel のキー(excelShortcuts)。ON で 7 つ(Ctrl+D / Ctrl+R / Ctrl+Enter / Ctrl+; / Shift+Space /
  //   Ctrl+Space / Ctrl+X)、OFF は既定(切り取りだけ)。
  excelShortcuts: boolean;
  // 追加(1.11.0): 時刻・日時・カレンダーの日付のエディタ。ON で登録日をカレンダー(picker: 'calendar')にし、出荷時刻
  //   (30 分ごとの時刻の一覧)と確認日時(カレンダーの下に時刻の入力欄)の列を足す。
  dateTimeEditors: boolean;
  // 追加(1.11.0): 複数選択(select の multiple)。ON でタグの列を足す(値は配列、セルはチップ)。
  multiSelect: boolean;
  // 追加(1.18.0): 右クリックの標準の項目(enableContextMenu="standard")。ON で切り取り・コピー・貼り付け・行の挿入と削除・
  //   内容を消す・メモ・この値で絞り込む・並び替え・変更の取り消しのメニュー(変更の追跡が ON なら取り消しの項目も)。
  standardContextMenu: boolean;
  // 追加(1.18.0): 画面で書けるメモ(cellNotes / onCellNotesChange)。ON で右クリックの「メモを追加」と Shift+F2 でセルにメモを書ける
  //   (最初から 1 つのメモ)。
  cellNotes: boolean;
  // 追加(1.19.0): 複数の範囲(multiRangeSelection)。ON で Ctrl / ⌘ を押しながら押すと範囲を足せる(範囲選択が ON のときだけ)。
  multiRangeSelection: boolean;
};

const DEFAULTS: Settings = {
  // 変更(段階 2 DU-13): サイトのライト / ダーク(<html class="dark">)に付いてくる 'class' を既定に。
  theme: 'class',
  density: 'standard',
  motion: 'auto',
  animateRows: true,
  showCopyRange: true,
  hoverHighlight: 'row',
  highlightChanges: false,
  height: 440,
  rowCount: 1_000,
  showTopBar: true,
  showBottomBar: true,
  showSelectionAggregates: true,
  showFilterChipBar: false,
  english: false,
  enableSorting: true,
  enableColumnFilter: true,
  enableGlobalFilter: true,
  globalFilterMatch: 'value',
  enableColumnMenu: true,
  enableRangeSelection: true,
  enableUndoRedo: true,
  enableClearOnDelete: true,
  readOnly: false,
  dimReadOnlyCells: false,
  showValidationMarks: true,
  enableRowSelection: false,
  rowSelectionMode: 'multiple',
  enableSelectAllRows: true,
  scrollHint: false,
  scrollHintMinRows: 0,
  detailRow: false,
  enableRowDrag: false,
  rowDragMotion: 'ghost',
  columnDragMotion: 'ghost',
  labelRow: false,
  labelRowSticky: true,
  manualFiltering: false,
  manualSorting: false,
  asyncFilterOptions: false,
  cellEventLog: false,
  cellNote: false,
  imeDirectInput: false,
  find: false,
  findReplace: false,
  richCopy: false,
  diffView: false,
  diffChangedOnly: false,
  diffShowOriginal: false,
  rangeDecorations: false,
  agentTools: false,
  copyHeaders: false,
  conditionalFormat: false,
  totalRow: false,
  pinnedRows: false,
  pagination: false,
  headerFilters: 'off',
  filterConditions: false,
  cellSpan: false,
  loading: false,
  fillHandle: false,
  headerAlign: 'follow',
  autoHeight: false,
  verticalAlign: 'unset',
  multilineEditor: 'off',
  inDialog: false,
  popupContainer: 'auto',
  pasteFillsSelection: true,
  strictEditors: false,
  activeCellFollows: 'position',
  liveUpdates: false,
  pinnedBottomRowsPlacement: 'aboveTotal',
  columnGroups: false,
  selectSearch: false,
  trackChanges: false,
  treeData: false,
  newRow: false,
  trackRowChanges: false,
  excelShortcuts: false,
  dateTimeEditors: false,
  multiSelect: false,
  standardContextMenu: false,
  cellNotes: false,
  multiRangeSelection: false,
};

// 追加(2026-12-04 デモの見直し): プリセット。押すと Settings をまとめて書き換え、そこからスイッチを 1 つずつ変えられる。
//   開いたときは「業務アプリ」。「標準」は今までの DEFAULTS(何も足さない素の表)。
type PresetId = 'plain' | 'business' | 'all' | 'ledger' | 'tree' | 'diff';
// 見た目だけの設定。今のプリセットを見分けるときに比べず、プリセットを押しても今の値を残す。
const LOOK_KEYS = ['theme', 'density', 'height', 'motion', 'english'] as const satisfies readonly (keyof Settings)[];
const BUSINESS_SETTINGS: Settings = {
  ...DEFAULTS,
  rowCount: 100_000,
  conditionalFormat: true,
  columnGroups: true,
  totalRow: true,
  fillHandle: true,
  find: true,
  trackChanges: true,
  standardContextMenu: true,
  multiRangeSelection: true,
  multiSelect: true,
  dateTimeEditors: true,
  scrollHint: true,
};
// 変更(英語版): 名前と説明に英語(labelEn / hintEn)。
const PRESETS: { id: PresetId; label: string; hint: string; labelEn: string; hintEn: string; settings: Settings }[] = [
  { id: 'plain', label: '標準', hint: '何も足さない素の表', labelEn: 'Standard', hintEn: 'The plain table, nothing added', settings: DEFAULTS },
  {
    id: 'business',
    label: '業務アプリ',
    hint: '色・集計・検索・未保存の印',
    labelEn: 'Business app',
    hintEn: 'Colors, totals, find, unsaved marks',
    settings: BUSINESS_SETTINGS,
  },
  {
    id: 'all',
    label: '全部のせ',
    hint: '一緒に使える機能をすべて',
    labelEn: 'Everything',
    hintEn: 'Every feature that works together',
    // ツリーデータ・ラベル行・差分の表示は、行のまとまり方や変更の追跡の見せ方が変わるので入れない(それぞれのプリセットで)。
    //   固定行は、多段の見出しと合計行に挟まれてデータの行が数行しか見えなくなるので入れない。
    settings: {
      ...BUSINESS_SETTINGS,
      hoverHighlight: 'cross',
      headerFilters: 'on',
      filterConditions: true,
      rangeDecorations: true,
      cellNote: true,
      cellNotes: true,
      newRow: true,
      trackRowChanges: true,
      findReplace: true,
      richCopy: true,
      excelShortcuts: true,
      imeDirectInput: true,
      selectSearch: true,
      showFilterChipBar: true,
      detailRow: true,
      enableRowDrag: true,
      enableRowSelection: true,
    },
  },
  { id: 'ledger', label: '帳票', hint: 'ラベル行と合計行', labelEn: 'Report', hintEn: 'Label rows and a total row', settings: { ...DEFAULTS, labelRow: true, labelRowSticky: true, totalRow: true, conditionalFormat: true } },
  { id: 'tree', label: 'ツリー', hint: '親子のある行と集計', labelEn: 'Tree', hintEn: 'Parent and child rows with totals', settings: { ...DEFAULTS, treeData: true, conditionalFormat: true, find: true } },
  // 差分は、最初の行を比べる相手にして、今の行に見本の変更を入れた表で始める(PlaygroundGrid の withSampleEdits)。
  { id: 'diff', label: '差分', hint: '前の版と比べて色で', labelEn: 'Diff', hintEn: 'Colors against the previous version', settings: { ...DEFAULTS, diffView: true } },
];
const DEFAULT_PRESET: PresetId = 'business';
const isLookKey = (key: string) => (LOOK_KEYS as readonly string[]).includes(key);
const sameAsPreset = (settings: Settings, preset: Settings) =>
  (Object.keys(preset) as (keyof Settings)[]).every((key) => isLookKey(key) || settings[key] === preset[key]);
const findPreset = (id: string | null) => PRESETS.find((preset) => preset.id === id);

// 差分のプリセットの見本: 元の行(比べる相手)から、数量を 1 つ・単価を 1 つ・状態を 1 つ変え、1 行消し、1 行足したもの。
function withSampleEdits(base: Row[], w: Words): Row[] {
  const rows = base
    .filter((row) => row.id !== 6)
    .map((row) =>
      row.id === 2 ? { ...row, qty: row.qty + 40 } : row.id === 4 ? { ...row, price: row.price + 300 } : row.id === 9 ? { ...row, status: w.statuses[2] } : row,
    );
  rows.splice(3, 0, {
    id: 100_001,
    name: w.added,
    category: w.categories[4],
    status: w.statuses[0],
    qty: 12,
    price: 980,
    registered: '2026-12-04',
    active: true,
    shipTime: null,
    checkedAt: null,
    tags: [],
  });
  return rows;
}

// 変更(英語版): コードの中のコメントと言葉(列の名前など)も言語に合わせる。
function buildSnippet(s: Settings, lang: Lang): string {
  const w = WORDS[lang];
  const t = (ja: string, en: string) => (lang === 'en' ? en : ja);
  const [ordered, packing, shipped, canceled] = w.statuses;
  const lines = [
    '<SpreadsheetGrid',
    '  rows={rows}',
    '  columns={columns}',
    '  onColumnsChange={setColumns}',
    '  onRowsChange={setRows}',
    '  rowKeyGetter={(row) => row.id}',
    `  height={${s.height}}`,
    `  theme="${s.theme}"`,
    `  density="${s.density}"`,
    `  motion="${s.motion}"`,
    // animateRows / showCopyRange は既定 true、hoverHighlight は既定 'row'、highlightChanges は既定 false のため、既定と違うときだけ載せる。
    ...(s.animateRows ? [] : ['  animateRows={false}']),
    ...(s.showCopyRange ? [] : ['  showCopyRange={false}']),
    ...(s.hoverHighlight === 'cross' ? ['  hoverHighlight="cross"'] : []),
    ...(s.highlightChanges ? ['  highlightChanges'] : []),
    `  showTopBar={${s.showTopBar}}`,
    `  showBottomBar={${s.showBottomBar}}`,
    // showSelectionAggregates は既定 true のため、OFF のときだけ載せる。
    ...(s.showSelectionAggregates ? [] : ['  showSelectionAggregates={false}']),
    `  showFilterChipBar={${s.showFilterChipBar}}`,
    ...(s.english ? ["  localeText={localeTextEn} // import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en'"] : []),
    `  enableSorting={${s.enableSorting}}`,
    `  enableColumnFilter={${s.enableColumnFilter}}`,
    `  enableGlobalFilter={${s.enableGlobalFilter}}`,
    ...(s.globalFilterMatch === 'value' ? [] : [`  globalFilterMatch="${s.globalFilterMatch}"`]),
    `  enableColumnMenu={${s.enableColumnMenu}}`,
    `  enableRangeSelection={${s.enableRangeSelection}}`,
    ...(s.multiRangeSelection && s.enableRangeSelection ? ['  multiRangeSelection'] : []),
    `  enableUndoRedo={${s.enableUndoRedo}}`,
    `  enableClearOnDelete={${s.enableClearOnDelete}}`,
    `  readOnly={${s.readOnly}}`,
    `  dimReadOnlyCells={${s.dimReadOnlyCells}}`,
    `  showValidationMarks={${s.showValidationMarks}}`,
    ...(s.imeDirectInput ? ['  imeDirectInput'] : []),
    ...(s.selectSearch
      ? [
          t(
            "  // columns の状態列: editor: { type: 'select', options: STATUSES, search: true }",
            "  // the status column in columns: editor: { type: 'select', options: STATUSES, search: true }",
          ),
          t(
            "  // columns のカテゴリ列: editor: { type: 'select', options: CATEGORIES, search: true, allowFreeText: true }",
            "  // the category column in columns: editor: { type: 'select', options: CATEGORIES, search: true, allowFreeText: true }",
          ),
        ]
      : []),
    ...(s.newRow ? ['  createRow={() => ({ id: nextId(), name: \'\', qty: 0, price: 0 /* … */ })}', '  newRow'] : []),
    ...(s.excelShortcuts ? ['  excelShortcuts'] : []),
    ...(s.dateTimeEditors
      ? [
          t("  // columns の登録日: editor: { type: 'date', picker: 'calendar' }", "  // registered in columns: editor: { type: 'date', picker: 'calendar' }"),
          t("  // columns の出荷時刻: editor: { type: 'time', picker: 'list', step: 30 }", "  // ship time in columns: editor: { type: 'time', picker: 'list', step: 30 }"),
          t(
            "  // columns の確認日時: editor: { type: 'datetime', defaultTime: '09:00', timeInput: true }",
            "  // checked at in columns: editor: { type: 'datetime', defaultTime: '09:00', timeInput: true }",
          ),
        ]
      : []),
    ...(s.multiSelect
      ? [
          t(
            "  // columns のタグ: editor: { type: 'select', multiple: true, options: TAGS }(値は string[])",
            "  // tags in columns: editor: { type: 'select', multiple: true, options: TAGS } (the value is a string[])",
          ),
        ]
      : []),
    ...(s.diffView
      ? [
          `  trackChanges={{ baseline: savedRows, showRemoved: true${s.diffChangedOnly ? ', changedOnly: true' : ''}${s.diffShowOriginal ? ', showOriginal: true' : ''} }}`,
          t('  // 前 / 次の変更へ: gridRef.current?.goToPrevChange() / goToNextChange()', '  // previous / next change: gridRef.current?.goToPrevChange() / goToNextChange()'),
        ]
      : s.trackChanges
      ? [
          s.trackRowChanges ? '  trackChanges={{ rows: true }}' : '  trackChanges',
          '  onChangesChange={({ rowCount }) => setUnsavedRows(rowCount)}',
          ...(s.standardContextMenu ? [] : ['  enableContextMenu', '  getContextMenuItems={(params) => params.revertItems ?? []}']),
        ]
      : []),
    ...(s.standardContextMenu
      ? [
          '  enableContextMenu="standard"',
          ...(s.newRow ? [] : ["  createRow={() => ({ id: nextId(), name: '', qty: 0, price: 0 /* … */ })}"]),
        ]
      : []),
    ...(s.cellNotes ? ['  cellNotes={notes}', '  onCellNotesChange={(next) => setNotes(next)}'] : []),
    ...(s.treeData
      ? [
          "  treeData={{ getParentKey: (row) => row.parentId, column: 'name' }}",
          t("  // columns の数量列: aggFunc: 'sum'(子を持つ行に下の行の合計)", "  // the qty column in columns: aggFunc: 'sum' (rows with children show the sum of the rows below)"),
        ]
      : []),
    ...(s.rangeDecorations
      ? [
          '  rangeDecorations={[',
          `    { id: 'review', rowKeys: [3, 4, 5], columnKeys: ['qty', 'price'], label: '${w.review}', color: '#d97706', fill: true },`,
          `    { id: 'approval', rowKeys: [8, 9], columnKeys: ['name', 'category'], label: '${w.approval}', color: '#dc2626', lineStyle: 'dashed' },`,
          '  ]}',
        ]
      : []),
    ...(s.findReplace ? ['  find={{ replace: true }}'] : s.find ? ['  find'] : []),
    ...(s.richCopy ? ['  copyFormat="rich"'] : []),
    ...(s.copyHeaders ? ['  copyHeaders'] : []),
    ...(s.fillHandle ? ['  fillHandle'] : []),
    ...(s.pagination ? ['  pagination'] : []),
    ...(s.headerFilters === 'operators' ? ['  headerFilters={{ operators: true }}'] : s.headerFilters === 'on' ? ['  headerFilters'] : []),
    ...(s.filterConditions ? ['  filterConditions={2}'] : []),
    ...(s.loading ? ['  loading'] : []),
    // 追加(1.2.0): pasteFillsSelection は既定 true、activeCellFollows は既定 'position' のため、既定と違うときだけ載せる。
    ...(s.pasteFillsSelection ? [] : ['  pasteFillsSelection={false}']),
    ...(s.strictEditors
      ? [t("  // columns の登録日列: editor: { type: 'date', strict: true }", "  // the registered column in columns: editor: { type: 'date', strict: true }")]
      : []),
    ...(s.activeCellFollows === 'row' ? ['  activeCellFollows="row"'] : []),
    // popupContainer は既定 'auto' のため、'body' のときだけ載せる。
    ...(s.popupContainer === 'body' ? ['  popupContainer="body"'] : []),
    `  enableRowSelection={${s.enableRowSelection}}`,
  ];
  if (s.enableRowSelection) {
    lines.push(`  rowSelectionMode="${s.rowSelectionMode}"`);
    lines.push(`  enableSelectAllRows={${s.enableSelectAllRows}}`);
  }
  // scrollHint は既定 OFF(undefined)のため、ON のときだけスニペットへ載せる。
  // minRows は既定 0(常時有効)のため、指定時のみ載せる。
  if (s.scrollHint) {
    lines.push(
      s.scrollHintMinRows > 0
        ? `  scrollHint={{ hintColumn: 'name', minRows: ${s.scrollHintMinRows} }}`
        : "  scrollHint={{ hintColumn: 'name' }}",
    );
  }
  // detailRow は既定 OFF(undefined)のため、ON のときだけスニペットへ載せる。
  if (s.detailRow) {
    lines.push(
      '  detailRow={{',
      '    height: 160,',
      '    render: ({ row, collapse }) => <DetailCard row={row} onClose={collapse} />,',
      '  }}',
    );
  }
  // enableRowDrag は既定 OFF のため、ON のときだけスニペットへ載せる。
  if (s.enableRowDrag) {
    lines.push('  enableRowDrag');
    // rowDragMotion は既定 'ghost' のため、'live' のときだけ載せる。
    if (s.rowDragMotion === 'live') lines.push('  rowDragMotion="live"');
  }
  // columnDragMotion は既定 'ghost' のため、'live' のときだけ載せる(列の並べ替えは onColumnsChange で常に有効)。
  if (s.columnDragMotion === 'live') lines.push('  columnDragMotion="live"');
  // columnGroups は既定 OFF(undefined)のため、ON のときだけスニペットへ載せる。
  if (s.columnGroups) {
    lines.push(
      '  columnGroups={[',
      `    { key: 'item', title: '${w.groups.item}', children: ['name', 'category'] },`,
      `    { key: 'order', title: '${w.groups.order}', collapsible: { keep: ['status'] }, children: ['status', { key: 'amount', title: '${w.groups.amount}', children: ['qty', 'price'] }] },`,
      '  ]}',
    );
  }
  // manualFiltering / manualSorting は既定 OFF のため、ON のときだけスニペットへ載せる。
  if (s.manualFiltering) {
    lines.push('  manualFiltering');
  }
  if (s.manualSorting) {
    lines.push('  manualSorting');
  }
  // getFilterOptions は既定 OFF のため、ON のときだけスニペットへ載せる。
  if (s.asyncFilterOptions) {
    lines.push('  getFilterOptions={fetchDistinctValues} // ({ columnKey, columnFilters, signal }) => Promise<{ options, truncated? }>');
  }
  // セルのメモは列定義側の指定のため、ON のときはコメントで示す。
  if (s.conditionalFormat) {
    lines.push(
      t(
        `  // columns の数量列: conditionalFormat: { dataBar: {} } / 単価列: { colorScale: {} } / 状態列: { chips: { ${ordered}: 'info', ${packing}: 'warning', ${shipped}: 'good', ${canceled}: 'critical' } }`,
        `  // in columns, qty: conditionalFormat: { dataBar: {} } / unit price: { colorScale: {} } / status: { chips: { ${ordered}: 'info', ${packing}: 'warning', ${shipped}: 'good', ${canceled}: 'critical' } }`,
      ),
    );
  }
  // 追加(1.16.0): セルの結合は列定義側の指定のため、ON のときはコメントで示す。
  if (s.cellSpan) {
    lines.push(
      t(
        '  // columns のカテゴリ列と状態列: spanRows: true(同じ値の続く行を縦に 1 つのセルに)',
        '  // in columns, category and status: spanRows: true (merge runs of equal values vertically)',
      ),
    );
  }
  // autoHeight / verticalAlign は既定 OFF / 未指定のため、指定したときだけスニペットへ載せる。
  if (s.autoHeight) {
    lines.push(
      t(
        '  autoHeight // columns の商品名列: autoHeight: true(折り返して行の高さを中身に合わせる)',
        '  autoHeight // the product column in columns: autoHeight: true (wraps, and the row grows to fit)',
      ),
    );
    if (s.verticalAlign !== 'unset') {
      lines.push(`  verticalAlign="${s.verticalAlign}"`);
    }
  }
  if (s.multilineEditor !== 'off') {
    lines.push(
      s.multilineEditor === 'commit'
        ? t(
            "  // columns の商品名列: editor: { type: 'text', multiline: true }(Enter で確定、Alt+Enter / Ctrl(⌘)+Enter で改行)",
            "  // the product column in columns: editor: { type: 'text', multiline: true } (Enter commits, Alt+Enter / Ctrl(⌘)+Enter adds a line break)",
          )
        : t(
            "  // columns の商品名列: editor: { type: 'text', multiline: true, enterKey: 'newline' }(Enter で改行、Ctrl(⌘)+Enter で確定)",
            "  // the product column in columns: editor: { type: 'text', multiline: true, enterKey: 'newline' } (Enter adds a line break, Ctrl(⌘)+Enter commits)",
          ),
    );
  }
  if (s.headerAlign !== 'follow') {
    lines.push(
      t(
        `  // columns の各列: headerAlign: '${s.headerAlign}'(未指定なら列の align に合わせる)`,
        `  // every column in columns: headerAlign: '${s.headerAlign}' (when left out, it follows the column's align)`,
      ),
    );
  }
  if (s.cellNote) {
    lines.push(
      t(
        `  // columns の単価列: cellNote: ({ value }) => (value < 300 ? '${w.noteLowPrice.replace('\n', '\\n')}' : undefined)`,
        `  // the unit price column in columns: cellNote: ({ value }) => (value < 300 ? '${w.noteLowPrice.replace('\n', '\\n')}' : undefined)`,
      ),
    );
  }
  // セル操作の通知は既定 OFF(未指定)のため、ON のときだけスニペットへ載せる。
  if (s.cellEventLog) {
    lines.push(
      '  onCellClick={({ row, columnKey, event }) => log(\'click\', row.id, columnKey, event.ctrlKey)}',
      t(
        "  onCellDoubleClick={({ row, columnKey }) => log('dblclick', row.id, columnKey)} // params.preventDefault() で編集開始を止める",
        "  onCellDoubleClick={({ row, columnKey }) => log('dblclick', row.id, columnKey)} // params.preventDefault() stops editing from starting",
      ),
      '  onActiveCellChange={(cell) => log(\'active\', cell?.rowKey, cell?.columnKey)}',
      t(
        "  onPasteSkipped={({ cells }) => log('pasteSkipped', cells.length)} // 編集できないセル / reject の列で書かなかったセル",
        "  onPasteSkipped={({ cells }) => log('pasteSkipped', cells.length)} // cells not written: not editable, or a column with reject",
      ),
    );
  }
  // labelRow は既定 OFF(undefined)のため、ON のときだけスニペットへ載せる。
  if (s.labelRow) {
    lines.push(
      '  labelRow={{',
      "    isLabelRow: (row) => row.kind === 'label',",
      '    getLabel: (row) => row.name,',
      ...(s.labelRowSticky ? ['    sticky: true,'] : []),
      '  }}',
    );
  }
  // totalRow は既定 OFF(undefined)のため、ON のときだけスニペットへ載せる。
  if (s.totalRow) {
    lines.push(
      t(
        "  // columns: 商品名 aggFunc: 'count' / 数量 aggFunc: 'sum' / 単価 aggFunc: 'avg'",
        "  // columns: product aggFunc: 'count' / qty aggFunc: 'sum' / unit price aggFunc: 'avg'",
      ),
      '  totalRow',
    );
  }
  // pinnedTopRows / pinnedBottomRows は既定 OFF(undefined)のため、ON のときだけスニペットへ載せる。
  if (s.pinnedRows) {
    lines.push(
      `  pinnedTopRows={[{ id: -1001, name: '${w.target}', qty: 300, price: 1500, … }]}`,
      `  pinnedBottomRows={[{ id: -1002, name: '${w.lastYear}', qty: 240, price: 1350, … }]}`,
    );
    if (s.totalRow && s.pinnedBottomRowsPlacement === 'belowTotal') {
      lines.push('  pinnedBottomRowsPlacement="belowTotal"');
    }
  }
  lines.push('/>');
  // 追加(1.14.0): AI エージェントの道具はグリッドの props ではないので、JSX の後ろに書く。
  const agentLines = s.agentTools
    ? [
        '',
        "// import { registerGridAgentTools, useGridAgentTools } from '@ishibashi0112/spreadsheet-grid/ai'",
        "const agentTools = useGridAgentTools({ grid: gridRef, columns, name: 'playground', readRows: true, readSelection: true, editCells: true });",
        t(
          '// 自分のチャット: agentTools.definitions を AI に渡し、呼ばれた道具は agentTools.execute(name, input) で動かす',
          '// your own chat: pass agentTools.definitions to the AI, and run the tools it calls with agentTools.execute(name, input)',
        ),
        '// WebMCP: registerGridAgentTools(agentTools, { signal })',
      ]
    : [];
  if (s.inDialog) {
    // ダイアログの中に置くときは、<dialog> で包んだ形にする(popupContainer の 'auto' はこの <dialog> の中へ描く)。
    return ['<dialog ref={dialogRef}>', ...lines.map((line) => `  ${line}`), '</dialog>', ...agentLines].join('\n');
  }
  return [...lines, ...agentLines].join('\n');
}

// rowCount / labelRow / autoHeight(長い商品名の行を混ぜる)変更時は key で再マウントし、rows state・undo 履歴・内部状態をリセットする
function PlaygroundGrid({ settings, lang }: { settings: Settings; lang: Lang }) {
  // 変更(英語版): 表の中の言葉は言語ごと(英語のページは英語の表)。言語はページで決まり、変わるとページごと作り直す。
  const data = DATA[lang];
  const w = data.words;
  const t = (ja: string, en: string) => (lang === 'en' ? en : ja);
  const initialRows = useMemo(
    () => {
      const built = buildRows(settings.rowCount, settings.autoHeight, w);
      return settings.labelRow ? insertLabelRows(built, w) : built;
    },
    [settings.rowCount, settings.labelRow, settings.autoHeight, w],
  );
  // 差分の表示を入れた状態で作り直したとき(プリセットの「差分」)は、最初の行を比べる相手にして見本の変更を入れた行で始める
  //   (押した直後から色が見えるように)。スイッチで後から入れたときは、その時点の行と比べる(下の diffWasOn)。
  const [rows, setRows] = useState<Row[]>(() => (settings.diffView ? withSampleEdits(initialRows, w) : initialRows));
  // 追加(1.13.0): 差分の表示の比べる相手(トグルを ON にした時点の行。差分を入れた状態で作り直したときは最初の行)。
  const [diffBaseline, setDiffBaseline] = useState<Row[] | null>(null);
  // トグルを ON にした時点の行を比べる相手にする(描く途中で前の値と比べて state を直す = React の「前の props から state を直す」形)。
  const [diffWasOn, setDiffWasOn] = useState(settings.diffView);
  if (diffWasOn !== settings.diffView) {
    setDiffWasOn(settings.diffView);
    setDiffBaseline(settings.diffView ? rows : null);
  }
  // 追加(1.13.0): 範囲の飾りの「確認中」の先頭の行の ID(ボタンで 1 行ずつ下へ)。
  const [reviewStart, setReviewStart] = useState(3);
  // 追加(1.8.0): 変更の追跡の未保存の件数(onChangesChange)。
  const [unsaved, setUnsaved] = useState<GridChangesSummary>({ rowCount: 0, cellCount: 0 });
  // 追加(1.18.0): 画面で書けるメモ(cellNotes)。最初から 3 行目の単価に 1 つ。
  const [cellNotes, setCellNotes] = useState<GridCellNote[]>(() => [
    { rowKey: 3, columnKey: 'price', text: lang === 'en' ? 'Price to be revised in January' : '1 月に単価を見直す' },
  ]);
  const [columns, setColumns] = useState<GridColumn<Row>[]>(data.initialColumns);
  const dialogRef = useRef<HTMLDialogElement>(null);
  // 追加(1.1.0): 外部更新を applyRows(next, { undoable: false }) で渡すボタン用。
  const gridRef = useRef<SpreadsheetGridHandle<Row>>(null);
  // セルのメモ(cellNote)と条件付き書式(conditionalFormat)。トグルに合わせて状態 / 単価 / 数量の列へ付け外しする(OFF では undefined に戻す)。
  //   数量に負の値を入れると入力エラーとメモが重なり、二重の三角とツールチップ(エラー → メモ)を確認できる。
  const gridColumns = useMemo(
    () =>
      columns.map((column): GridColumn<Row> => {
        if (column.key === 'name') {
          return {
            ...column,
            aggFunc: settings.totalRow ? 'count' : undefined,
            autoHeight: settings.autoHeight || undefined,
            editor:
              settings.multilineEditor === 'off'
                ? undefined
                : { type: 'text', multiline: true, enterKey: settings.multilineEditor },
          };
        }
        if (column.key === 'category') {
          // 追加(1.7.0): selectSearch ON で、候補に無い文字も入れられる検索の選択に(OFF は編集不可のまま)。
          const spanned = { ...column, spanRows: settings.cellSpan || undefined };
          return settings.selectSearch
            ? {
                ...spanned,
                editable: true,
                editor: {
                  type: 'select',
                  options: w.categories.map((v) => ({ label: v, value: v })),
                  search: true,
                  allowFreeText: true,
                },
              }
            : spanned;
        }
        if (column.key === 'status') {
          return {
            ...column,
            // 追加(1.7.0): selectSearch ON で打って絞れる選択に。
            editor: settings.selectSearch
              ? { type: 'select', options: w.statuses.map((v) => ({ label: v, value: v })), search: true }
              : column.editor,
            conditionalFormat: settings.conditionalFormat ? { chips: data.chips } : undefined,
            // 追加(1.16.0): セルの結合。
            spanRows: settings.cellSpan || undefined,
          };
        }
        if (column.key === 'registered') {
          return {
            ...column,
            editor: {
              type: 'date',
              strict: settings.strictEditors || undefined,
              picker: settings.dateTimeEditors ? 'calendar' : undefined,
            },
          };
        }
        if (column.key === 'price') {
          return {
            ...column,
            aggFunc: settings.totalRow ? 'avg' : undefined,
            valueFormatter: settings.totalRow ? priceFormatterForTotal : priceFormatter,
            conditionalFormat: settings.conditionalFormat ? { colorScale: {} } : undefined,
            cellNote: settings.cellNote
              ? ({ value }) =>
                  typeof value === 'number' && value < 300
                    ? w.noteLowPrice
                    : undefined
              : undefined,
          };
        }
        if (column.key === 'qty') {
          return {
            ...column,
            aggFunc: settings.totalRow || settings.treeData ? 'sum' : undefined,
            conditionalFormat: settings.conditionalFormat ? { dataBar: {} } : undefined,
            cellNote: settings.cellNote
              ? ({ value }) => (typeof value === 'number' && value < 10 ? w.noteLowStock : undefined)
              : undefined,
          };
        }
        return column;
      })
        // 追加(1.11.0): トグルで足す列を出し入れする。
        .filter(
          (column) =>
            (settings.dateTimeEditors || !data.dateTimeColumns.some((extra) => extra.key === column.key)) &&
            (settings.multiSelect || !data.multiSelectColumns.some((extra) => extra.key === column.key)),
        )
        .concat(
          [...(settings.dateTimeEditors ? data.dateTimeColumns : []), ...(settings.multiSelect ? data.multiSelectColumns : [])].filter(
            (extra) => !columns.some((column) => column.key === extra.key),
          ),
        )
        // 列見出しの寄せ。'follow' は undefined(列の align に合わせる)。onColumnsChange で state へ戻った値も毎回上書きする。
        .map((column) => ({ ...column, headerAlign: settings.headerAlign === 'follow' ? undefined : settings.headerAlign })),
    [
      columns,
      data,
      w,
      settings.cellNote,
      settings.conditionalFormat,
      settings.totalRow,
      settings.headerAlign,
      settings.autoHeight,
      settings.multilineEditor,
      settings.strictEditors,
      settings.selectSearch,
      settings.treeData,
      settings.dateTimeEditors,
      settings.multiSelect,
      settings.cellSpan,
    ],
  );
  // セル操作の通知のログ(新しい順に 5 件)。
  const [eventLog, setEventLog] = useState<string[]>([]);
  const pushEventLog = (line: string) => setEventLog((current) => [line, ...current].slice(0, 5));
  const describeCell = (cell: GridCellRef<Row>) => `#${String(cell.rowKey)} / ${cell.column.title}`;
  // 疑似 DB: 開いている列の DISTINCT を 700ms 遅延で返し、先頭 3 件で打ち切る(truncated の表示を体験できる)。
  //   閉じると signal が abort されるので、遅延中の応答は捨てられる。
  const getFilterOptions = useMemo(
    () =>
      async ({ columnKey, signal }: GetFilterOptionsParams<Row>) => {
        await new Promise<void>((resolve, reject) => {
          const timer = setTimeout(resolve, 700);
          signal.addEventListener('abort', () => {
            clearTimeout(timer);
            reject(new DOMException('aborted', 'AbortError'));
          });
        });
        const LIMIT = 3;
        const seen = new Set<string>();
        for (const row of rows) {
          if (row.kind === 'label') continue;
          seen.add(String((row as unknown as Record<string, unknown>)[columnKey] ?? ''));
        }
        const values = Array.from(seen).sort();
        return {
          options: values.slice(0, LIMIT).map((v) => ({ label: v || w.blank, value: v })),
          truncated: values.length > LIMIT,
        };
      },
    [rows, w],
  );

  // highlightChanges の確認用: 先頭付近のデータ行から 3 セル(数量 / 単価)を書き換えた新配列で rows を差し替える。
  //   setRows で差し替えると元に戻すの履歴は消え、applyRows(…, { undoable: false })(1.1.0)なら履歴を残したまま。
  const externalUpdate = (current: Row[]) => {
    const candidates: number[] = [];
    for (let i = 0; i < current.length && candidates.length < 12; i++) {
      if (current[i].kind !== 'label') candidates.push(i);
    }
    const next = current.slice();
    for (let n = 0; n < 3 && candidates.length > 0; n++) {
      const index = candidates[Math.floor(Math.random() * candidates.length)];
      const row = next[index];
      next[index] =
        Math.random() < 0.5
          ? { ...row, qty: Math.floor(Math.random() * 500) }
          : { ...row, price: (1 + Math.floor(Math.random() * 300)) * 10 };
    }
    return next;
  };
  const applyExternalUpdate = () => setRows(externalUpdate);
  // 追加(1.10.0): 入力行の行(次の ID。ラベル行の負の ID とは重ならない)。
  const nextIdRef = useRef(0);
  const createRow = (): Row => {
    if (nextIdRef.current === 0) {
      nextIdRef.current = rows.reduce((max, row) => Math.max(max, row.id), 0);
    }
    nextIdRef.current += 1;
    return { id: nextIdRef.current, name: '', category: '', status: '', qty: 0, price: 0, registered: '', active: false };
  };
  // 追加(1.10.0): 選んだ行を消す(trackChanges={{ rows: true }} の「削除」を試す。グリッドの変更として applyRows で渡す)。
  const removeSelectedRows = () => {
    const grid = gridRef.current;
    if (!grid) return;
    const keys = new Set(grid.getSelectedRows().filter((row) => row.kind !== 'label').map((row) => row.id));
    if (keys.size > 0) grid.applyRows((current) => current.filter((row) => !keys.has(row.id)));
  };
  // 追加(1.2.0): ライブの更新。1 秒ごとに表全体から 5 行を選んで数量を書き換える(数量で並べ替えると並びが入れ替わる)。
  //   元に戻すの履歴を壊さないよう applyRows(fn, { undoable: false }) で渡す。
  useEffect(() => {
    if (!settings.liveUpdates) return undefined;
    const timer = setInterval(() => {
      gridRef.current?.applyRows(
        (current) => {
          const next = current.slice();
          for (let n = 0; n < 5; n++) {
            const index = Math.floor(Math.random() * next.length);
            const row = next[index];
            if (row && row.kind !== 'label') next[index] = { ...row, qty: Math.floor(Math.random() * 500) };
          }
          return next;
        },
        { undoable: false },
      );
    }, 1000);
    return () => clearInterval(timer);
  }, [settings.liveUpdates]);
  const applyExternalUpdateKeepingHistory = () => gridRef.current?.applyRows(externalUpdate, { undoable: false });

  // 変更(2026-12-04 デモの見直し): 表の文字は 14px(トップページの表とそろえる)。
  const grid = (
    <div className="min-w-0 text-sm">
    <SpreadsheetGrid
      ref={gridRef}
      rows={rows}
      columns={gridColumns}
      onColumnsChange={setColumns}
      onRowsChange={setRows}
      rowKeyGetter={(row) => row.id}
      height={settings.height}
      theme={settings.theme}
      density={settings.density}
      motion={settings.motion}
      animateRows={settings.animateRows}
      showCopyRange={settings.showCopyRange}
      hoverHighlight={settings.hoverHighlight}
      highlightChanges={settings.highlightChanges}
      showTopBar={settings.showTopBar}
      showBottomBar={settings.showBottomBar}
      showSelectionAggregates={settings.showSelectionAggregates}
      showFilterChipBar={settings.showFilterChipBar}
      localeText={settings.english ? localeTextEn : undefined}
      autoHeight={settings.autoHeight}
      verticalAlign={settings.verticalAlign === 'unset' ? undefined : settings.verticalAlign}
      enableSorting={settings.enableSorting}
      enableColumnFilter={settings.enableColumnFilter}
      headerFilters={settings.headerFilters === 'off' ? undefined : settings.headerFilters === 'operators' ? { operators: true } : true}
      filterConditions={settings.filterConditions ? 2 : undefined}
      enableGlobalFilter={settings.enableGlobalFilter}
      globalFilterMatch={settings.globalFilterMatch}
      enableColumnMenu={settings.enableColumnMenu}
      enableRangeSelection={settings.enableRangeSelection}
      multiRangeSelection={settings.multiRangeSelection}
      enableUndoRedo={settings.enableUndoRedo}
      enableClearOnDelete={settings.enableClearOnDelete}
      readOnly={settings.readOnly}
      dimReadOnlyCells={settings.dimReadOnlyCells}
      showValidationMarks={settings.showValidationMarks}
      imeDirectInput={settings.imeDirectInput}
      find={settings.findReplace ? { replace: true } : settings.find}
      copyFormat={settings.richCopy ? 'rich' : undefined}
      copyHeaders={settings.copyHeaders}
      fillHandle={settings.fillHandle}
      pasteFillsSelection={settings.pasteFillsSelection}
      activeCellFollows={settings.activeCellFollows}
      enableRowSelection={settings.enableRowSelection}
      rowSelectionMode={settings.rowSelectionMode}
      enableSelectAllRows={settings.enableRowSelection && settings.enableSelectAllRows}
      scrollHint={
        settings.scrollHint
          ? { hintColumn: 'name', minRows: settings.scrollHintMinRows }
          : undefined
      }
      detailRow={settings.detailRow ? data.detailRow : undefined}
      enableRowDrag={settings.enableRowDrag}
      rowDragMotion={settings.rowDragMotion}
      columnDragMotion={settings.columnDragMotion}
      columnGroups={settings.columnGroups ? data.columnGroups : undefined}
      manualFiltering={settings.manualFiltering}
      manualSorting={settings.manualSorting}
      getFilterOptions={settings.asyncFilterOptions ? getFilterOptions : undefined}
      totalRow={settings.totalRow}
      pinnedTopRows={settings.pinnedRows ? data.pinnedTop : undefined}
      pinnedBottomRows={settings.pinnedRows ? data.pinnedBottom : undefined}
      pinnedBottomRowsPlacement={settings.pinnedBottomRowsPlacement}
      labelRow={
        settings.labelRow
          ? {
              isLabelRow: (row) => row.kind === 'label',
              getLabel: (row) => row.name,
              sticky: settings.labelRowSticky,
            }
          : undefined
      }
      onCellClick={
        settings.cellEventLog
          ? (params) => pushEventLog(`onCellClick: ${describeCell(params)}${params.event.ctrlKey ? '(Ctrl)' : ''}`)
          : undefined
      }
      onCellDoubleClick={
        settings.cellEventLog ? (params) => pushEventLog(`onCellDoubleClick: ${describeCell(params)}`) : undefined
      }
      onActiveCellChange={
        settings.cellEventLog
          ? (cell) => pushEventLog(`onActiveCellChange: ${cell ? describeCell(cell) : 'null'}`)
          : undefined
      }
      // 追加(1.1.0): 貼り付けで書かなかったセル(ID のような編集できない列へ貼ると 'readOnly')。
      onPasteSkipped={
        settings.cellEventLog
          ? ({ cells }) =>
              pushEventLog(
                `onPasteSkipped: ${cells.length} ${t('セル(', 'cells (')}${cells
                  .slice(0, 3)
                  .map((cell) => `${cell.columnKey}#${String(cell.rowKey)} ${cell.reason}`)
                  .join(', ')}${cells.length > 3 ? ' …' : ''}${t(')', ')')}`,
              )
          : undefined
      }
      popupContainer={settings.popupContainer}
      trackChanges={
        settings.diffView
          ? {
              baseline: diffBaseline ?? initialRows,
              showRemoved: true,
              changedOnly: settings.diffChangedOnly,
              showOriginal: settings.diffShowOriginal,
            }
          : settings.trackChanges
            ? settings.trackRowChanges
              ? { rows: true }
              : true
            : false
      }
      rangeDecorations={
        settings.rangeDecorations
          ? [
              {
                id: 'review',
                rowKeys: [reviewStart, reviewStart + 1, reviewStart + 2],
                columnKeys: ['qty', 'price'],
                label: w.review,
                color: '#d97706',
                fill: true,
              },
              { id: 'approval', rowKeys: [8, 9], columnKeys: ['name', 'category'], label: w.approval, color: '#dc2626', lineStyle: 'dashed' },
            ]
          : undefined
      }
      treeData={settings.treeData ? PLAYGROUND_TREE_DATA : undefined}
      pagination={settings.pagination}
      loading={settings.loading}
      createRow={createRow}
      newRow={settings.newRow}
      excelShortcuts={settings.excelShortcuts ? true : undefined}
      onChangesChange={setUnsaved}
      enableContextMenu={settings.standardContextMenu ? 'standard' : settings.trackChanges || settings.diffView}
      getContextMenuItems={
        !settings.standardContextMenu && (settings.trackChanges || settings.diffView) ? (params) => params.revertItems ?? [] : undefined
      }
      cellNotes={settings.cellNotes ? cellNotes : undefined}
      onCellNotesChange={settings.cellNotes ? (next) => setCellNotes(next) : undefined}
    />
    </div>
  );

  return (
    <div className="flex flex-col gap-2">
      {settings.highlightChanges ? (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <button
            type="button"
            className="rounded-md border border-fd-border px-2 py-1 hover:bg-fd-accent"
            onClick={applyExternalUpdate}
          >
            {t('外部更新(先頭付近の 3 セルを書き換え)', 'Outside update (rewrite 3 cells near the top)')}
          </button>
          <button
            type="button"
            className="rounded-md border border-fd-border px-2 py-1 hover:bg-fd-accent"
            onClick={applyExternalUpdateKeepingHistory}
          >
            {t('外部更新(元に戻すの履歴を残す)', 'Outside update (keep the undo history)')}
          </button>
          <span className="text-fd-muted-foreground">
            {t(
              '編集・貼り付け・undo でも変わったセルが光ります。右のボタンは applyRows(…, { undoable: false }) で渡すので、先に直したセルを Ctrl+Z で戻せます。',
              'Cells also flash when you edit, paste or undo. The right button passes the rows with applyRows(…, { undoable: false }), so Ctrl+Z still undoes the cells you edited before.',
            )}
          </span>
        </div>
      ) : null}
      {settings.diffView ? (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <button type="button" className="rounded-md border border-fd-border px-2 py-1 hover:bg-fd-accent" onClick={() => gridRef.current?.goToPrevChange()}>
            {t('▲ 前の変更へ', '▲ Previous change')}
          </button>
          <button type="button" className="rounded-md border border-fd-border px-2 py-1 hover:bg-fd-accent" onClick={() => gridRef.current?.goToNextChange()}>
            {t('▼ 次の変更へ', '▼ Next change')}
          </button>
          <button type="button" className="rounded-md border border-fd-border px-2 py-1 hover:bg-fd-accent" onClick={removeSelectedRows}>
            {t('選んだ行を消す(applyRows)', 'Delete selected rows (applyRows)')}
          </button>
          <button type="button" className="rounded-md border border-fd-border px-2 py-1 hover:bg-fd-accent" onClick={() => setDiffBaseline(rows)}>
            {t('比べる相手を今の行にする(baseline)', 'Compare against the current rows (baseline)')}
          </button>
          <span className="text-fd-muted-foreground">
            {t(
              'スイッチを入れた時点の行(プリセットの「差分」では、見本の変更を入れる前の行)と比べます。セルを直す・行を足す / 消すと色が付き、下のバーにも件数と ▲ ▼ が出ます。',
              'Compares against the rows at the moment you turned the switch on (with the Diff preset, the rows before the sample edits). Editing cells or adding / deleting rows adds color, and the bottom bar shows the counts and ▲ ▼.',
            )}
          </span>
        </div>
      ) : null}
      {settings.rangeDecorations ? (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <button
            type="button"
            className="rounded-md border border-fd-border px-2 py-1 hover:bg-fd-accent"
            onClick={() => setReviewStart((value) => (value >= 20 ? 3 : value + 1))}
          >
            {t('「確認中」を 1 行下へ(枠が滑る)', 'Move “In review” down a row (the frame slides)')}
          </button>
          <span className="text-fd-muted-foreground">
            {t(
              '枠はポインタを受けないので、上からセルを選んだり直したりできます。並べ替えると離れた行の枠は分かれます。',
              'The frames ignore the pointer, so you can select and edit cells under them. When sorting moves the rows apart, a frame splits.',
            )}
          </span>
        </div>
      ) : null}
      {settings.trackChanges && !settings.diffView ? (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="font-medium">
            {t(
              `未保存 ${unsaved.rowCount} 行・${unsaved.cellCount} セル`,
              `Unsaved: ${unsaved.rowCount} rows, ${unsaved.cellCount} cells`,
            )}
            {settings.trackRowChanges
              ? t(
                  `・追加 ${unsaved.addedCount ?? 0} 行・削除 ${unsaved.removedCount ?? 0} 行`,
                  `, ${unsaved.addedCount ?? 0} added, ${unsaved.removedCount ?? 0} deleted`,
                )
              : ''}
          </span>
          {settings.trackRowChanges ? (
            <button
              type="button"
              className="rounded-md border border-fd-border px-2 py-1 hover:bg-fd-accent"
              onClick={removeSelectedRows}
            >
              {t('選んだ行を消す(applyRows)', 'Delete selected rows (applyRows)')}
            </button>
          ) : null}
          <button
            type="button"
            className="rounded-md border border-fd-border px-2 py-1 hover:bg-fd-accent disabled:opacity-40"
            disabled={unsaved.rowCount === 0 && !unsaved.addedCount && !unsaved.removedCount}
            onClick={() => gridRef.current?.markChangesSaved()}
          >
            {t('保存済みにする(markChangesSaved)', 'Mark as saved (markChangesSaved)')}
          </button>
          <button
            type="button"
            className="rounded-md border border-fd-border px-2 py-1 hover:bg-fd-accent disabled:opacity-40"
            disabled={unsaved.rowCount === 0 && !unsaved.addedCount && !unsaved.removedCount}
            onClick={() => gridRef.current?.revertChanges()}
          >
            {t('すべて取り消す(revertChanges)', 'Revert all (revertChanges)')}
          </button>
          <button
            type="button"
            className="rounded-md border border-fd-border px-2 py-1 hover:bg-fd-accent"
            onClick={applyExternalUpdate}
          >
            {t('外部更新(先頭付近の 3 セルを書き換え)', 'Outside update (rewrite 3 cells near the top)')}
          </button>
          <button
            type="button"
            className="rounded-md border border-fd-border px-2 py-1 hover:bg-fd-accent"
            onClick={() => gridRef.current?.applyRows(externalUpdate, { asSaved: true })}
          >
            {t('サーバーの値として取り込む(applyRows の asSaved)', 'Take in as server values (applyRows with asSaved)')}
          </button>
          <span className="text-fd-muted-foreground">
            {t(
              '直したセルの左上に三角、行番号の左上に点が付きます。元の値へ打ち直すと消えます。右クリックでセル / 行 / 選択範囲の変更を取り消せます。「サーバーの値として取り込む」は書き換えた値を保存済みの値にします(直しているセルは自分の値のまま)。',
              'Edited cells get a triangle at the top left, and their row number gets a dot. Typing the original value back removes them. Right-click to revert a cell, a row or the selection. “Take in as server values” makes the rewritten values the saved values (cells you have edited keep your values).',
            )}
          </span>
        </div>
      ) : null}
      {settings.inDialog ? (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <button
            type="button"
            className="rounded-md border border-fd-border px-2 py-1 hover:bg-fd-accent"
            onClick={() => dialogRef.current?.showModal()}
          >
            {t('ダイアログで開く', 'Open in a dialog')}
          </button>
          <span className="text-fd-muted-foreground">
            {t(
              `popupContainer="${settings.popupContainer}"。"body" にすると、列メニューなどがダイアログの後ろに隠れます。`,
              `popupContainer="${settings.popupContainer}". With "body", the column menu and other popups hide behind the dialog.`,
            )}
          </span>
        </div>
      ) : null}
      {settings.inDialog ? (
        <dialog
          ref={dialogRef}
          className="w-[min(960px,94vw)] rounded-lg border border-fd-border bg-fd-background p-4 text-fd-foreground shadow-xl backdrop:bg-black/40"
        >
          <div className="mb-3 flex items-center justify-between">
            <strong>{t('ダイアログの中のグリッド', 'A grid in a dialog')}</strong>
            <button type="button" className="rounded px-2 py-1 text-sm hover:bg-fd-accent" onClick={() => dialogRef.current?.close()}>
              {t('閉じる', 'Close')}
            </button>
          </div>
          {grid}
        </dialog>
      ) : (
        grid
      )}
      {settings.agentTools ? (
        <AgentToolsConsole grid={gridRef} columns={gridColumns} name="playground" description={t('商品の受注の表', 'A table of product orders')} />
      ) : null}
      {settings.cellEventLog ? (
        <div className="min-h-[7.5rem] rounded-lg border border-fd-border p-3 font-mono text-xs text-fd-muted-foreground">
          {eventLog.length === 0 ? <p className="m-0">
              {t(
                '(セルをクリック / ダブルクリック / 矢印キーで移動するとここに出ます)',
                '(Click or double-click a cell, or move with the arrow keys, and the events show up here)',
              )}
            </p> : null}
          {eventLog.map((line, index) => (
            <p key={`${index}-${line}`} className="m-0">
              {line}
            </p>
          ))}
        </div>
      ) : null}
    </div>
  );
}

// 変更(1.2.0): 名前の長い項目(pinnedBottomRowsPlacement など)で選択肢が設定の枠からはみ出していたため、行は折り返し
//   (名前の下の行で右寄せ)、枠は中身に合わせて広がらないようにした。
const selectClass = 'ml-auto max-w-full rounded-md border border-fd-border bg-transparent px-2 py-1 text-sm';

// 変更(2026-12-04 デモの見直し): スイッチと選択は「日本語の名前 + prop 名」の形にそろえる(日本語の名前はガイドの題と同じ言葉)。
//   prop 名は小さな等幅の文字で右に添え、長い名前で行が折り返さないよう幅を決めて省略する(省略したときは title で全部)。
function PropName({ prop }: { prop: string }) {
  return (
    <code className="max-w-[9rem] truncate font-mono text-[11px] text-fd-muted-foreground" title={prop}>
      {prop}
    </code>
  );
}

function Toggle({
  name,
  prop,
  checked,
  onChange,
  disabled = false,
}: {
  name: string;
  prop: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  // 親のスイッチが切れていて効かないとき(薄く出す。押せる)。
  disabled?: boolean;
}) {
  return (
    <label
      className={`grid cursor-pointer grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 text-sm ${disabled ? 'opacity-50' : ''}`}
    >
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="min-w-0">{name}</span>
      <PropName prop={prop} />
    </label>
  );
}

function SelectField({
  name,
  prop,
  value,
  onChange,
  disabled = false,
  children,
}: {
  name: string;
  prop?: string;
  value: string | number;
  onChange: (next: string) => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label
      className={`flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-sm ${disabled ? 'opacity-50' : ''}`}
    >
      <span className="flex min-w-0 items-baseline gap-2">
        <span>{name}</span>
        {prop ? <PropName prop={prop} /> : null}
      </span>
      <select className={selectClass} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
        {children}
      </select>
    </label>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="min-w-0 rounded-lg border border-fd-border p-3">
      <legend className="px-1 text-xs font-semibold text-fd-muted-foreground">
        {title}
      </legend>
      <div className="flex flex-col gap-1.5">{children}</div>
    </fieldset>
  );
}

export function Playground() {
  // 変更(英語版): 英語のページ(/en/playground)は表の言葉もスイッチの名前も英語。グリッドの文言も英語(localeTextEn)で始める。
  const lang = useLang();
  const t = (ja: string, en: string) => (lang === 'en' ? en : ja);
  const [settings, setSettings] = useState<Settings>(() => (lang === 'en' ? { ...BUSINESS_SETTINGS, english: true } : BUSINESS_SETTINGS));
  // 最後に押したプリセット(下の「戻す」のボタンで戻る先)。
  const [basePresetId, setBasePresetId] = useState<PresetId>(DEFAULT_PRESET);
  // プリセットを押した回数。表の key に足して、押すたびに表を作り直す(前の編集・履歴・並べ替えを持ち越さない)。
  const [presetRun, setPresetRun] = useState(0);
  const [copied, setCopied] = useState(false);

  const set = <K extends keyof Settings>(key: K, value: Settings[K]) =>
    setSettings((prev) => ({ ...prev, [key]: value }));

  // プリセットを当てる。見た目だけの設定(テーマ・密度・高さ・動き・英語)は今の値を残す。
  const applyPreset = (id: PresetId, { updateUrl = true }: { updateUrl?: boolean } = {}) => {
    const preset = findPreset(id);
    if (!preset) return;
    setSettings((prev) => {
      const next = { ...preset.settings };
      for (const key of LOOK_KEYS) (next as Record<string, unknown>)[key] = prev[key];
      return next;
    });
    setBasePresetId(id);
    setPresetRun((run) => run + 1);
    if (updateUrl) {
      // /playground?preset=tree のように URL で指せる(記事やガイドから直接リンクできる)。開いたときのプリセットは書かない。
      const url = new URL(window.location.href);
      if (id === DEFAULT_PRESET) url.searchParams.delete('preset');
      else url.searchParams.set('preset', id);
      window.history.replaceState(window.history.state, '', url);
    }
  };
  // URL の ?preset= で開いたときはそのプリセットに(サーバーで描くのは開いたときの「業務アプリ」なので、描いた後に切り替える)。
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('preset');
    const preset = findPreset(id);
    if (preset && preset.id !== DEFAULT_PRESET) applyPreset(preset.id, { updateUrl: false });
    // 開いたときに 1 回だけ読む(applyPreset は描くたびに作り直すので依存に入れない)。
  }, []);

  const activePreset = PRESETS.find((preset) => sameAsPreset(settings, preset.settings));
  const basePreset = findPreset(basePresetId) ?? PRESETS[1];
  const snippet = buildSnippet(settings, lang);

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 py-6">
      {/* 追加(2026-12-04 デモの見直し): プリセット。押すと下のスイッチがまとめて切り替わる */}
      <div role="group" aria-label={t('プリセット', 'Presets')} className="flex flex-wrap items-stretch gap-2">
        <span className="mr-1 self-center text-xs font-semibold text-fd-muted-foreground">{t('プリセット', 'Presets')}</span>
        {PRESETS.map((preset) => {
          const selected = activePreset?.id === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              aria-pressed={selected}
              onClick={() => applyPreset(preset.id)}
              className={
                'grid gap-px rounded-[10px] border px-3 py-1.5 text-left transition-colors ' +
                (selected
                  ? 'border-emerald-600 bg-emerald-600/10 dark:border-emerald-400 dark:bg-emerald-400/10'
                  : 'border-fd-border hover:bg-fd-accent')
              }
            >
              <span className="text-[13px] font-semibold">{t(preset.label, preset.labelEn)}</span>
              <span className="text-[11.5px] text-fd-muted-foreground">{t(preset.hint, preset.hintEn)}</span>
            </button>
          );
        })}
        {activePreset ? null : (
          <span className="self-center text-xs text-fd-muted-foreground">
            {t('カスタム(スイッチを自分で変えた状態)', 'Custom (you changed the switches)')}
          </span>
        )}
      </div>

      <div className="flex flex-col gap-4 lg:flex-row">
      {/* 操作パネル */}
      <aside className="flex w-full shrink-0 flex-col gap-3 lg:w-80">
        <Group title={t('テーマ / 寸法', 'Theme / size')}>
          <SelectField name={t('テーマ', 'Theme')} prop="theme" value={settings.theme} onChange={(v) => set('theme', v as GridTheme)}>
            <option value="class">class</option>
            <option value="auto">auto</option>
            <option value="light">light</option>
            <option value="dark">dark</option>
          </SelectField>
          <SelectField name={t('密度', 'Density')} prop="density" value={settings.density} onChange={(v) => set('density', v as GridDensity)}>
            <option value="standard">standard</option>
            <option value="compact">compact</option>
            <option value="comfortable">comfortable</option>
          </SelectField>
          <SelectField name={t('高さ', 'Height')} prop="height" value={settings.height} onChange={(v) => set('height', Number(v))}>
            <option value={280}>280px</option>
            <option value={440}>440px</option>
            <option value={600}>600px</option>
          </SelectField>
          <SelectField name={t('行数', 'Rows')} value={settings.rowCount} onChange={(v) => set('rowCount', Number(v))}>
            <option value={100}>100</option>
            <option value={1000}>1,000</option>
            <option value={100000}>100,000</option>
          </SelectField>
        </Group>

        <Group title={t('モーション', 'Motion')}>
          <SelectField name={t('動き', 'Motion')} prop="motion" value={settings.motion} onChange={(v) => set('motion', v as GridMotion)}>
            <option value="auto">auto</option>
            <option value="on">on</option>
            <option value="off">off</option>
          </SelectField>
          <Toggle name={t('行の動き', 'Row animation')} prop="animateRows" checked={settings.animateRows} onChange={(v) => set('animateRows', v)} />
          <Toggle name={t('コピーした範囲の点線', 'Marching ants on copy')} prop="showCopyRange" checked={settings.showCopyRange} onChange={(v) => set('showCopyRange', v)} />
          <Toggle name={t('変わったセルを光らせる', 'Flash changed cells')} prop="highlightChanges" checked={settings.highlightChanges} onChange={(v) => set('highlightChanges', v)} />
          <SelectField
            name={t('ホバーの強調', 'Hover highlight')}
            prop="hoverHighlight"
            value={settings.hoverHighlight}
            onChange={(v) => set('hoverHighlight', v as 'row' | 'cross')}
          >
            <option value="row">{t('行(row)', 'Row (row)')}</option>
            <option value="cross">{t('十字(cross)', 'Crosshair (cross)')}</option>
          </SelectField>
          <p className="m-0 text-xs text-fd-muted-foreground">
            {t(
              '行 / 列ドラッグの live 方式は「機能」の行ドラッグの見せ方 / 列ドラッグの見せ方(列の live で ID の左固定ペインへ運ぶと、浮かぶ列にピンのアイコン)。auto は OS の「視差効果を減らす」が有効だと動きません(on で強制)。',
              'The live style for row / column dragging is under Features: Row drag style / Column drag style (with live columns, carrying a column into the left pinned pane with ID shows a pin on the floating column). auto does not animate when the OS "Reduce motion" setting is on (on forces it).',
            )}
          </p>
        </Group>

        <Group title={t('バー表示', 'Bars')}>
          <Toggle name={t('上のバー', 'Top bar')} prop="showTopBar" checked={settings.showTopBar} onChange={(v) => set('showTopBar', v)} />
          <Toggle name={t('下のバー', 'Bottom bar')} prop="showBottomBar" checked={settings.showBottomBar} onChange={(v) => set('showBottomBar', v)} />
          <Toggle
            name={t('選択範囲の集計', 'Selection totals')}
            prop="showSelectionAggregates"
            checked={settings.showSelectionAggregates}
            onChange={(v) => set('showSelectionAggregates', v)}
          />
          <Toggle name={t('フィルターのチップ', 'Filter chips')} prop="showFilterChipBar" checked={settings.showFilterChipBar} onChange={(v) => set('showFilterChipBar', v)} />
          <Toggle name={t('英語の文言', 'English UI text')} prop="localeText" checked={settings.english} onChange={(v) => set('english', v)} />
        </Group>

        <Group title={t('機能', 'Features')}>
          <Toggle name={t('並べ替え', 'Sorting')} prop="enableSorting" checked={settings.enableSorting} onChange={(v) => set('enableSorting', v)} />
          <Toggle name={t('列のフィルター', 'Column filters')} prop="enableColumnFilter" checked={settings.enableColumnFilter} onChange={(v) => set('enableColumnFilter', v)} />
          <SelectField
            name={t('見出しのフィルター欄', 'Header filter row')}
            prop="headerFilters"
            value={settings.headerFilters}
            disabled={!settings.enableColumnFilter}
            onChange={(v) => set('headerFilters', v as Settings['headerFilters'])}
          >
            <option value="off">{t('出さない', 'Off')}</option>
            <option value="on">{t('欄だけ', 'Fields only')}</option>
            <option value="operators">{t('条件のボタンも(operators)', 'With condition buttons (operators)')}</option>
          </SelectField>
          <Toggle
            name={t('1 つの列に 2 つの条件', 'Two conditions per column')}
            prop="filterConditions"
            checked={settings.filterConditions}
            disabled={!settings.enableColumnFilter}
            onChange={(v) => set('filterConditions', v)}
          />
          <Toggle name={t('全体のフィルター', 'Global filter')} prop="enableGlobalFilter" checked={settings.enableGlobalFilter} onChange={(v) => set('enableGlobalFilter', v)} />
          <SelectField
            name={t('全体のフィルターが見る文字', 'What the global filter matches')}
            prop="globalFilterMatch"
            value={settings.globalFilterMatch}
            disabled={!settings.enableGlobalFilter}
            onChange={(v) => set('globalFilterMatch', v as GridGlobalFilterMatch)}
          >
            <option value="value">{t('値(value)', 'Values (value)')}</option>
            <option value="display">{t('画面の文字(display)', 'Displayed text (display)')}</option>
            <option value="both">{t('両方(both)', 'Both (both)')}</option>
          </SelectField>
          <Toggle name={t('手動のフィルター', 'Manual filtering')} prop="manualFiltering" checked={settings.manualFiltering} onChange={(v) => set('manualFiltering', v)} />
          <Toggle name={t('手動の並べ替え', 'Manual sorting')} prop="manualSorting" checked={settings.manualSorting} onChange={(v) => set('manualSorting', v)} />
          <Toggle name={t('候補を非同期に取る', 'Load filter options async')} prop="getFilterOptions" checked={settings.asyncFilterOptions} onChange={(v) => set('asyncFilterOptions', v)} />
          <Toggle name={t('列のメニュー', 'Column menu')} prop="enableColumnMenu" checked={settings.enableColumnMenu} onChange={(v) => set('enableColumnMenu', v)} />
          <Toggle name={t('範囲選択', 'Range selection')} prop="enableRangeSelection" checked={settings.enableRangeSelection} onChange={(v) => set('enableRangeSelection', v)} />
          <Toggle
            name={t('複数の範囲(Ctrl で足す)', 'Multiple ranges (add with Ctrl)')}
            prop="multiRangeSelection"
            checked={settings.multiRangeSelection}
            disabled={!settings.enableRangeSelection}
            onChange={(v) => set('multiRangeSelection', v)}
          />
          <Toggle name={t('元に戻す / やり直す', 'Undo / redo')} prop="enableUndoRedo" checked={settings.enableUndoRedo} onChange={(v) => set('enableUndoRedo', v)} />
          <Toggle name={t('Delete で消す', 'Clear with Delete')} prop="enableClearOnDelete" checked={settings.enableClearOnDelete} onChange={(v) => set('enableClearOnDelete', v)} />
          <Toggle name={t('展開行', 'Detail rows')} prop="detailRow" checked={settings.detailRow} onChange={(v) => set('detailRow', v)} />
          <Toggle name={t('行ドラッグ並び替え', 'Row dragging')} prop="enableRowDrag" checked={settings.enableRowDrag} onChange={(v) => set('enableRowDrag', v)} />
          <SelectField
            name={t('行ドラッグの見せ方', 'Row drag style')}
            prop="rowDragMotion"
            value={settings.rowDragMotion}
            disabled={!settings.enableRowDrag}
            onChange={(v) => set('rowDragMotion', v as 'ghost' | 'live')}
          >
            <option value="ghost">ghost</option>
            <option value="live">live</option>
          </SelectField>
          <Toggle name={t('行の高さを中身に', 'Row height fits content')} prop="autoHeight" checked={settings.autoHeight} onChange={(v) => set('autoHeight', v)} />
          <SelectField
            name={t('縦の揃え', 'Vertical align')}
            prop="verticalAlign"
            value={settings.verticalAlign}
            disabled={!settings.autoHeight}
            onChange={(v) => set('verticalAlign', v as Settings['verticalAlign'])}
          >
            <option value="unset">{t('未指定', 'Not set')}</option>
            <option value="top">top</option>
            <option value="center">center</option>
          </SelectField>
          <SelectField
            name={t('商品名の複数行のエディタ', 'Multi-line editor for product')}
            prop="editor.multiline"
            value={settings.multilineEditor}
            onChange={(v) => set('multilineEditor', v as Settings['multilineEditor'])}
          >
            <option value="off">{t('なし(1 行)', 'None (one line)')}</option>
            <option value="commit">{t('Enter で確定', 'Enter commits')}</option>
            <option value="newline">{t('Enter で改行', 'Enter adds a line')}</option>
          </SelectField>
          <SelectField
            name={t('列見出しの寄せ', 'Header align')}
            prop="headerAlign"
            value={settings.headerAlign}
            onChange={(v) => set('headerAlign', v as Settings['headerAlign'])}
          >
            <option value="follow">{t('未指定(align)', 'Not set (align)')}</option>
            <option value="left">left</option>
            <option value="center">center</option>
            <option value="right">right</option>
          </SelectField>
          <SelectField
            name={t('列ドラッグの見せ方', 'Column drag style')}
            prop="columnDragMotion"
            value={settings.columnDragMotion}
            onChange={(v) => set('columnDragMotion', v as 'ghost' | 'live')}
          >
            <option value="ghost">ghost</option>
            <option value="live">live</option>
          </SelectField>
          <Toggle name={t('列のグループ', 'Column groups')} prop="columnGroups" checked={settings.columnGroups} onChange={(v) => set('columnGroups', v)} />
          <Toggle name={t('セル操作の通知', 'Cell events')} prop={t('onCellClick ほか', 'onCellClick etc.')} checked={settings.cellEventLog} onChange={(v) => set('cellEventLog', v)} />
          <Toggle name={t('セルのメモ', 'Cell notes')} prop="cellNote" checked={settings.cellNote} onChange={(v) => set('cellNote', v)} />
          <Toggle name={t('画面で書けるメモ', 'Editable notes')} prop="cellNotes" checked={settings.cellNotes} onChange={(v) => set('cellNotes', v)} />
          <Toggle
            name={t('右クリックの標準の項目', 'Standard context menu')}
            prop='enableContextMenu="standard"'
            checked={settings.standardContextMenu}
            onChange={(v) => set('standardContextMenu', v)}
          />
          <Toggle name={t('条件付き書式', 'Conditional formatting')} prop="conditionalFormat" checked={settings.conditionalFormat} onChange={(v) => set('conditionalFormat', v)} />
          <Toggle name={t('ラベル行', 'Label rows')} prop="labelRow" checked={settings.labelRow} onChange={(v) => set('labelRow', v)} />
          <Toggle
            name={t('ラベル行を上に留める', 'Keep label rows on top')}
            prop="labelRow.sticky"
            checked={settings.labelRowSticky}
            disabled={!settings.labelRow}
            onChange={(v) => set('labelRowSticky', v)}
          />
          <Toggle name={t('ツリーデータ', 'Tree data')} prop="treeData" checked={settings.treeData} onChange={(v) => set('treeData', v)} />
          <Toggle name={t('合計行', 'Total row')} prop="totalRow" checked={settings.totalRow} onChange={(v) => set('totalRow', v)} />
          <Toggle name={t('固定行', 'Pinned rows')} prop={t('pinnedTopRows ほか', 'pinnedTopRows etc.')} checked={settings.pinnedRows} onChange={(v) => set('pinnedRows', v)} />
          <Toggle name={t('ページ送り', 'Pagination')} prop="pagination" checked={settings.pagination} onChange={(v) => set('pagination', v)} />
          <Toggle name={t('セルの結合', 'Merged cells')} prop="spanRows" checked={settings.cellSpan} onChange={(v) => set('cellSpan', v)} />
          <Toggle name={t('読み込み中', 'Loading')} prop="loading" checked={settings.loading} onChange={(v) => set('loading', v)} />
          <SelectField
            name={t('下の固定行の位置', 'Bottom pinned rows position')}
            prop="pinnedBottomRowsPlacement"
            value={settings.pinnedBottomRowsPlacement}
            disabled={!settings.pinnedRows || !settings.totalRow}
            onChange={(v) => set('pinnedBottomRowsPlacement', v as Settings['pinnedBottomRowsPlacement'])}
          >
            <option value="aboveTotal">aboveTotal</option>
            <option value="belowTotal">belowTotal</option>
          </SelectField>
          <Toggle name={t('スクロール位置', 'Scroll hint')} prop="scrollHint" checked={settings.scrollHint} onChange={(v) => set('scrollHint', v)} />
          <SelectField
            name={t('スクロール位置を出す行数', 'Rows before the scroll hint shows')}
            prop="scrollHint.minRows"
            value={settings.scrollHintMinRows}
            disabled={!settings.scrollHint}
            onChange={(v) => set('scrollHintMinRows', Number(v))}
          >
            <option value={0}>{t('0(常時)', '0 (always)')}</option>
            <option value={1000}>1,000</option>
            <option value={10000}>10,000</option>
          </SelectField>
        </Group>

        <Group title={t('編集 / 検証', 'Editing / validation')}>
          <Toggle name={t('読み取り専用', 'Read only')} prop="readOnly" checked={settings.readOnly} onChange={(v) => set('readOnly', v)} />
          <Toggle name={t('編集できないセルを薄く', 'Dim read-only cells')} prop="dimReadOnlyCells" checked={settings.dimReadOnlyCells} onChange={(v) => set('dimReadOnlyCells', v)} />
          <Toggle name={t('入力の検査の印', 'Validation marks')} prop="showValidationMarks" checked={settings.showValidationMarks} onChange={(v) => set('showValidationMarks', v)} />
          <Toggle name={t('IME の直接入力', 'Direct IME input')} prop="imeDirectInput" checked={settings.imeDirectInput} onChange={(v) => set('imeDirectInput', v)} />
          <Toggle
            name={t('検索できる選択', 'Searchable select')}
            prop="search"
            checked={settings.selectSearch}
            onChange={(v) => set('selectSearch', v)}
          />
          <Toggle name={t('変更の追跡', 'Change tracking')} prop="trackChanges" checked={settings.trackChanges} onChange={(v) => set('trackChanges', v)} />
          <Toggle
            name={t('行の追加と削除も追う', 'Also track added / deleted rows')}
            prop="trackChanges.rows"
            checked={settings.trackRowChanges}
            disabled={!settings.trackChanges}
            onChange={(v) => set('trackRowChanges', v)}
          />
          <Toggle
            name={t('差分の表示', 'Diff view')}
            prop="trackChanges.baseline"
            checked={settings.diffView}
            onChange={(v) => set('diffView', v)}
          />
          <Toggle
            name={t('変更のある行だけ', 'Changed rows only')}
            prop="changedOnly"
            checked={settings.diffChangedOnly}
            disabled={!settings.diffView}
            onChange={(v) => set('diffChangedOnly', v)}
          />
          <Toggle
            name={t('前の値も並べる', 'Show previous values')}
            prop="showOriginal"
            checked={settings.diffShowOriginal}
            disabled={!settings.diffView}
            onChange={(v) => set('diffShowOriginal', v)}
          />
          <Toggle name={t('範囲の飾り', 'Range decorations')} prop="rangeDecorations" checked={settings.rangeDecorations} onChange={(v) => set('rangeDecorations', v)} />
          <Toggle
            name={t('AI エージェントの道具', 'AI agent tools')}
            prop="useGridAgentTools"
            checked={settings.agentTools}
            onChange={(v) => set('agentTools', v)}
          />
          <Toggle
            name={t('時刻・日時・カレンダー', 'Time, date-time, calendar')}
            prop={t("type: 'time' ほか", "type: 'time' etc.")}
            checked={settings.dateTimeEditors}
            onChange={(v) => set('dateTimeEditors', v)}
          />
          <Toggle name={t('複数選択(タグ)', 'Multi-select (tags)')} prop="multiple" checked={settings.multiSelect} onChange={(v) => set('multiSelect', v)} />
          <Toggle name={t('入力行', 'Entry row')} prop="newRow" checked={settings.newRow} onChange={(v) => set('newRow', v)} />
          <Toggle name={t('Excel のキー', 'Excel keys')} prop="excelShortcuts" checked={settings.excelShortcuts} onChange={(v) => set('excelShortcuts', v)} />
          <Toggle name={t('セル内検索(Ctrl+F)', 'Find (Ctrl+F)')} prop="find" checked={settings.find} onChange={(v) => set('find', v)} />
          <Toggle name={t('検索と置換(Ctrl+H)', 'Find and replace (Ctrl+H)')} prop="find.replace" checked={settings.findReplace} onChange={(v) => set('findReplace', v)} />
          <Toggle name={t('書式つきのコピー', 'Rich copy')} prop='copyFormat="rich"' checked={settings.richCopy} onChange={(v) => set('richCopy', v)} />
          <Toggle name={t('列の名前の行もコピー', 'Copy column headers')} prop="copyHeaders" checked={settings.copyHeaders} onChange={(v) => set('copyHeaders', v)} />
          <Toggle name={t('フィルハンドル', 'Fill handle')} prop="fillHandle" checked={settings.fillHandle} onChange={(v) => set('fillHandle', v)} />
          <Toggle
            name={t('範囲いっぱいに貼る', 'Paste fills the selection')}
            prop="pasteFillsSelection"
            checked={settings.pasteFillsSelection}
            onChange={(v) => set('pasteFillsSelection', v)}
          />
          <Toggle name={t('読めない日付に印', 'Mark unreadable dates')} prop="strict" checked={settings.strictEditors} onChange={(v) => set('strictEditors', v)} />
          <SelectField
            name={t('並びが変わったときのアクティブセル', 'Active cell when the order changes')}
            prop="activeCellFollows"
            value={settings.activeCellFollows}
            onChange={(v) => set('activeCellFollows', v as Settings['activeCellFollows'])}
          >
            <option value="position">{t('表示位置(position)', 'Same position (position)')}</option>
            <option value="row">{t('押した行(row)', 'Clicked row (row)')}</option>
          </SelectField>
          <Toggle name={t('ライブの更新', 'Live updates')} prop="applyRows" checked={settings.liveUpdates} onChange={(v) => set('liveUpdates', v)} />
          <p className="m-0 text-xs text-fd-muted-foreground">
            {t(
              '数量で並べ替えてセルを押し、ライブの更新を入れると、activeCellFollows の position(表示位置に残る)と row(押した行に付いていく)を比べられます。',
              'Sort by Qty, click a cell and turn on live updates to compare activeCellFollows position (stays at the same place) with row (follows the clicked row).',
            )}
          </p>
        </Group>

        <Group title={t('ダイアログ(popupContainer)', 'Dialog (popupContainer)')}>
          <Toggle name={t('ダイアログの中に置く', 'Put it in a dialog')} prop="<dialog>" checked={settings.inDialog} onChange={(v) => set('inDialog', v)} />
          <SelectField
            name={t('ポップアップの置き場所', 'Where popups render')}
            prop="popupContainer"
            value={settings.popupContainer}
            onChange={(v) => set('popupContainer', v as 'auto' | 'body')}
          >
            <option value="auto">auto</option>
            <option value="body">body</option>
          </SelectField>
        </Group>

        <Group title={t('行選択(チェックボックス)', 'Row selection (checkboxes)')}>
          <Toggle name={t('行選択', 'Row selection')} prop="enableRowSelection" checked={settings.enableRowSelection} onChange={(v) => set('enableRowSelection', v)} />
          <SelectField
            name={t('選び方', 'Selection mode')}
            prop="rowSelectionMode"
            value={settings.rowSelectionMode}
            disabled={!settings.enableRowSelection}
            onChange={(v) => set('rowSelectionMode', v as RowSelectionMode)}
          >
            <option value="multiple">{t('いくつでも(multiple)', 'Any number (multiple)')}</option>
            <option value="single">{t('1 行だけ(single)', 'One row (single)')}</option>
          </SelectField>
          <Toggle
            name={t('すべて選ぶのチェック', 'Select-all checkbox')}
            prop="enableSelectAllRows"
            checked={settings.enableSelectAllRows}
            disabled={!settings.enableRowSelection}
            onChange={(v) => set('enableSelectAllRows', v)}
          />
        </Group>

        {/* 変更(2026-12-04): 「リセット」は最後に押したプリセットへ戻す(表も作り直す)。素の表へはプリセットの「標準」で */}
        <button
          type="button"
          className="rounded-md border px-3 py-1.5 text-sm hover:bg-fd-accent"
          onClick={() => applyPreset(basePreset.id)}
        >
          {t(`「${basePreset.label}」に戻す`, `Back to “${basePreset.labelEn}”`)}
        </button>
      </aside>

      {/* グリッド + スニペット。変更(2026-12-04): lg より狭い画面(スマホ)では「表 → スイッチ → コード」の順にする
          (スイッチの下だと表が約 4 画面ぶん下になり、変えた結果が見えないため)。狭い画面ではこの箱を contents にして、表とコードを外側の並びへ出す */}
      <div className="contents lg:flex lg:min-w-0 lg:flex-1 lg:flex-col lg:gap-4">
        <div className="order-first min-w-0 lg:order-none">
          <PlaygroundGrid
            key={`${settings.rowCount}-${settings.labelRow}-${settings.autoHeight}-${presetRun}`}
            settings={settings}
            lang={lang}
          />
        </div>
        <div className="order-last min-w-0 rounded-lg border border-fd-border lg:order-none">
          <div className="flex items-center justify-between border-b border-fd-border px-3 py-1.5">
            <span className="text-xs font-semibold text-fd-muted-foreground">
              {t('この設定を再現するコード', 'Code for these settings')}
            </span>
            <button
              type="button"
              className="rounded-md border px-2 py-0.5 text-xs hover:bg-fd-accent"
              onClick={() => {
                navigator.clipboard.writeText(snippet).then(() => {
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                });
              }}
            >
              {copied ? t('✓ コピーしました', '✓ Copied') : t('コピー', 'Copy')}
            </button>
          </div>
          <pre className="overflow-x-auto p-3 text-xs leading-relaxed">
            <code>{snippet}</code>
          </pre>
        </div>
      </div>
      </div>
    </div>
  );
}