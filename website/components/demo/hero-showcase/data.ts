// トップページの表(hero-showcase)のデータ。どれも決まった種から作るので、サーバーで描いた表と
// ブラウザの表が同じになる(Math.random() や今日の日付で中身を変えない = ハイドレーションがずれる)。
// 変更(英語版): 言葉は日本語で書き、英語のページでは lib/demo-text の tr() で英語にする(数と並びは同じ)。
import type { Lang } from '@/lib/i18n';
import { tr } from '@/lib/demo-text';
export function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- 業務アプリ(在庫管理) ----
export type Item = {
  id: number;
  code: string;
  name: string;
  category: string;
  qty: number;
  price: number;
  delta: number;
  arrival: string;
  owner: string;
  status: string;
};

const PARTS: [string, string, string[]][] = [
  ['六角ボルト', '締結部品', ['M6×16', 'M8×20', 'M10×30', 'M12×40']],
  ['ナット', '締結部品', ['M6', 'M8', 'M10', 'M12']],
  ['平座金', '締結部品', ['6', '8', '10', '12']],
  ['ベアリング', '機械部品', ['6200ZZ', '6204ZZ', '6305', '608']],
  ['スプロケット', '機械部品', ['RS40-20T', 'RS40-24T', 'RS50-18T']],
  ['ローラー', '機械部品', ['φ50×300', 'φ60×400', 'φ76×500']],
  ['チェーン', '機械部品', ['RS40 96L', 'RS50 80L']],
  ['リレー', '電子部品', ['MY4N DC24V', 'MY2N AC100V', 'G2R-1']],
  ['端子台', '電子部品', ['TB-10', 'TB-20', 'TB-30']],
  ['電源ユニット', '電子部品', ['24V 5A', '24V 10A', '12V 8A']],
  ['近接センサー', '電子部品', ['M12 NPN', 'M18 PNP', 'M30 NPN']],
  ['ケーブル', '電材', ['VCT 2sq 10m', 'VCT 3.5sq 20m', 'KIV 1.25sq 100m']],
  ['結束バンド', '電材', ['100mm', '200mm', '300mm']],
  ['梱包箱', '梱包材', ['60 サイズ', '80 サイズ', '100 サイズ', '120 サイズ']],
  ['緩衝材', '梱包材', ['300mm×10m', '600mm×10m']],
];
export const ITEM_CATEGORIES = ['締結部品', '機械部品', '電子部品', '電材', '梱包材'];
export const OWNERS = ['佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '山本', '中村'];
export const ITEM_STATUSES = ['販売中', '在庫僅少', '入荷待ち', '販売終了'];

// 品目の表をその言語にしたもの(仕様の「60 サイズ」のような言葉も)。
const partsIn = (lang: Lang): [string, string, string[]][] =>
  PARTS.map(([name, category, specs]) => [tr(lang, name), tr(lang, category), specs.map((spec) => (/サイズ/.test(spec) ? tr(lang, spec) : spec))]);
const statusesIn = (lang: Lang) => {
  const [onSale, low, waiting, ended] = ITEM_STATUSES.map((status) => tr(lang, status));
  return { onSale: onSale!, low: low!, waiting: waiting!, ended: ended! };
};

export function buildItems(count: number, seed = 11, lang: Lang = 'ja'): Item[] {
  const rand = mulberry32(seed);
  const rows: Item[] = new Array(count);
  const parts = partsIn(lang);
  const owners = OWNERS.map((owner) => tr(lang, owner));
  const status = statusesIn(lang);
  for (let i = 0; i < count; i++) {
    const part = parts[Math.floor(rand() * parts.length)]!;
    const spec = part[2][Math.floor(rand() * part[2].length)]!;
    const r = rand();
    // 在庫は少ない方に寄せる(データバーの長さに差が出るように)。
    const qty = r < 0.06 ? 0 : Math.floor(Math.pow(rand(), 1.8) * 2400);
    const ended = rand() < 0.04;
    const month = 9 + Math.floor(rand() * 4);
    const day = 1 + Math.floor(rand() * 28);
    rows[i] = {
      id: i + 1,
      code: `P-${String(100001 + i)}`,
      name: `${part[0]} ${spec}`,
      category: part[1],
      qty,
      price: (1 + Math.floor(rand() * 240)) * 10,
      delta: Math.round((rand() * 2 - 1) * 30),
      arrival: `2026-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
      owner: owners[Math.floor(rand() * owners.length)]!,
      status: ended ? status.ended : qty === 0 ? status.waiting : qty < 120 ? status.low : status.onSale,
    };
  }
  return rows;
}

// 「業務アプリ」と「標準」は同じ 100,000 行から始める(作るのは言語ごとに 1 回だけ。行はどちらの表も書き換えず、
//   直したときは新しい配列になる)。
const items100k: Partial<Record<Lang, Item[]>> = {};
export function getItems100k(lang: Lang): Item[] {
  return (items100k[lang] ??= buildItems(100_000, 11, lang));
}

// ---- 100 万行 ----
// 100 万行は項目を減らした軽い行にする(buildItems の形だと 1 行に文字列が 3 つ増え、メモリが約 3 倍 = 220MB ほど)。
//   品名とカテゴリは同じ文字列を使い回し、品番は列の getValue で行の ID から作る。
export type LightItem = { id: number; name: string; category: string; qty: number; price: number; status: string };
export function buildLightItems(count: number, seed = 7, lang: Lang = 'ja'): LightItem[] {
  const rand = mulberry32(seed);
  const rows: LightItem[] = new Array(count);
  const partNames = partsIn(lang).flatMap(([name, category, specs]) => specs.map((spec): [string, string] => [`${name} ${spec}`, category]));
  const status = statusesIn(lang);
  for (let i = 0; i < count; i++) {
    const [name, category] = partNames[Math.floor(rand() * partNames.length)]!;
    const r = rand();
    const qty = r < 0.06 ? 0 : Math.floor(Math.pow(rand(), 1.8) * 2400);
    const ended = rand() < 0.04;
    rows[i] = {
      id: i + 1,
      name,
      category,
      qty,
      price: (1 + Math.floor(rand() * 240)) * 10,
      status: ended ? status.ended : qty === 0 ? status.waiting : qty < 120 ? status.low : status.onSale,
    };
  }
  return rows;
}

// ---- グループ集計(売上) ----
export type Sale = { id: number; region: string; rep: string; product: string; month: string; qty: number; amount: number };
const REGIONS: [string, string[]][] = [
  ['東京', ['佐藤', '鈴木', '高橋']],
  ['大阪', ['田中', '伊藤']],
  ['名古屋', ['渡辺', '山本']],
  ['福岡', ['中村']],
];
const PRODUCTS: [string, number][] = [
  ['ノート PC', 130_000],
  ['モニター', 32_000],
  ['キーボード', 8_000],
  ['マウス', 4_000],
  ['ドッキングステーション', 30_000],
  ['Web カメラ', 9_800],
];
export function buildSales(lang: Lang): Sale[] {
  const rand = mulberry32(5);
  const rows: Sale[] = [];
  let id = 1;
  for (const [region, reps] of REGIONS) {
    for (const rep of reps) {
      const n = 5 + Math.floor(rand() * 5);
      for (let i = 0; i < n; i++) {
        const [product, unit] = PRODUCTS[Math.floor(rand() * PRODUCTS.length)]!;
        const qty = 2 + Math.floor(rand() * 40);
        rows.push({ id: id++, region: tr(lang, region), rep: tr(lang, rep), product: tr(lang, product), month: `2026-${String(7 + Math.floor(rand() * 6)).padStart(2, '0')}`, qty, amount: qty * unit });
      }
    }
  }
  return rows;
}

// ---- ツリー(プロジェクトの作業) ----
export type Task = { id: string; parentId: string | null; name: string; owner: string; status: string; progress: number | null; hours: number | null; due: string };
export const TASK_STATUSES = ['完了', '進行中', '未着手', '遅れ'];
const t = (id: string, parentId: string | null, name: string, owner = '', status = '', progress: number | null = null, hours: number | null = null, due = ''): Task => ({
  id,
  parentId,
  name,
  owner,
  status,
  progress,
  hours,
  due,
});
const TASKS_JA: Task[] = [
  t('p', null, '受発注システムの刷新', '山本'),
  t('p1', 'p', '要件定義', '佐藤'),
  t('p1-1', 'p1', '現行業務のヒアリング', '佐藤', '完了', 100, 40, '2026-09-12'),
  t('p1-2', 'p1', '画面一覧の作成', '鈴木', '完了', 100, 24, '2026-09-26'),
  t('p1-3', 'p1', '帳票の洗い出し', '鈴木', '完了', 100, 16, '2026-10-03'),
  t('p2', 'p', '設計', '高橋'),
  t('p2-1', 'p2', 'データベース設計', '高橋', '完了', 100, 56, '2026-10-24'),
  t('p2-2', 'p2', '画面設計', '田中', '進行中', 80, 72, '2026-11-14'),
  t('p2-3', 'p2', '外部連携の設計', '伊藤', '遅れ', 45, 48, '2026-11-07'),
  t('p3', 'p', '開発', '渡辺'),
  t('p3-1', 'p3', '受注入力', '渡辺', '進行中', 60, 120, '2026-12-19'),
  t('p3-2', 'p3', '在庫引当', '中村', '進行中', 35, 96, '2026-12-26'),
  t('p3-3', 'p3', '請求書の出力', '田中', '未着手', 0, 64, '2027-01-16'),
  t('p3-4', 'p3', 'マスタ管理', '伊藤', '未着手', 0, 80, '2027-01-23'),
  t('p4', 'p', 'テスト', '山本'),
  t('p4-1', 'p4', '結合テスト', '佐藤', '未着手', 0, 88, '2027-02-13'),
  t('p4-2', 'p4', '受け入れテスト', '山本', '未着手', 0, 56, '2027-02-27'),
  t('m', null, '保守(現行システム)', '中村'),
  t('m-1', 'm', '月次の締め処理の見直し', '中村', '進行中', 50, 20, '2026-12-12'),
  t('m-2', 'm', '帳票の軽微な修正', '鈴木', '完了', 100, 8, '2026-11-28'),
];
export function buildTasks(lang: Lang): Task[] {
  if (lang === 'ja') return TASKS_JA;
  return TASKS_JA.map((task) => ({
    ...task,
    name: tr(lang, task.name),
    owner: task.owner ? tr(lang, task.owner) : '',
    status: task.status ? tr(lang, task.status) : '',
  }));
}

// ---- 差分(11 月と 12 月の在庫) ----
export type Stock = { code: string; name: string; warehouse: string; qty: number; price: number };
export const WAREHOUSES = [
  { value: 'osaka', label: '大阪' },
  { value: 'kobe', label: '神戸' },
  { value: 'kyoto', label: '京都' },
];
export const warehousesIn = (lang: Lang) => WAREHOUSES.map((option) => ({ ...option, label: tr(lang, option.label) }));
const STOCK_NAMES = ['六角ボルト M8', 'ナット M8', '平座金 8', 'ばね座金 8', '蝶ボルト M6', '寸切りボルト', 'アンカー', '丸ピン', 'リベット', '止め輪'];
const novembers: Partial<Record<Lang, Stock[]>> = {};
// 比べる元(11 月)の表。差分の表示は baseline の行を同じものとして持ち続けるので、言語ごとに 1 つだけ作る。
export function november(lang: Lang): Stock[] {
  return (novembers[lang] ??= Array.from({ length: 30 }, (_, i) => ({
    code: `P-${String(i + 1).padStart(3, '0')}`,
    name: `${tr(lang, STOCK_NAMES[i % STOCK_NAMES.length]!)}${i >= STOCK_NAMES.length ? ` ${Math.floor(i / STOCK_NAMES.length) + 1}` : ''}`,
    warehouse: WAREHOUSES[i % WAREHOUSES.length]!.value,
    qty: 40 + ((i * 53) % 400),
    price: 30 + ((i * 17) % 180),
  })));
}
export const december = (lang: Lang): Stock[] => {
  const rows = november(lang).filter((row) => !['P-004', 'P-013', 'P-022'].includes(row.code)).map((row, i) =>
    i % 5 === 1 ? { ...row, qty: row.qty - 25 } : i % 7 === 3 ? { ...row, price: row.price + 10 } : row,
  );
  rows.splice(8, 0, { code: 'P-031', name: tr(lang, 'ステンレスボルト M8'), warehouse: 'kobe', qty: 120, price: 95 });
  rows.push({ code: 'P-032', name: tr(lang, '袋ナット M6'), warehouse: 'osaka', qty: 300, price: 22 });
  return rows;
};

// ---- 帳票(ラベル行つきの見積) ----
export type Line = { id: string; kind?: 'label'; code: string; name: string; spec: string; qty: number; unitPrice: number; status: string };
const label = (id: string, name: string): Line => ({ id, kind: 'label', code: '', name, spec: '', qty: 0, unitPrice: 0, status: '' });
const LINES_JA: Line[] = [
  label('s1', 'ベルトコンベヤー(TAC23A0042)'),
  { id: 'a1', code: '3B0620AEZ6', name: 'ベアリング', spec: '6204ZZ', qty: 3, unitPrice: 570, status: '手配済' },
  { id: 'a2', code: '6FA000B357', name: 'ステッピングモータ', spec: 'B-20 A70UPRJ00', qty: 1, unitPrice: 1_710, status: '手配済' },
  { id: 'a3', code: '7641205200', name: 'スペーサー', spec: 'STKM-13C', qty: 2, unitPrice: 50, status: '確認中' },
  { id: 'a4', code: '7641205401', name: 'スペーサー', spec: 'STKM-13A', qty: 1, unitPrice: 7_200, status: '手配済' },
  label('s2', 'パターンフィーダー(MDST)'),
  { id: 'b1', code: 'GA23930PB1', name: 'スプロケット', spec: 'RS40-20T', qty: 1, unitPrice: 8_400, status: '手配済' },
  { id: 'b2', code: 'GA23938PS1', name: 'ローラー', spec: 'φ50 × 300', qty: 2, unitPrice: 1_500, status: '手配済' },
  { id: 'b3', code: '6DA000B450', name: 'スペーサー', spec: 'STKM13C φ26 × φ25 × 37.4', qty: 1, unitPrice: 162_000, status: '確認中' },
  { id: 'b4', code: 'GA23941PB2', name: 'チェーン', spec: 'RS40-1 96L', qty: 1, unitPrice: 4_200, status: '未手配' },
  label('s3', '搬送ローラー モジュール台'),
  { id: 'c1', code: '6DA006B450', name: 'ナット', spec: 'KX45', qty: 1, unitPrice: 11_800, status: '手配済' },
  { id: 'c2', code: '6A00380198', name: 'キャップボルト', spec: 'M6×16', qty: 2, unitPrice: 200, status: '手配済' },
  { id: 'c3', code: '6FFA000B60', name: 'ナット', spec: 'K-115-1 M8', qty: 1, unitPrice: 400, status: '未手配' },
  { id: 'c4', code: '6A00380221', name: 'キャップボルト', spec: 'M8×20', qty: 4, unitPrice: 240, status: '確認中' },
  label('s4', '制御盤(CB-2)'),
  { id: 'd1', code: '9C0011A001', name: 'PLC', spec: 'FX5U-32MR', qty: 1, unitPrice: 68_000, status: '手配済' },
  { id: 'd2', code: '9C0011A014', name: '端子台', spec: 'TB-10', qty: 6, unitPrice: 320, status: '手配済' },
  { id: 'd3', code: '9C0011A027', name: 'リレー', spec: 'MY4N DC24V', qty: 4, unitPrice: 1_100, status: '未手配' },
  { id: 'd4', code: '9C0011A033', name: '電源ユニット', spec: 'S8VK-G12024', qty: 1, unitPrice: 9_800, status: '手配済' },
];
export function buildLines(lang: Lang): Line[] {
  if (lang === 'ja') return LINES_JA;
  return LINES_JA.map((line) => ({ ...line, name: tr(lang, line.name), status: line.status ? tr(lang, line.status) : '' }));
}