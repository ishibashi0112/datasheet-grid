// 監査ハーネスの React 版(main.tsx)と Solid 版(solid/main.tsx)で共通の部分: 計測(エラー / リスナー / rAF)、データ、列、
//   SSRM のモック、シナリオの URL の読み取り。フレームワークの部品(custom エディタの中身)と、ライブラリから取る値
//   (numberFormatter)は呼ぶ側から渡す(Solid 版の dev サーバーは React 版の入口を解決しないため)。
//   型は React 版の入口から取る(import type はどちらの dev サーバーでも消える。ハーネスは型検査の対象外)。
import type {
  GridColumn,
  GridColumnGroup,
  ServerSideDataSource,
  ServerSideQuery,
  SpreadsheetGridHandle,
  SpreadsheetGridProps,
} from '@ishibashi0112/spreadsheet-grid';

// custom エディタ(列 custom)の ctx のうちハーネスが使うもの。
export type CustomEditorContext = {
  initialText: string;
  commit: (value: unknown, direction?: 'down') => unknown;
  cancel: () => void;
};
// 追加(1.4.1 / AP-11): custom エディタの onBlur の確定の仕方(window.__customEditorBlur。t-v141)。既定(未設定)は何もしない
//   (ハーネスのほかのテストと同じ = onBlur で確定しない作り)。'sync' はその場で、'timeout' は 50ms 後(サーバーの検査を待つ作り)
//   に ctx.commit(値) を呼び、結果を __events の 'custom-commit' に残す。
export function customEditorBlur(ctx: CustomEditorContext, value: string): void {
  const mode = (window as unknown as { __customEditorBlur?: 'sync' | 'timeout' }).__customEditorBlur;
  const commit = () => log('custom-commit', ctx.commit(value));
  if (mode === 'sync') {
    commit();
  } else if (mode === 'timeout') {
    setTimeout(commit, 50);
  }
}

export type HarnessDeps = {
  numberFormatter: () => unknown;
  // custom エディタの中身(Enter で ctx.commit(値, 'down')、Escape で ctx.cancel()。描いたら入力欄へフォーカス)。
  customEditor: (ctx: CustomEditorContext) => unknown;
};

// ---------- 計測: エラー / リスナー / rAF ----------
declare global {
  interface Window {
    __errors: string[];
    __events: Array<{ type: string; payload?: unknown; t: number }>;
    __listeners: Record<string, number>;
    __rafPending: number;
    __grid: SpreadsheetGridHandle<Row> | null;
    __grid2: SpreadsheetGridHandle<Row> | null;
    __rows: () => Row[];
    __setRows: (rows: Row[]) => void;
    __setProps: (patch: Partial<SpreadsheetGridProps<Row>> | ((p: Partial<SpreadsheetGridProps<Row>>) => Partial<SpreadsheetGridProps<Row>>)) => void;
    __getProps: () => Partial<SpreadsheetGridProps<Row>>;
    __setColumns: (cols: GridColumn<Row>[]) => void;
    __columns: () => GridColumn<Row>[];
    __mount: (on: boolean) => void;
    // 追加(1.0.2 / RV-D3): Next.js の画面遷移と同じく <Activity> で隠す / 見せる。
    __activity: (visible: boolean) => void;
    __ssrm: SsrmControl;
    __ready: boolean;
    __renderCount: number;
    __makeRows: (n: number, seed?: number) => Row[];
    // 追加(1.14.0): AI エージェントの道具の関数(React 版は /ai、Solid 版は Solid 版の /ai から。t-agent-tools)。
    __agent: { createGridAgentTools: unknown; registerGridAgentTools: unknown };
    __setRenderBars?: (on: boolean) => void;
    // 追加(G-1): true のあいだ onCellDoubleClick で params.preventDefault() を呼ぶ(編集開始を止める)。
    __preventDblclick?: boolean;
    // 追加(1.7.0 / 検索できる選択エディタ。?ss=1): スコアの列の loadOptions の擬似サーバー(t-select-search)。
    __selectSearch: SelectSearchControl;
  }
}
window.__errors = [];
window.__events = [];
window.__listeners = {};
window.__rafPending = 0;
window.__renderCount = 0;
export const log = (type: string, payload?: unknown) => {
  window.__events.push({ type, payload, t: performance.now() });
};
{
  const origError = console.error.bind(console);
  const origWarn = console.warn.bind(console);
  console.error = (...args: unknown[]) => {
    window.__errors.push('[error] ' + args.map((a) => (a instanceof Error ? a.stack ?? a.message : typeof a === 'string' ? a : safeJson(a))).join(' '));
    origError(...args);
  };
  console.warn = (...args: unknown[]) => {
    window.__errors.push('[warn] ' + args.map((a) => (typeof a === 'string' ? a : safeJson(a))).join(' '));
    origWarn(...args);
  };
  window.addEventListener('error', (e) => window.__errors.push('[window.error] ' + (e.error?.stack ?? e.message)));
  window.addEventListener('unhandledrejection', (e) => window.__errors.push('[unhandledrejection] ' + String((e.reason as Error)?.stack ?? e.reason)));
  // window / document のリスナー数をイベント種別ごとに追跡(dispose 漏れ検出用)。
  for (const target of [window, document] as const) {
    const add = target.addEventListener.bind(target);
    const remove = target.removeEventListener.bind(target);
    const name = target === window ? 'window' : 'document';
    (target as EventTarget).addEventListener = ((type: string, listener: EventListenerOrEventListenerObject, opts?: boolean | AddEventListenerOptions) => {
      const k = `${name}:${type}`;
      window.__listeners[k] = (window.__listeners[k] ?? 0) + 1;
      return add(type, listener, opts);
    }) as typeof target.addEventListener;
    (target as EventTarget).removeEventListener = ((type: string, listener: EventListenerOrEventListenerObject, opts?: boolean | EventListenerOptions) => {
      const k = `${name}:${type}`;
      window.__listeners[k] = (window.__listeners[k] ?? 0) - 1;
      return remove(type, listener, opts);
    }) as typeof target.removeEventListener;
  }
  const raf = window.requestAnimationFrame.bind(window);
  const caf = window.cancelAnimationFrame.bind(window);
  const live = new Set<number>();
  window.requestAnimationFrame = (cb) => {
    const id = raf((t) => {
      live.delete(id);
      window.__rafPending = live.size;
      cb(t);
    });
    live.add(id);
    window.__rafPending = live.size;
    return id;
  };
  window.cancelAnimationFrame = (id) => {
    live.delete(id);
    window.__rafPending = live.size;
    caf(id);
  };
}
function safeJson(v: unknown) {
  try {
    return JSON.stringify(v);
  } catch {
    return String(v);
  }
}

// ---------- データ ----------
export type Row = {
  id: number;
  name: string;
  qty: number | null;
  price: number;
  category: string;
  date: string;
  active: boolean;
  note: string;
  score: number | string | null;
  custom: string;
  status: string;
  secret: string;
  isLabel?: boolean;
  label?: string;
  // 追加(1.11.0 / エディタの種類。?ed=1 のときだけ入れる。t-editors)。
  start?: string | null;
  slot?: string | null;
  at?: string | null;
  at2?: string | null;
  tags?: string[];
  members?: string[];
  val?: unknown;
};
const CATS = ['A', 'B', 'C', 'D'];
const STATUSES = ['open', 'closed', 'pending'];
const LONG = '長いテキストの備考です。日本語の折り返しを確認します。ABCDEFG hijklmn 0123456789 ';
function mulberry32(a: number) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function makeRows(n: number, seed = 1): Row[] {
  const rnd = mulberry32(seed);
  const rows: Row[] = new Array(n);
  for (let i = 0; i < n; i += 1) {
    const d = new Date(2026, 0, 1 + ((i * 7) % 700));
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    rows[i] = {
      id: i + 1,
      name: `item-${String(i + 1).padStart(6, '0')}`,
      qty: i % 17 === 0 ? null : Math.floor(rnd() * 1000),
      price: Math.round(rnd() * 100000) / 100,
      category: CATS[i % CATS.length],
      date: i % 23 === 0 ? '' : iso,
      active: i % 3 === 0,
      note: i % 5 === 0 ? LONG.repeat(1 + (i % 4)) : `note ${i}`,
      score: i % 11 === 0 ? null : i % 13 === 0 ? 'n/a' : Math.floor(rnd() * 100),
      custom: `c${i}`,
      status: STATUSES[i % STATUSES.length],
      secret: `s${i}`,
    };
    if (params.get('ed') === '1') {
      Object.assign(rows[i], editorRowFields(i, iso));
    }
  }
  return rows;
}
window.__makeRows = makeRows;

export function baseColumns(deps: HarnessDeps): GridColumn<Row>[] {
  const columns: GridColumn<Row>[] = [
    { key: 'id', title: 'ID', width: 80, pinned: 'left', align: 'right', filterType: 'number' },
    {
      key: 'name',
      title: '名前',
      width: 160,
      editable: true,
      filterType: 'text',
      validate: ({ value }) => String(value ?? '').trim() !== '' || '名前は必須です',
    },
    {
      key: 'qty',
      title: '数量',
      width: 110,
      editable: true,
      align: 'right',
      editor: { type: 'number', min: 0, step: 1 },
      valueFormatter: deps.numberFormatter() as GridColumn<Row>['valueFormatter'],
      filterType: 'numberSet',
      validate: ({ value }) => value === null || (typeof value === 'number' && value >= 0) || '0 以上',
      validationMode: 'reject',
      aggFunc: 'sum',
    },
    { key: 'price', title: '単価', width: 120, editable: true, flex: 1, minWidth: 100, align: 'right', filterType: 'number', aggFunc: 'avg' },
    {
      key: 'category',
      title: 'カテゴリ',
      width: 110,
      editable: true,
      editor: { type: 'select', options: CATS.map((c) => ({ value: c, label: `カテゴリ ${c}` })) },
      filterType: 'set',
    },
    { key: 'date', title: '日付', width: 130, editable: true, editor: { type: 'date' }, filterType: 'dateSet' },
    { key: 'active', title: '有効', width: 70, editable: true, editor: { type: 'checkbox' }, align: 'center' },
    { key: 'note', title: '備考', width: 220, editable: true, filterType: 'textSet' },
    { key: 'score', title: 'スコア', width: 100, editable: true, filterType: 'auto', align: 'right' },
    {
      key: 'custom',
      title: 'カスタム',
      width: 120,
      editable: true,
      editor: {
        type: 'custom',
        render: (ctx) => deps.customEditor(ctx as CustomEditorContext) as never,
      },
    },
    {
      key: 'status',
      title: '状態',
      width: 110,
      pinned: 'right',
      editable: true,
      filterType: 'select',
      filterOptions: STATUSES.map((s) => ({ value: s, label: s })),
    },
    { key: 'secret', title: '非表示', width: 100, visible: false, editable: true },
  ];
  if (params.get('ed') === '1') {
    return withEditorColumns(columns);
  }
  return params.get('ss') === '1' ? withSelectSearchColumns(columns) : columns;
}

// ---------- エディタの種類(1.11.0。?ed=1。t-editors) ----------
//   - 日付の列をカレンダー(picker: 'calendar')に。
//   - 始業 start(time)/ 枠 slot(time の picker: 'list'、step 30)/ 予定 at(datetime の timeInput、defaultTime 09:00)/
//     記録 at2(datetime)/ タグ tags(multiple・検索なし 6 つ・clipboard: 'label')/ 担当 members(multiple・search 40 人)/
//     値 val(editorForRow: カテゴリ A = number、B = select、C = カレンダーの date、D = checkbox、それ以外 = text)。
//   - 数量・単価・有効・備考・スコア・カスタム・非表示の列は外す(幅 1700px で全部の列が見えるように)。
const pad2 = (value: number) => String(value).padStart(2, '0');
export const EDITOR_TAGS = [
  { value: 'ts', label: 'TypeScript' },
  { value: 'react', label: 'React' },
  { value: 'solid', label: 'Solid' },
  { value: 'go', label: 'Go' },
  { value: 'sql', label: 'SQL' },
  { value: 'design', label: 'デザイン' },
];
const FAMILIES = ['佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '山本', '中村'];
export const EDITOR_MEMBERS = Array.from({ length: 40 }, (_, i) => ({
  value: `m${i}`,
  label: `${FAMILIES[i % FAMILIES.length]} ${Math.floor(i / FAMILIES.length) + 1}`,
  description: `M-${String(i + 1).padStart(3, '0')}`,
}));
const MEMBER_ORDER = new Map(EDITOR_MEMBERS.map((member, index) => [member.value, index]));
function editorRowFields(i: number, iso: string): Partial<Row> {
  const category = CATS[i % CATS.length];
  const members = [...new Set([`m${i % 40}`, `m${(i * 7) % 40}`])].sort(
    (a, b) => (MEMBER_ORDER.get(a) ?? 0) - (MEMBER_ORDER.get(b) ?? 0),
  );
  return {
    start: i % 7 === 0 ? null : `${pad2(8 + (i % 10))}:${['00', '15', '30', '45'][i % 4]}`,
    slot: i % 5 === 0 ? null : `${pad2(9 + (i % 8))}:${i % 2 === 0 ? '00' : '30'}`,
    at: i % 6 === 0 ? null : `2026-12-${pad2(1 + (i % 28))}T${pad2(8 + (i % 9))}:${i % 2 === 0 ? '00' : '30'}`,
    at2: i % 4 === 0 ? null : `2026-11-${pad2(1 + (i % 28))}T12:00`,
    tags: i % 9 === 0 ? [] : EDITOR_TAGS.filter((_, k) => (((i * 37) >> k) & 1) === 1).map((tag) => tag.value),
    members: i % 3 === 0 ? [] : members,
    val: category === 'A' ? i * 10 : category === 'B' ? (i % 2 === 0 ? 'x' : 'y') : category === 'C' ? iso || null : Math.floor(i / 4) % 2 === 0,
  };
}
function withEditorColumns(columns: GridColumn<Row>[]): GridColumn<Row>[] {
  const byKey = new Map(columns.map((column) => [column.key, column]));
  const take = (key: string) => byKey.get(key) as GridColumn<Row>;
  return [
    take('id'),
    { ...take('name'), width: 140 },
    { ...take('category'), width: 100 },
    { ...take('date'), editor: { type: 'date', picker: 'calendar' } },
    { key: 'start', title: '始業', width: 90, editable: true, editor: { type: 'time' } },
    { key: 'slot', title: '枠', width: 90, editable: true, editor: { type: 'time', picker: 'list', step: 30 } },
    { key: 'at', title: '予定', width: 170, editable: true, editor: { type: 'datetime', timeInput: true, defaultTime: '09:00' }, filterType: 'auto' },
    { key: 'at2', title: '記録', width: 170, editable: true, editor: { type: 'datetime' } },
    { key: 'tags', title: 'タグ', width: 190, editable: true, editor: { type: 'select', multiple: true, options: EDITOR_TAGS, clipboard: 'label' }, filterType: 'auto' },
    { key: 'members', title: '担当', width: 190, editable: true, editor: { type: 'select', multiple: true, search: true, options: EDITOR_MEMBERS } },
    {
      key: 'val',
      title: '値',
      width: 130,
      editable: true,
      editorForRow: (row) =>
        row.category === 'A'
          ? { type: 'number', min: 0 }
          : row.category === 'B'
            ? { type: 'select', options: [{ value: 'x', label: 'エックス' }, { value: 'y', label: 'ワイ' }] }
            : row.category === 'C'
              ? { type: 'date', picker: 'calendar' }
              : row.category === 'D'
                ? { type: 'checkbox' }
                : undefined,
    },
    take('status'),
  ];
}

// ---------- 検索できる選択エディタ(1.7.0。?ss=1。t-select-search) ----------
//   - カスタムの列(値 c0〜c599)を 600 品目の検索の選択に: label「ボルト M6 ステンレス」・補足(description)「P-0001」・
//     読み(searchText)「ぼると すてんれす」。選ぶと fillRow で備考(読み取り専用にする)・非表示の列・数量を埋める
//     (チタンの品目は数量 -1 = 数量の列の reject の検査に通らないので書かない)。
//   - 状態の列を候補に無い文字も入れられる選択(allowFreeText)に。
//   - スコアの列は候補を擬似サーバーから取る(loadOptions。window.__selectSearch の latency / failNext / calls)。
export type SelectSearchControl = {
  latency: number;
  failNext: number;
  calls: Array<{ query: string; aborted: boolean; outcome: string }>;
};
window.__selectSearch = { latency: 150, failNext: 0, calls: [] };
const PART_NAMES: [string, string][] = [
  ['ボルト', 'ぼると'],
  ['ナット', 'なっと'],
  ['ワッシャー', 'わっしゃー'],
  ['ねじ', 'ねじ'],
  ['ピン', 'ぴん'],
  ['リベット', 'りべっと'],
];
const PART_SIZES = ['M3', 'M4', 'M5', 'M6', 'M8', 'M10', 'M12', 'M16', 'M20', 'M24'];
const PART_MATERIALS: [string, string][] = [
  ['鉄', 'てつ'],
  ['ステンレス', 'すてんれす'],
  ['真鍮', 'しんちゅう'],
  ['アルミ', 'あるみ'],
  ['樹脂', 'じゅし'],
  ['チタン', 'ちたん'],
  ['銅', 'どう'],
  ['亜鉛', 'あえん'],
  ['ナイロン', 'ないろん'],
  ['炭素鋼', 'たんそこう'],
];
export const SELECT_SEARCH_PARTS = PART_NAMES.flatMap(([name, nameKana], a) =>
  PART_SIZES.flatMap((size, b) =>
    PART_MATERIALS.map(([material, materialKana], c) => {
      const index = a * 100 + b * 10 + c;
      return {
        value: `c${index}`,
        label: `${name} ${size} ${material}`,
        description: `P-${String(index + 1).padStart(4, '0')}`,
        searchText: `${nameKana} ${materialKana}`,
        data: { price: 10 + index },
      };
    }),
  ),
);
const PART_LABEL = new Map(SELECT_SEARCH_PARTS.map((part) => [part.value, part.label]));
export const SELECT_SEARCH_RANKS = Array.from({ length: 40 }, (_, i) => ({ value: `r${i + 1}`, label: `ランク ${i + 1}` }));
const delay = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(new DOMException('aborted', 'AbortError'));
    });
  });
function withSelectSearchColumns(columns: GridColumn<Row>[]): GridColumn<Row>[] {
  return columns.map((column): GridColumn<Row> => {
    if (column.key === 'custom') {
      return {
        ...column,
        title: '品目',
        width: 200,
        editor: {
          type: 'select',
          options: SELECT_SEARCH_PARTS,
          search: true,
          fillRow: (option) => ({
            note: `${option.label} の備考`,
            secret: String((option.data as { price: number }).price),
            qty: option.label.includes('チタン') ? -1 : 7,
          }),
        },
        valueFormatter: ({ value }) => PART_LABEL.get(String(value ?? '')) ?? String(value ?? ''),
      };
    }
    if (column.key === 'note') {
      return { ...column, editable: false };
    }
    if (column.key === 'status') {
      return {
        ...column,
        editor: { type: 'select', options: STATUSES.map((value) => ({ value, label: value })), allowFreeText: true },
      };
    }
    if (column.key === 'score') {
      return {
        ...column,
        width: 130,
        editor: {
          type: 'select',
          options: [],
          loadOptions: async ({ query, signal }) => {
            const ctl = window.__selectSearch;
            const call = { query, aborted: false, outcome: 'pending' };
            ctl.calls.push(call);
            signal.addEventListener('abort', () => {
              call.aborted = true;
            });
            await delay(ctl.latency, signal);
            if (ctl.failNext > 0) {
              ctl.failNext -= 1;
              call.outcome = 'failed';
              throw new Error('擬似サーバーの失敗');
            }
            call.outcome = 'ok';
            return SELECT_SEARCH_RANKS.filter((rank) => rank.label.includes(query) || rank.value.includes(query));
          },
        },
      };
    }
    return column;
  });
}

// 追加(段 3-4 / S12-03): ?wide=<列の数> で数値の列を足す(列の多い表の速さの計測。perf-compare.mjs)。値は行の id から決め、
//   編集した値は行の `w<番号>` に入れる。
export function withWideColumns(columns: GridColumn<Row>[], count: number): GridColumn<Row>[] {
  if (count <= 0) {
    return columns;
  }
  const extra: GridColumn<Row>[] = Array.from({ length: count }, (_, index) => {
    const key = `w${index}`;
    return {
      key,
      title: `列 ${index + 1}`,
      width: 84,
      align: 'right',
      editable: true,
      editor: { type: 'number' },
      getValue: (row) => {
        const own = (row as Record<string, unknown>)[key];
        return own === undefined ? (row.id * (index + 7)) % 1000 : own;
      },
      setValue: (row, value) => ({ ...row, [key]: value }) as Row,
    };
  });
  const at = columns.findIndex((column) => column.pinned === 'right');
  return at < 0 ? [...columns, ...extra] : [...columns.slice(0, at), ...extra, ...columns.slice(at)];
}

// 追加(1.6.0 / 列見出しの多段化): ?s=groups の列のグループ(React 版と Solid 版で同じ定義)。固定の境目をまたぐグループ・入れ子・
//   開閉(keep あり / なし)・中央 / 右寄せ。
export const HARNESS_COLUMN_GROUPS: GridColumnGroup[] = [
  { key: 'item', title: '商品', children: ['id', 'name'] },
  {
    key: 'sales',
    title: '売上',
    collapsible: { keep: ['price'] },
    children: [{ key: 'amount', title: '金額', children: ['qty', 'price'] }, 'category'],
  },
  { key: 'info', title: '情報', collapsible: true, headerAlign: 'center', children: ['date', 'active', 'note'] },
  { key: 'st', title: '状態の列', headerAlign: 'right', children: ['status'] },
];

// 追加(1.9.0 / ツリーデータ): ?s=tree のツリーデータ(React 版と Solid 版で同じ定義。t-tree-data)。行の id から親を決める:
//   1000 行ごとの行(id 1・1001・2001…)を一番上、その間の 100 行ごとの行を 2 段目、10 行ごとの行を 3 段目、残りを 4 段目
//   (id 2〜10 の親は 1、12〜20 の親は 11、11 の親は 1、101 の親は 1)。木の列は名前、`&td=<数>` で defaultOpenDepth。
export const harnessTreeParent = (row: Row): number | null => {
  const offset = row.id - 1;
  if (offset % 1000 === 0) return null;
  if (offset % 100 === 0) return row.id - (offset % 1000);
  if (offset % 10 === 0) return row.id - (offset % 100);
  return row.id - (offset % 10);
};
// 期待する深さ(一番上 = 0。親をたどった数。t-tree-data が描いた行の aria-level と比べる)。
export const harnessTreeLevel = (id: number): number => {
  let depth = 0;
  let parent = harnessTreeParent({ id } as Row);
  while (parent !== null) {
    depth += 1;
    parent = harnessTreeParent({ id: parent } as Row);
  }
  return depth;
};
(window as unknown as { __treeLevel: (id: number) => number; __treeParent: (id: number) => number | null }).__treeLevel =
  harnessTreeLevel;
(window as unknown as { __treeParent: (id: number) => number | null }).__treeParent = (id) => harnessTreeParent({ id } as Row);

// ---------- SSRM モック ----------
export type SsrmControl = {
  latency: number;
  failNext: number; // 次の N リクエストを失敗させる
  failRanges: Array<[number, number]>;
  updateFail: boolean;
  updateLatency: number;
  calls: Array<{ startIndex: number; endIndex: number; query: ServerSideQuery; aborted: boolean; outcome: string }>;
  updates: unknown[];
  total: number;
  inflight: number;
  maxInflight: number;
  server: Row[];
};
window.__ssrm = {
  latency: 30,
  failNext: 0,
  failRanges: [],
  updateFail: false,
  updateLatency: 10,
  calls: [],
  updates: [],
  total: 10000,
  inflight: 0,
  maxInflight: 0,
  server: [],
};
function applyQuery(rows: Row[], query: ServerSideQuery): Row[] {
  let out = rows;
  const g = query.globalText?.trim().toLowerCase();
  if (g) out = out.filter((r) => Object.values(r).some((v) => String(v ?? '').toLowerCase().includes(g)));
  const cf = query.columnFilters ?? {};
  for (const [key, f] of Object.entries(cf)) {
    const fv = f as { kind: string; value?: unknown; values?: string[]; mode?: string };
    if (fv.kind === 'text') out = out.filter((r) => String((r as Record<string, unknown>)[key] ?? '').toLowerCase().includes(String(fv.value).toLowerCase()));
    else if (fv.kind === 'set' || fv.kind === 'select') {
      const vals = new Set(fv.kind === 'select' ? [String(fv.value)] : fv.values ?? []);
      out = out.filter((r) => {
        const has = vals.has(String((r as Record<string, unknown>)[key] ?? ''));
        return fv.mode === 'exclude' ? !has : has;
      });
    }
  }
  const sort = query.sort ?? [];
  if (sort.length > 0) {
    out = [...out].sort((a, b) => {
      for (const s of sort) {
        const av = (a as Record<string, unknown>)[s.columnKey];
        const bv = (b as Record<string, unknown>)[s.columnKey];
        const c = av === bv ? 0 : av == null ? 1 : bv == null ? -1 : av < bv ? -1 : 1;
        if (c !== 0) return s.direction === 'desc' ? -c : c;
      }
      return 0;
    });
  }
  return out;
}
export function makeDataSource(): ServerSideDataSource<Row> {
  const ctl = window.__ssrm;
  if (ctl.server.length === 0) ctl.server = makeRows(ctl.total, 7);
  return {
    initialRowCount: new URLSearchParams(location.search).get('noinit') === '1' ? undefined : ctl.total,
    blockSize: 100,
    getRows: ({ startIndex, endIndex, query, signal }) => {
      const call = { startIndex, endIndex, query, aborted: false, outcome: 'pending' };
      ctl.calls.push(call);
      ctl.inflight += 1;
      ctl.maxInflight = Math.max(ctl.maxInflight, ctl.inflight);
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          ctl.inflight -= 1;
          if (signal.aborted) {
            call.aborted = true;
            call.outcome = 'aborted';
            reject(new DOMException('aborted', 'AbortError'));
            return;
          }
          const shouldFail = ctl.failNext > 0 || ctl.failRanges.some(([s, e]) => startIndex < e && endIndex > s);
          if (shouldFail) {
            if (ctl.failNext > 0) ctl.failNext -= 1;
            call.outcome = 'failed';
            reject(new Error(`mock failure ${startIndex}-${endIndex}`));
            return;
          }
          const filtered = applyQuery(ctl.server, query);
          call.outcome = 'ok';
          resolve({ rows: filtered.slice(startIndex, endIndex), totalRowCount: filtered.length });
        }, ctl.latency);
        signal.addEventListener('abort', () => {
          clearTimeout(timer);
          if (call.outcome === 'pending') {
            ctl.inflight -= 1;
            call.aborted = true;
            call.outcome = 'aborted';
            reject(new DOMException('aborted', 'AbortError'));
          }
        });
      });
    },
    updateRows: ({ updates }) =>
      new Promise((resolve, reject) => {
        setTimeout(() => {
          ctl.updates.push(updates);
          if (ctl.updateFail) {
            reject(new Error('mock update failure'));
            return;
          }
          for (const u of updates) {
            const idx = ctl.server.findIndex((r) => r.id === (u.row as Row).id);
            if (idx >= 0) ctl.server[idx] = u.row as Row;
          }
          resolve(undefined);
        }, ctl.updateLatency);
      }),
  };
}

// ---------- シナリオ ----------
export const params = new URLSearchParams(location.search);
export const scenario = params.get('s') ?? 'basic';
export const n = Number(params.get('n') ?? (scenario === 'big' ? 1_000_000 : scenario === 'autoheight' ? 3000 : 500));
export const strict = params.get('strict') === '1';
// 追加(段 3-4): ?wide=<列の数>(withWideColumns)。
export const wide = Number(params.get('wide') ?? 0);
// 追加(英語対応): ?lang=en で英語の文言(localeTextEn)。
export const lang = params.get('lang');
// 追加(1.3.0 / Solid 版の品質の段 2 S11-01〜05): ?s=shadow はグリッドを open の Shadow root の中に描く(t-shadow.mjs)。
//   CSS は Shadow root の中の <style>(外の CSS は中に届かない)、グリッドは Shadow root の直下の要素(.shadow-app)で包む。
//   ページ全体の style.css(main.tsx の import)は Shadow root の中には効かない。
export function mountPoint(shadowCss: string): HTMLElement {
  const root = document.getElementById('root')!;
  if (scenario !== 'shadow') {
    return root;
  }
  const host = document.createElement('div');
  host.setAttribute('data-testid', 'shadow-host');
  root.appendChild(host);
  const shadow = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = shadowCss;
  const app = document.createElement('div');
  app.className = 'shadow-app';
  shadow.append(style, app);
  return app;
}