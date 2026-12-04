'use client';

// Props プレイグラウンド: 主要 props をその場で切り替えて挙動を試せる操作環境。
// 選択内容は下部の JSX スニペットへリアルタイム反映される(コピー可)。
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  SpreadsheetGrid,
  numberFormatter,
  type DetailRowOptions,
  type GetFilterOptionsParams,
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

// 追加(1.14.0): AI エージェントの道具の操作盤。入口 /ai を読み込むので、トグルを入れたときだけ読み込む。
const AgentToolsConsole = dynamic(() => import('../demo/agent-tools-console').then((m) => m.AgentToolsConsole), {
  ssr: false,
  loading: () => <p className="text-sm text-fd-muted-foreground">読み込み中…</p>,
}) as typeof import('../demo/agent-tools-console').AgentToolsConsole;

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

const CATEGORIES = ['家電', '食品', '衣料', '書籍', '雑貨'];
const STATUSES = ['受注', '出荷準備', '出荷済', 'キャンセル'];
// 追加(1.11.0): 複数選択の列(タグ)の候補。
const TAGS = [
  { value: 'sale', label: 'セール' },
  { value: 'new', label: '新商品' },
  { value: 'gift', label: 'ギフト' },
  { value: 'limited', label: '数量限定' },
  { value: 'eco', label: 'エコ' },
  { value: 'bulk', label: 'まとめ買い' },
];
// 追加(1.11.0): トグルで足す列(時刻・日時のエディタ = 出荷の時刻 / 確認日時、複数選択 = タグ)。列は state に持つので、
//   トグルを外したら除き、入れたら末尾に足す(並べ替えた位置は state に残る)。
const DATE_TIME_COLUMNS: GridColumn<Row>[] = [
  { key: 'shipTime', title: '出荷時刻', width: 90, editable: true, editor: { type: 'time', picker: 'list', step: 30 } },
  {
    key: 'checkedAt',
    title: '確認日時',
    width: 160,
    editable: true,
    filterType: 'auto',
    editor: { type: 'datetime', defaultTime: '09:00', timeInput: true },
  },
];
const MULTI_SELECT_COLUMNS: GridColumn<Row>[] = [
  { key: 'tags', title: 'タグ', width: 200, editable: true, filterType: 'set', editor: { type: 'select', multiple: true, options: TAGS } },
];

// 単価の表示整形。合計行 ON のときは平均の小数を 1 桁に丸める版へ差し替える(単価は整数なのでデータ行の見た目は同じ)。
const priceFormatter = numberFormatter<Row>();
const priceFormatterForTotal = numberFormatter<Row>({ maximumFractionDigits: 1 });

// 初期の列定義。PlaygroundGrid では state に持ち onColumnsChange で controlled にする(列 D&D / 固定切替 / 表示切替 /
//   列チューザーの並べ替えは controlled columns のときだけ有効 = ヘッダー右端の grip が出る)。
const initialColumns: GridColumn<Row>[] = [
  { key: 'id', title: 'ID', width: 80, align: 'right', pinned: 'left' },
  { key: 'name', title: '商品名', width: 180, filterType: 'text', editable: true },
  { key: 'category', title: 'カテゴリ', width: 110, filterType: 'set' },
  {
    key: 'status',
    title: '状態',
    width: 120,
    filterType: 'set',
    editable: true,
    editor: {
      type: 'select',
      options: STATUSES.map((v) => ({ label: v, value: v })),
    },
  },
  {
    key: 'qty',
    title: '数量',
    width: 100,
    align: 'right',
    filterType: 'number',
    editable: true,
    // min / integer はそのまま値の検査になる(validate なしで、負数や小数に印とメッセージ)。
    editor: { type: 'number', min: 0, integer: true },
  },
  {
    key: 'price',
    title: '単価',
    width: 120,
    align: 'right',
    filterType: 'number',
    valueFormatter: priceFormatter,
    editable: true,
    editor: { type: 'number', min: 0 },
  },
  { key: 'registered', title: '登録日', width: 130, filterType: 'date', editable: true, editor: { type: 'date' } },
  { key: 'active', title: '有効', width: 80, align: 'center', editable: true, editor: { type: 'checkbox' } },
];

// 追加(1.6.0): 列のグループ(columnGroups)。ON で「商品」(商品名 / カテゴリ)と「受注」(状態 + 「数と値段」= 数量 / 単価)の
//   見出しの段を足す。「受注」は開閉でき、閉じると状態だけを残す。ID・登録日・有効はグループに入らないので上まで伸びる。
const PLAYGROUND_COLUMN_GROUPS: GridColumnGroup[] = [
  { key: 'item', title: '商品', children: ['name', 'category'] },
  {
    key: 'order',
    title: '受注',
    collapsible: { keep: ['status'] },
    children: ['status', { key: 'amount', title: '数と値段', children: ['qty', 'price'] }],
  },
];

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
// 固定行(pinnedTopRows / pinnedBottomRows)の行。本体とは別の配列で、id は本体と重ならない負値。
const PINNED_TOP_ROWS: Row[] = [
  { id: -1001, name: '目標', category: '', status: '', qty: 300, price: 1500, registered: '', active: true },
];
const PINNED_BOTTOM_ROWS: Row[] = [
  { id: -1002, name: '前年', category: '', status: '', qty: 240, price: 1350, registered: '', active: false },
];

function buildRows(count: number, longNames = false): Row[] {
  const rand = mulberry32(42);
  const rows: Row[] = new Array(count);
  for (let i = 0; i < count; i++) {
    const category = CATEGORIES[Math.floor(rand() * CATEGORIES.length)];
    const month = 1 + Math.floor(rand() * 12);
    const day = 1 + Math.floor(rand() * 28);
    rows[i] = {
      id: i + 1,
      name:
        longNames && i % 3 === 1
          ? `${category} サンプル ${i + 1}(季節限定のまとめ買いセット。倉庫 B の棚 3 から出荷します)`
          : `${category} サンプル ${i + 1}`,
      category,
      status: STATUSES[Math.floor(rand() * STATUSES.length)],
      qty: Math.floor(rand() * 500),
      price: (1 + Math.floor(rand() * 300)) * 10,
      registered: `2026-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
      active: rand() > 0.3,
      shipTime: i % 4 === 3 ? null : `${String(9 + (i % 9)).padStart(2, '0')}:${i % 2 === 0 ? '00' : '30'}`,
      checkedAt: i % 3 === 2 ? null : `2026-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}T${String(8 + (i % 10)).padStart(2, '0')}:00`,
      tags: TAGS.filter((_, t) => (i + t) % 4 === 0 || (i * 7 + t) % 9 === 0).map((tag) => tag.value),
    };
  }
  return rows;
}

// ラベル行(見出し行)を 20 行ごとに差し込む。見出し行は rows に混在させ、labelRow.isLabelRow で識別する。
const LABEL_ROW_INTERVAL = 20;
function insertLabelRows(rows: Row[]): Row[] {
  const out: Row[] = [];
  for (let i = 0; i < rows.length; i++) {
    if (i % LABEL_ROW_INTERVAL === 0) {
      const section = i / LABEL_ROW_INTERVAL + 1;
      const last = Math.min(i + LABEL_ROW_INTERVAL, rows.length);
      out.push({
        id: -section,
        kind: 'label',
        name: `第 ${section} 節(ID ${rows[i].id} 〜 ${rows[last - 1].id})`,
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
};

function buildSnippet(s: Settings): string {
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
    `  enableUndoRedo={${s.enableUndoRedo}}`,
    `  enableClearOnDelete={${s.enableClearOnDelete}}`,
    `  readOnly={${s.readOnly}}`,
    `  dimReadOnlyCells={${s.dimReadOnlyCells}}`,
    `  showValidationMarks={${s.showValidationMarks}}`,
    ...(s.imeDirectInput ? ['  imeDirectInput'] : []),
    ...(s.selectSearch
      ? [
          "  // columns の状態列: editor: { type: 'select', options: STATUSES, search: true }",
          "  // columns のカテゴリ列: editor: { type: 'select', options: CATEGORIES, search: true, allowFreeText: true }",
        ]
      : []),
    ...(s.newRow ? ['  createRow={() => ({ id: nextId(), name: \'\', qty: 0, price: 0 /* … */ })}', '  newRow'] : []),
    ...(s.excelShortcuts ? ['  excelShortcuts'] : []),
    ...(s.dateTimeEditors
      ? [
          "  // columns の登録日: editor: { type: 'date', picker: 'calendar' }",
          "  // columns の出荷時刻: editor: { type: 'time', picker: 'list', step: 30 }",
          "  // columns の確認日時: editor: { type: 'datetime', defaultTime: '09:00', timeInput: true }",
        ]
      : []),
    ...(s.multiSelect ? ["  // columns のタグ: editor: { type: 'select', multiple: true, options: TAGS }(値は string[])"] : []),
    ...(s.diffView
      ? [
          `  trackChanges={{ baseline: savedRows, showRemoved: true${s.diffChangedOnly ? ', changedOnly: true' : ''}${s.diffShowOriginal ? ', showOriginal: true' : ''} }}`,
          '  // 前 / 次の変更へ: gridRef.current?.goToPrevChange() / goToNextChange()',
        ]
      : s.trackChanges
      ? [
          s.trackRowChanges ? '  trackChanges={{ rows: true }}' : '  trackChanges',
          '  onChangesChange={({ rowCount }) => setUnsavedRows(rowCount)}',
          '  enableContextMenu',
          '  getContextMenuItems={(params) => params.revertItems ?? []}',
        ]
      : []),
    ...(s.treeData
      ? [
          "  treeData={{ getParentKey: (row) => row.parentId, column: 'name' }}",
          "  // columns の数量列: aggFunc: 'sum'(子を持つ行に下の行の合計)",
        ]
      : []),
    ...(s.rangeDecorations
      ? [
          '  rangeDecorations={[',
          "    { id: 'review', rowKeys: [3, 4, 5], columnKeys: ['qty', 'price'], label: '確認中', color: '#d97706', fill: true },",
          "    { id: 'approval', rowKeys: [8, 9], columnKeys: ['name', 'category'], label: '要承認', color: '#dc2626', lineStyle: 'dashed' },",
          '  ]}',
        ]
      : []),
    ...(s.findReplace ? ['  find={{ replace: true }}'] : s.find ? ['  find'] : []),
    ...(s.richCopy ? ['  copyFormat="rich"'] : []),
    ...(s.copyHeaders ? ['  copyHeaders'] : []),
    ...(s.fillHandle ? ['  fillHandle'] : []),
    // 追加(1.2.0): pasteFillsSelection は既定 true、activeCellFollows は既定 'position' のため、既定と違うときだけ載せる。
    ...(s.pasteFillsSelection ? [] : ['  pasteFillsSelection={false}']),
    ...(s.strictEditors ? ["  // columns の登録日列: editor: { type: 'date', strict: true }"] : []),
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
      "    { key: 'item', title: '商品', children: ['name', 'category'] },",
      "    { key: 'order', title: '受注', collapsible: { keep: ['status'] }, children: ['status', { key: 'amount', title: '数と値段', children: ['qty', 'price'] }] },",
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
    lines.push("  // columns の数量列: conditionalFormat: { dataBar: {} } / 単価列: { colorScale: {} } / 状態列: { chips: { 受注: 'info', 出荷準備: 'warning', 出荷済: 'good', キャンセル: 'critical' } }");
  }
  // autoHeight / verticalAlign は既定 OFF / 未指定のため、指定したときだけスニペットへ載せる。
  if (s.autoHeight) {
    lines.push('  autoHeight // columns の商品名列: autoHeight: true(折り返して行の高さを中身に合わせる)');
    if (s.verticalAlign !== 'unset') {
      lines.push(`  verticalAlign="${s.verticalAlign}"`);
    }
  }
  if (s.multilineEditor !== 'off') {
    lines.push(
      s.multilineEditor === 'commit'
        ? "  // columns の商品名列: editor: { type: 'text', multiline: true }(Enter で確定、Alt+Enter / Ctrl(⌘)+Enter で改行)"
        : "  // columns の商品名列: editor: { type: 'text', multiline: true, enterKey: 'newline' }(Enter で改行、Ctrl(⌘)+Enter で確定)",
    );
  }
  if (s.headerAlign !== 'follow') {
    lines.push(`  // columns の各列: headerAlign: '${s.headerAlign}'(未指定なら列の align に合わせる)`);
  }
  if (s.cellNote) {
    lines.push("  // columns の単価列: cellNote: ({ value }) => (value < 300 ? '販売単価が 300 円未満です。\\n仕入単価を確認してください。' : undefined)");
  }
  // セル操作の通知は既定 OFF(未指定)のため、ON のときだけスニペットへ載せる。
  if (s.cellEventLog) {
    lines.push(
      '  onCellClick={({ row, columnKey, event }) => log(\'click\', row.id, columnKey, event.ctrlKey)}',
      '  onCellDoubleClick={({ row, columnKey }) => log(\'dblclick\', row.id, columnKey)} // params.preventDefault() で編集開始を止める',
      '  onActiveCellChange={(cell) => log(\'active\', cell?.rowKey, cell?.columnKey)}',
      '  onPasteSkipped={({ cells }) => log(\'pasteSkipped\', cells.length)} // 編集できないセル / reject の列で書かなかったセル',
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
      "  // columns: 商品名 aggFunc: 'count' / 数量 aggFunc: 'sum' / 単価 aggFunc: 'avg'",
      '  totalRow',
    );
  }
  // pinnedTopRows / pinnedBottomRows は既定 OFF(undefined)のため、ON のときだけスニペットへ載せる。
  if (s.pinnedRows) {
    lines.push("  pinnedTopRows={[{ id: -1001, name: '目標', qty: 300, price: 1500, … }]}", "  pinnedBottomRows={[{ id: -1002, name: '前年', qty: 240, price: 1350, … }]}");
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
        '// 自分のチャット: agentTools.definitions を AI に渡し、呼ばれた道具は agentTools.execute(name, input) で動かす',
        '// WebMCP: registerGridAgentTools(agentTools, { signal })',
      ]
    : [];
  if (s.inDialog) {
    // ダイアログの中に置くときは、<dialog> で包んだ形にする(popupContainer の 'auto' はこの <dialog> の中へ描く)。
    return ['<dialog ref={dialogRef}>', ...lines.map((line) => `  ${line}`), '</dialog>', ...agentLines].join('\n');
  }
  return [...lines, ...agentLines].join('\n');
}

// 展開行のカード(detailRow.render)。行の内訳を簡単な定義リストで見せる。
const playgroundDetailRow: DetailRowOptions<Row> = {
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
          閉じる
        </button>
      </div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        <dt className="text-fd-muted-foreground">カテゴリ</dt>
        <dd>{row.category}</dd>
        <dt className="text-fd-muted-foreground">状態</dt>
        <dd>{row.status}</dd>
        <dt className="text-fd-muted-foreground">小計</dt>
        <dd>{(row.qty * row.price).toLocaleString('ja-JP')} 円</dd>
        <dt className="text-fd-muted-foreground">登録日</dt>
        <dd>{row.registered}</dd>
      </dl>
    </div>
  ),
};

// rowCount / labelRow / autoHeight(長い商品名の行を混ぜる)変更時は key で再マウントし、rows state・undo 履歴・内部状態をリセットする
function PlaygroundGrid({ settings }: { settings: Settings }) {
  const initialRows = useMemo(
    () => {
      const built = buildRows(settings.rowCount, settings.autoHeight);
      return settings.labelRow ? insertLabelRows(built) : built;
    },
    [settings.rowCount, settings.labelRow, settings.autoHeight],
  );
  const [rows, setRows] = useState<Row[]>(initialRows);
  // 追加(1.13.0): 差分の表示の比べる相手(トグルを ON にした時点の行。共有の URL から開いたときは最初の行)。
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
  const [columns, setColumns] = useState<GridColumn<Row>[]>(initialColumns);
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
          return settings.selectSearch
            ? {
                ...column,
                editable: true,
                editor: {
                  type: 'select',
                  options: CATEGORIES.map((v) => ({ label: v, value: v })),
                  search: true,
                  allowFreeText: true,
                },
              }
            : column;
        }
        if (column.key === 'status') {
          return {
            ...column,
            // 追加(1.7.0): selectSearch ON で打って絞れる選択に。
            editor: settings.selectSearch
              ? { type: 'select', options: STATUSES.map((v) => ({ label: v, value: v })), search: true }
              : column.editor,
            conditionalFormat: settings.conditionalFormat
              ? { chips: { 受注: 'info', 出荷準備: 'warning', 出荷済: 'good', キャンセル: { tone: 'critical', icon: true } } }
              : undefined,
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
                    ? '販売単価が 300 円未満です。\n仕入単価を確認してください。'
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
              ? ({ value }) => (typeof value === 'number' && value < 10 ? '在庫が少なくなっています。' : undefined)
              : undefined,
          };
        }
        return column;
      })
        // 追加(1.11.0): トグルで足す列を出し入れする。
        .filter(
          (column) =>
            (settings.dateTimeEditors || !DATE_TIME_COLUMNS.some((extra) => extra.key === column.key)) &&
            (settings.multiSelect || !MULTI_SELECT_COLUMNS.some((extra) => extra.key === column.key)),
        )
        .concat(
          [...(settings.dateTimeEditors ? DATE_TIME_COLUMNS : []), ...(settings.multiSelect ? MULTI_SELECT_COLUMNS : [])].filter(
            (extra) => !columns.some((column) => column.key === extra.key),
          ),
        )
        // 列見出しの寄せ。'follow' は undefined(列の align に合わせる)。onColumnsChange で state へ戻った値も毎回上書きする。
        .map((column) => ({ ...column, headerAlign: settings.headerAlign === 'follow' ? undefined : settings.headerAlign })),
    [
      columns,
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
          options: values.slice(0, LIMIT).map((v) => ({ label: v || '(空白)', value: v })),
          truncated: values.length > LIMIT,
        };
      },
    [rows],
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

  const grid = (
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
      enableGlobalFilter={settings.enableGlobalFilter}
      globalFilterMatch={settings.globalFilterMatch}
      enableColumnMenu={settings.enableColumnMenu}
      enableRangeSelection={settings.enableRangeSelection}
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
      detailRow={settings.detailRow ? playgroundDetailRow : undefined}
      enableRowDrag={settings.enableRowDrag}
      rowDragMotion={settings.rowDragMotion}
      columnDragMotion={settings.columnDragMotion}
      columnGroups={settings.columnGroups ? PLAYGROUND_COLUMN_GROUPS : undefined}
      manualFiltering={settings.manualFiltering}
      manualSorting={settings.manualSorting}
      getFilterOptions={settings.asyncFilterOptions ? getFilterOptions : undefined}
      totalRow={settings.totalRow}
      pinnedTopRows={settings.pinnedRows ? PINNED_TOP_ROWS : undefined}
      pinnedBottomRows={settings.pinnedRows ? PINNED_BOTTOM_ROWS : undefined}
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
                `onPasteSkipped: ${cells.length} セル(${cells
                  .slice(0, 3)
                  .map((cell) => `${cell.columnKey}#${String(cell.rowKey)} ${cell.reason}`)
                  .join(', ')}${cells.length > 3 ? ' …' : ''})`,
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
                label: '確認中',
                color: '#d97706',
                fill: true,
              },
              { id: 'approval', rowKeys: [8, 9], columnKeys: ['name', 'category'], label: '要承認', color: '#dc2626', lineStyle: 'dashed' },
            ]
          : undefined
      }
      treeData={settings.treeData ? PLAYGROUND_TREE_DATA : undefined}
      createRow={createRow}
      newRow={settings.newRow}
      excelShortcuts={settings.excelShortcuts ? true : undefined}
      onChangesChange={setUnsaved}
      enableContextMenu={settings.trackChanges || settings.diffView}
      getContextMenuItems={settings.trackChanges || settings.diffView ? (params) => params.revertItems ?? [] : undefined}
    />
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
            外部更新(先頭付近の 3 セルを書き換え)
          </button>
          <button
            type="button"
            className="rounded-md border border-fd-border px-2 py-1 hover:bg-fd-accent"
            onClick={applyExternalUpdateKeepingHistory}
          >
            外部更新(元に戻すの履歴を残す)
          </button>
          <span className="text-fd-muted-foreground">
            編集・貼り付け・undo でも変わったセルが光ります。右のボタンは applyRows(…, {'{'} undoable: false {'}'}) で渡すので、先に直したセルを
            Ctrl+Z で戻せます。
          </span>
        </div>
      ) : null}
      {settings.diffView ? (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <button type="button" className="rounded-md border border-fd-border px-2 py-1 hover:bg-fd-accent" onClick={() => gridRef.current?.goToPrevChange()}>
            ▲ 前の変更へ
          </button>
          <button type="button" className="rounded-md border border-fd-border px-2 py-1 hover:bg-fd-accent" onClick={() => gridRef.current?.goToNextChange()}>
            ▼ 次の変更へ
          </button>
          <button type="button" className="rounded-md border border-fd-border px-2 py-1 hover:bg-fd-accent" onClick={removeSelectedRows}>
            選んだ行を消す(applyRows)
          </button>
          <button type="button" className="rounded-md border border-fd-border px-2 py-1 hover:bg-fd-accent" onClick={() => setDiffBaseline(rows)}>
            比べる相手を今の行にする(baseline)
          </button>
          <span className="text-fd-muted-foreground">
            ON にした時点の行と比べます。セルを直す・行を足す / 消すと色が付き、下のバーにも件数と ▲ ▼ が出ます。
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
            「確認中」を 1 行下へ(枠が滑る)
          </button>
          <span className="text-fd-muted-foreground">枠はポインタを受けないので、上からセルを選んだり直したりできます。並べ替えると離れた行の枠は分かれます。</span>
        </div>
      ) : null}
      {settings.trackChanges && !settings.diffView ? (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="font-medium">
            未保存 {unsaved.rowCount} 行・{unsaved.cellCount} セル
            {settings.trackRowChanges ? `・追加 ${unsaved.addedCount ?? 0} 行・削除 ${unsaved.removedCount ?? 0} 行` : ''}
          </span>
          {settings.trackRowChanges ? (
            <button
              type="button"
              className="rounded-md border border-fd-border px-2 py-1 hover:bg-fd-accent"
              onClick={removeSelectedRows}
            >
              選んだ行を消す(applyRows)
            </button>
          ) : null}
          <button
            type="button"
            className="rounded-md border border-fd-border px-2 py-1 hover:bg-fd-accent disabled:opacity-40"
            disabled={unsaved.rowCount === 0 && !unsaved.addedCount && !unsaved.removedCount}
            onClick={() => gridRef.current?.markChangesSaved()}
          >
            保存済みにする(markChangesSaved)
          </button>
          <button
            type="button"
            className="rounded-md border border-fd-border px-2 py-1 hover:bg-fd-accent disabled:opacity-40"
            disabled={unsaved.rowCount === 0 && !unsaved.addedCount && !unsaved.removedCount}
            onClick={() => gridRef.current?.revertChanges()}
          >
            すべて取り消す(revertChanges)
          </button>
          <button
            type="button"
            className="rounded-md border border-fd-border px-2 py-1 hover:bg-fd-accent"
            onClick={applyExternalUpdate}
          >
            外部更新(先頭付近の 3 セルを書き換え)
          </button>
          <button
            type="button"
            className="rounded-md border border-fd-border px-2 py-1 hover:bg-fd-accent"
            onClick={() => gridRef.current?.applyRows(externalUpdate, { asSaved: true })}
          >
            サーバーの値として取り込む(applyRows の asSaved)
          </button>
          <span className="text-fd-muted-foreground">
            直したセルの左上に三角、行番号の左上に点が付きます。元の値へ打ち直すと消えます。右クリックでセル / 行 / 選択範囲の変更を取り消せます。「サーバーの値として取り込む」は書き換えた値を保存済みの値にします(直しているセルは自分の値のまま)。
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
            ダイアログで開く
          </button>
          <span className="text-fd-muted-foreground">
            popupContainer=&quot;{settings.popupContainer}&quot;。&quot;body&quot; にすると、列メニューなどがダイアログの後ろに隠れます。
          </span>
        </div>
      ) : null}
      {settings.inDialog ? (
        <dialog
          ref={dialogRef}
          className="w-[min(960px,94vw)] rounded-lg border border-fd-border bg-fd-background p-4 text-fd-foreground shadow-xl backdrop:bg-black/40"
        >
          <div className="mb-3 flex items-center justify-between">
            <strong>ダイアログの中のグリッド</strong>
            <button type="button" className="rounded px-2 py-1 text-sm hover:bg-fd-accent" onClick={() => dialogRef.current?.close()}>
              閉じる
            </button>
          </div>
          {grid}
        </dialog>
      ) : (
        grid
      )}
      {settings.agentTools ? (
        <AgentToolsConsole grid={gridRef} columns={gridColumns} name="playground" description="商品の受注の表" />
      ) : null}
      {settings.cellEventLog ? (
        <div className="min-h-[7.5rem] rounded-lg border border-fd-border p-3 font-mono text-xs text-fd-muted-foreground">
          {eventLog.length === 0 ? <p className="m-0">(セルをクリック / ダブルクリック / 矢印キーで移動するとここに出ます)</p> : null}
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

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <code className="text-xs">{label}</code>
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
  const [settings, setSettings] = useState<Settings>(DEFAULTS);
  const [copied, setCopied] = useState(false);

  const set = <K extends keyof Settings>(key: K, value: Settings[K]) =>
    setSettings((prev) => ({ ...prev, [key]: value }));

  const snippet = buildSnippet(settings);

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 py-6 lg:flex-row">
      {/* 操作パネル */}
      <aside className="flex w-full shrink-0 flex-col gap-3 lg:w-64">
        <Group title="テーマ / 寸法">
          <label className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-sm">
            theme
            <select
              className={selectClass}
              value={settings.theme}
              onChange={(e) => set('theme', e.target.value as GridTheme)}
            >
              <option value="class">class</option>
              <option value="auto">auto</option>
              <option value="light">light</option>
              <option value="dark">dark</option>
            </select>
          </label>
          <label className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-sm">
            density
            <select
              className={selectClass}
              value={settings.density}
              onChange={(e) => set('density', e.target.value as GridDensity)}
            >
              <option value="standard">standard</option>
              <option value="compact">compact</option>
              <option value="comfortable">comfortable</option>
            </select>
          </label>
          <label className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-sm">
            height
            <select
              className={selectClass}
              value={settings.height}
              onChange={(e) => set('height', Number(e.target.value))}
            >
              <option value={280}>280px</option>
              <option value={440}>440px</option>
              <option value={600}>600px</option>
            </select>
          </label>
          <label className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-sm">
            行数
            <select
              className={selectClass}
              value={settings.rowCount}
              onChange={(e) => set('rowCount', Number(e.target.value))}
            >
              <option value={100}>100</option>
              <option value={1000}>1,000</option>
              <option value={100000}>100,000</option>
            </select>
          </label>
        </Group>

        <Group title="モーション">
          <label className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-sm">
            motion
            <select
              className={selectClass}
              value={settings.motion}
              onChange={(e) => set('motion', e.target.value as GridMotion)}
            >
              <option value="auto">auto</option>
              <option value="on">on</option>
              <option value="off">off</option>
            </select>
          </label>
          <Toggle label="animateRows" checked={settings.animateRows} onChange={(v) => set('animateRows', v)} />
          <Toggle label="showCopyRange" checked={settings.showCopyRange} onChange={(v) => set('showCopyRange', v)} />
          <Toggle label="highlightChanges" checked={settings.highlightChanges} onChange={(v) => set('highlightChanges', v)} />
          <label className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-sm">
            <code className="text-xs">hoverHighlight</code>
            <select
              className={selectClass}
              value={settings.hoverHighlight}
              onChange={(e) => set('hoverHighlight', e.target.value as 'row' | 'cross')}
            >
              <option value="row">row</option>
              <option value="cross">cross</option>
            </select>
          </label>
          <p className="m-0 text-xs text-fd-muted-foreground">
            行 / 列ドラッグの live 方式は「機能」の rowDragMotion / columnDragMotion(列の live で ID の左固定ペインへ運ぶと、浮かぶ列にピンのアイコン)。auto は OS の「視差効果を減らす」が有効だと動きません(on で強制)。
          </p>
        </Group>

        <Group title="バー表示">
          <Toggle label="showTopBar" checked={settings.showTopBar} onChange={(v) => set('showTopBar', v)} />
          <Toggle label="showBottomBar" checked={settings.showBottomBar} onChange={(v) => set('showBottomBar', v)} />
          <Toggle
            label="showSelectionAggregates(選択範囲の平均・個数・合計)"
            checked={settings.showSelectionAggregates}
            onChange={(v) => set('showSelectionAggregates', v)}
          />
          <Toggle label="showFilterChipBar" checked={settings.showFilterChipBar} onChange={(v) => set('showFilterChipBar', v)} />
          <Toggle
            label="localeText(グリッドの文言を英語に = localeTextEn)"
            checked={settings.english}
            onChange={(v) => set('english', v)}
          />
        </Group>

        <Group title="機能">
          <Toggle label="enableSorting" checked={settings.enableSorting} onChange={(v) => set('enableSorting', v)} />
          <Toggle label="enableColumnFilter" checked={settings.enableColumnFilter} onChange={(v) => set('enableColumnFilter', v)} />
          <Toggle label="enableGlobalFilter" checked={settings.enableGlobalFilter} onChange={(v) => set('enableGlobalFilter', v)} />
          <label className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-sm">
            <code className="text-xs">globalFilterMatch</code>
            <select
              className={selectClass}
              value={settings.globalFilterMatch}
              onChange={(e) => set('globalFilterMatch', e.target.value as GridGlobalFilterMatch)}
              disabled={!settings.enableGlobalFilter}
            >
              <option value="value">value</option>
              <option value="display">display</option>
              <option value="both">both</option>
            </select>
          </label>
          <Toggle label="manualFiltering" checked={settings.manualFiltering} onChange={(v) => set('manualFiltering', v)} />
          <Toggle label="manualSorting" checked={settings.manualSorting} onChange={(v) => set('manualSorting', v)} />
          <Toggle label="getFilterOptions" checked={settings.asyncFilterOptions} onChange={(v) => set('asyncFilterOptions', v)} />
          <Toggle label="enableColumnMenu" checked={settings.enableColumnMenu} onChange={(v) => set('enableColumnMenu', v)} />
          <Toggle label="enableRangeSelection" checked={settings.enableRangeSelection} onChange={(v) => set('enableRangeSelection', v)} />
          <Toggle label="enableUndoRedo" checked={settings.enableUndoRedo} onChange={(v) => set('enableUndoRedo', v)} />
          <Toggle label="enableClearOnDelete" checked={settings.enableClearOnDelete} onChange={(v) => set('enableClearOnDelete', v)} />
          <Toggle label="detailRow" checked={settings.detailRow} onChange={(v) => set('detailRow', v)} />
          <Toggle label="enableRowDrag" checked={settings.enableRowDrag} onChange={(v) => set('enableRowDrag', v)} />
          <label className={`flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-sm ${settings.enableRowDrag ? '' : 'opacity-50'}`}>
            <code className="text-xs">rowDragMotion</code>
            <select
              className={selectClass}
              value={settings.rowDragMotion}
              disabled={!settings.enableRowDrag}
              onChange={(e) => set('rowDragMotion', e.target.value as 'ghost' | 'live')}
            >
              <option value="ghost">ghost</option>
              <option value="live">live</option>
            </select>
          </label>
          <Toggle label="autoHeight(商品名の列を折り返す)" checked={settings.autoHeight} onChange={(v) => set('autoHeight', v)} />
          <label className={`flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-sm ${settings.autoHeight ? '' : 'opacity-50'}`}>
            <code className="text-xs">verticalAlign</code>
            <select
              className={selectClass}
              value={settings.verticalAlign}
              disabled={!settings.autoHeight}
              onChange={(e) => set('verticalAlign', e.target.value as Settings['verticalAlign'])}
            >
              <option value="unset">未指定</option>
              <option value="top">top</option>
              <option value="center">center</option>
            </select>
          </label>
          <label className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-sm">
            <code className="text-xs">商品名の editor.multiline</code>
            <select
              className={selectClass}
              value={settings.multilineEditor}
              onChange={(e) => set('multilineEditor', e.target.value as Settings['multilineEditor'])}
            >
              <option value="off">なし(1 行)</option>
              <option value="commit">Enter で確定</option>
              <option value="newline">Enter で改行</option>
            </select>
          </label>
          <label className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-sm">
            <code className="text-xs">headerAlign</code>
            <select
              className={selectClass}
              value={settings.headerAlign}
              onChange={(e) => set('headerAlign', e.target.value as Settings['headerAlign'])}
            >
              <option value="follow">未指定(align)</option>
              <option value="left">left</option>
              <option value="center">center</option>
              <option value="right">right</option>
            </select>
          </label>
          <label className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-sm">
            <code className="text-xs">columnDragMotion</code>
            <select
              className={selectClass}
              value={settings.columnDragMotion}
              onChange={(e) => set('columnDragMotion', e.target.value as 'ghost' | 'live')}
            >
              <option value="ghost">ghost</option>
              <option value="live">live</option>
            </select>
          </label>
          <Toggle label="columnGroups(列のグループ)" checked={settings.columnGroups} onChange={(v) => set('columnGroups', v)} />
          <Toggle label="onCellClick ほか(ログ)" checked={settings.cellEventLog} onChange={(v) => set('cellEventLog', v)} />
          <Toggle label="cellNote(メモ)" checked={settings.cellNote} onChange={(v) => set('cellNote', v)} />
          <Toggle label="conditionalFormat(条件付き書式)" checked={settings.conditionalFormat} onChange={(v) => set('conditionalFormat', v)} />
          <Toggle label="labelRow" checked={settings.labelRow} onChange={(v) => set('labelRow', v)} />
          <label className={settings.labelRow ? '' : 'opacity-50'}>
            <Toggle label="labelRow.sticky" checked={settings.labelRowSticky} onChange={(v) => set('labelRowSticky', v)} />
          </label>
          <Toggle label="treeData(ツリーデータ)" checked={settings.treeData} onChange={(v) => set('treeData', v)} />
          <Toggle label="totalRow(合計行)" checked={settings.totalRow} onChange={(v) => set('totalRow', v)} />
          <Toggle label="pinnedTopRows / pinnedBottomRows(固定行)" checked={settings.pinnedRows} onChange={(v) => set('pinnedRows', v)} />
          <label className={`flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-sm ${settings.pinnedRows && settings.totalRow ? '' : 'opacity-50'}`}>
            <code className="text-xs">pinnedBottomRowsPlacement</code>
            <select
              className={selectClass}
              value={settings.pinnedBottomRowsPlacement}
              disabled={!settings.pinnedRows || !settings.totalRow}
              onChange={(e) => set('pinnedBottomRowsPlacement', e.target.value as Settings['pinnedBottomRowsPlacement'])}
            >
              <option value="aboveTotal">aboveTotal</option>
              <option value="belowTotal">belowTotal</option>
            </select>
          </label>
          <Toggle label="scrollHint" checked={settings.scrollHint} onChange={(v) => set('scrollHint', v)} />
          <label className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-sm">
            <code className="text-xs">scrollHint.minRows</code>
            <select
              className={selectClass}
              value={settings.scrollHintMinRows}
              onChange={(e) => set('scrollHintMinRows', Number(e.target.value))}
              disabled={!settings.scrollHint}
            >
              <option value={0}>0(常時)</option>
              <option value={1000}>1,000</option>
              <option value={10000}>10,000</option>
            </select>
          </label>
        </Group>

        <Group title="編集 / 検証">
          <Toggle label="readOnly" checked={settings.readOnly} onChange={(v) => set('readOnly', v)} />
          <Toggle label="dimReadOnlyCells" checked={settings.dimReadOnlyCells} onChange={(v) => set('dimReadOnlyCells', v)} />
          <Toggle label="showValidationMarks" checked={settings.showValidationMarks} onChange={(v) => set('showValidationMarks', v)} />
          <Toggle label="imeDirectInput" checked={settings.imeDirectInput} onChange={(v) => set('imeDirectInput', v)} />
          <Toggle
            label="search(状態・カテゴリを打って絞る選択に)"
            checked={settings.selectSearch}
            onChange={(v) => set('selectSearch', v)}
          />
          <Toggle
            label="trackChanges(変更の追跡)"
            checked={settings.trackChanges}
            onChange={(v) => set('trackChanges', v)}
          />
          <label className={settings.trackChanges ? '' : 'opacity-50'}>
            <Toggle
              label="trackChanges.rows(行の追加と削除も)"
              checked={settings.trackRowChanges}
              onChange={(v) => set('trackRowChanges', v)}
            />
          </label>
          <Toggle
            label="trackChanges.baseline(差分の表示。ON にした時点の行と比べる)"
            checked={settings.diffView}
            onChange={(v) => set('diffView', v)}
          />
          <label className={settings.diffView ? '' : 'opacity-50'}>
            <Toggle
              label="changedOnly(変更のある行だけ)"
              checked={settings.diffChangedOnly}
              onChange={(v) => set('diffChangedOnly', v)}
            />
          </label>
          <label className={settings.diffView ? '' : 'opacity-50'}>
            <Toggle
              label="showOriginal(前の値も並べる)"
              checked={settings.diffShowOriginal}
              onChange={(v) => set('diffShowOriginal', v)}
            />
          </label>
          <Toggle
            label="rangeDecorations(範囲の飾り・名札つきの枠)"
            checked={settings.rangeDecorations}
            onChange={(v) => set('rangeDecorations', v)}
          />
          <Toggle
            label="AI エージェントの道具(/ai。表の下に道具を呼ぶ操作盤)"
            checked={settings.agentTools}
            onChange={(v) => set('agentTools', v)}
          />
          <Toggle
            label="時刻・日時・カレンダー(登録日をカレンダーに、出荷時刻・確認日時の列を足す)"
            checked={settings.dateTimeEditors}
            onChange={(v) => set('dateTimeEditors', v)}
          />
          <Toggle
            label="multiple(タグの列 = 複数選択を足す)"
            checked={settings.multiSelect}
            onChange={(v) => set('multiSelect', v)}
          />
          <Toggle label="newRow(入力行)" checked={settings.newRow} onChange={(v) => set('newRow', v)} />
          <Toggle
            label="excelShortcuts(Excel のキー 7 つ)"
            checked={settings.excelShortcuts}
            onChange={(v) => set('excelShortcuts', v)}
          />
          <Toggle label="find(Ctrl+F)" checked={settings.find} onChange={(v) => set('find', v)} />
          <Toggle
            label="find.replace(検索と置換・Ctrl+H)"
            checked={settings.findReplace}
            onChange={(v) => set('findReplace', v)}
          />
          <Toggle
            label='copyFormat="rich"(書式つきのコピー)'
            checked={settings.richCopy}
            onChange={(v) => set('richCopy', v)}
          />
          <Toggle label="copyHeaders(列の名前の行もコピー)" checked={settings.copyHeaders} onChange={(v) => set('copyHeaders', v)} />
          <Toggle label="fillHandle(フィルハンドル)" checked={settings.fillHandle} onChange={(v) => set('fillHandle', v)} />
          <Toggle
            label="pasteFillsSelection(1 セルのコピーで範囲を埋める)"
            checked={settings.pasteFillsSelection}
            onChange={(v) => set('pasteFillsSelection', v)}
          />
          <Toggle
            label="strict(登録日の読めない日付に印)"
            checked={settings.strictEditors}
            onChange={(v) => set('strictEditors', v)}
          />
          <label className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-sm">
            <code className="text-xs">activeCellFollows</code>
            <select
              className={selectClass}
              value={settings.activeCellFollows}
              onChange={(e) => set('activeCellFollows', e.target.value as Settings['activeCellFollows'])}
            >
              <option value="position">position</option>
              <option value="row">row</option>
            </select>
          </label>
          <Toggle label="ライブの更新(1 秒ごとに数量を書き換え)" checked={settings.liveUpdates} onChange={(v) => set('liveUpdates', v)} />
          <p className="m-0 text-xs text-fd-muted-foreground">
            数量で並べ替えてセルを押し、ライブの更新を入れると、activeCellFollows の position(表示位置に残る)と row(押した行に付いていく)を比べられます。
          </p>
        </Group>

        <Group title="ダイアログ(popupContainer)">
          <Toggle label="ダイアログの中に置く" checked={settings.inDialog} onChange={(v) => set('inDialog', v)} />
          <label className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-sm">
            <code className="text-xs">popupContainer</code>
            <select
              className={selectClass}
              value={settings.popupContainer}
              onChange={(e) => set('popupContainer', e.target.value as 'auto' | 'body')}
            >
              <option value="auto">auto</option>
              <option value="body">body</option>
            </select>
          </label>
        </Group>

        <Group title="行選択(チェックボックス)">
          <Toggle label="enableRowSelection" checked={settings.enableRowSelection} onChange={(v) => set('enableRowSelection', v)} />
          <label className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-sm">
            <code className="text-xs">rowSelectionMode</code>
            <select
              className={selectClass}
              value={settings.rowSelectionMode}
              onChange={(e) => set('rowSelectionMode', e.target.value as RowSelectionMode)}
              disabled={!settings.enableRowSelection}
            >
              <option value="multiple">multiple</option>
              <option value="single">single</option>
            </select>
          </label>
          <label className={settings.enableRowSelection ? '' : 'opacity-50'}>
            <Toggle label="enableSelectAllRows" checked={settings.enableSelectAllRows} onChange={(v) => set('enableSelectAllRows', v)} />
          </label>
        </Group>

        <button
          type="button"
          className="rounded-md border px-3 py-1.5 text-sm hover:bg-fd-accent"
          onClick={() => setSettings(DEFAULTS)}
        >
          リセット
        </button>
      </aside>

      {/* グリッド + スニペット */}
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <PlaygroundGrid
          key={`${settings.rowCount}-${settings.labelRow}-${settings.autoHeight}`}
          settings={settings}
        />
        <div className="rounded-lg border border-fd-border">
          <div className="flex items-center justify-between border-b border-fd-border px-3 py-1.5">
            <span className="text-xs font-semibold text-fd-muted-foreground">
              この設定を再現するコード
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
              {copied ? '✓ コピーしました' : 'コピー'}
            </button>
          </div>
          <pre className="overflow-x-auto p-3 text-xs leading-relaxed">
            <code>{snippet}</code>
          </pre>
        </div>
      </div>
    </div>
  );
}