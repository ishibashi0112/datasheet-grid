// 受注管理アプリのデータ(毎回同じになるよう種つきの乱数で作る)

export function createRandom(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const CUSTOMERS = [
  '株式会社山田商事',
  '佐藤工業株式会社',
  '鈴木物産',
  '高橋電機株式会社',
  '田中フーズ',
  '伊藤建設',
  '渡辺精工',
  '中村ファーマ',
];

export const PRODUCTS = [
  'ボールペン(黒)',
  'ボールペン(赤)',
  'A4 コピー用紙',
  'クリアファイル',
  'ホッチキス',
  '付箋 75mm',
  'ノート B5',
  '油性マーカー',
  '電卓',
  'ファイルボックス',
];

export const STATUSES = ['受付', '出荷準備', '出荷済', 'キャンセル'] as const;
export type OrderStatus = (typeof STATUSES)[number];

export type Order = {
  id: string; // 受注番号
  date: string; // YYYY-MM-DD
  customer: string;
  product: string;
  qty: number | null;
  price: number | null;
  status: OrderStatus;
  note: string;
};

export function createOrders(count: number): Order[] {
  const rand = createRandom(42);
  const rows: Order[] = [];
  for (let i = 0; i < count; i += 1) {
    const day = 1 + Math.floor(rand() * 28);
    rows.push({
      id: `J-${String(i + 1).padStart(5, '0')}`,
      date: `2026-11-${String(day).padStart(2, '0')}`,
      customer: CUSTOMERS[Math.floor(rand() * CUSTOMERS.length)]!,
      product: PRODUCTS[Math.floor(rand() * PRODUCTS.length)]!,
      qty: 1 + Math.floor(rand() * 50),
      price: (1 + Math.floor(rand() * 40)) * 50,
      status: STATUSES[Math.floor(rand() * 3)]!,
      note: i % 7 === 0 ? '至急' : '',
    });
  }
  return rows;
}

export type Price = { code: string; name: string; maker: string; price: number; stock: number };

export function createPrices(count: number): Price[] {
  const rand = createRandom(7);
  const makers = ['コクヨ', 'プラス', 'パイロット', 'ゼブラ', '三菱鉛筆'];
  return Array.from({ length: count }, (_, i) => ({
    code: `P-${String(i + 1).padStart(4, '0')}`,
    name: PRODUCTS[i % PRODUCTS.length]! + (i >= PRODUCTS.length ? ` ${Math.floor(i / PRODUCTS.length) + 1}` : ''),
    maker: makers[Math.floor(rand() * makers.length)]!,
    price: (1 + Math.floor(rand() * 60)) * 20,
    stock: Math.floor(rand() * 500),
  }));
}

export type Dept = { id: string; parentId: string | null; name: string; headcount: number | null; budget: number | null };

export function createDepts(): Dept[] {
  const rows: Dept[] = [
    { id: 'hq', parentId: null, name: '本社', headcount: null, budget: null },
    { id: 'sales', parentId: 'hq', name: '営業本部', headcount: null, budget: null },
    { id: 'sales-1', parentId: 'sales', name: '東京営業部', headcount: null, budget: null },
    { id: 'sales-1-1', parentId: 'sales-1', name: '第一課', headcount: 12, budget: 3600 },
    { id: 'sales-1-2', parentId: 'sales-1', name: '第二課', headcount: 9, budget: 2700 },
    { id: 'sales-2', parentId: 'sales', name: '大阪営業部', headcount: null, budget: null },
    { id: 'sales-2-1', parentId: 'sales-2', name: '第一課', headcount: 8, budget: 2400 },
    { id: 'sales-2-2', parentId: 'sales-2', name: '第二課', headcount: 7, budget: 2100 },
    { id: 'admin', parentId: 'hq', name: '管理本部', headcount: null, budget: null },
    { id: 'admin-1', parentId: 'admin', name: '経理部', headcount: 6, budget: 1500 },
    { id: 'admin-2', parentId: 'admin', name: '人事部', headcount: 5, budget: 1300 },
    { id: 'dev', parentId: 'hq', name: '開発本部', headcount: null, budget: null },
    { id: 'dev-1', parentId: 'dev', name: '設計部', headcount: 15, budget: 5200 },
    { id: 'dev-2', parentId: 'dev', name: '品質保証部', headcount: 7, budget: 2200 },
  ];
  return rows;
}

export type Sale = { id: number; region: string; branch: string; month: string; amount: number; count: number };

export function createSales(): Sale[] {
  const rand = createRandom(99);
  const regions: Record<string, string[]> = {
    関東: ['東京', '横浜', 'さいたま'],
    関西: ['大阪', '京都', '神戸'],
    九州: ['福岡', '熊本'],
  };
  const rows: Sale[] = [];
  let id = 1;
  for (const [region, branches] of Object.entries(regions)) {
    for (const branch of branches) {
      for (const month of ['2026-09', '2026-10', '2026-11']) {
        rows.push({ id: id++, region, branch, month, amount: 100 + Math.floor(rand() * 900), count: 1 + Math.floor(rand() * 30) });
      }
    }
  }
  return rows;
}

export type QuoteLine = { id: string; kind?: 'label'; name: string; qty: number | null; unit: string; price: number | null };

export function createQuote(): QuoteLine[] {
  return [
    { id: 'L1', kind: 'label', name: '1. 設計', qty: null, unit: '', price: null },
    { id: 'q1', name: '基本設計', qty: 5, unit: '人日', price: 80000 },
    { id: 'q2', name: '詳細設計', qty: 8, unit: '人日', price: 75000 },
    { id: 'L2', kind: 'label', name: '2. 製造', qty: null, unit: '', price: null },
    { id: 'q3', name: '画面の実装', qty: 12, unit: '人日', price: 70000 },
    { id: 'q4', name: 'API の実装', qty: 10, unit: '人日', price: 70000 },
    { id: 'q5', name: 'データ移行', qty: 4, unit: '人日', price: 70000 },
    { id: 'L3', kind: 'label', name: '3. 試験', qty: null, unit: '', price: null },
    { id: 'q6', name: '結合試験', qty: 6, unit: '人日', price: 65000 },
    { id: 'q7', name: '受入支援', qty: 3, unit: '人日', price: 65000 },
  ];
}

export type Customer = { id: number; name: string; prefecture: string; rank: string; sales: number };

export function createCustomers(count: number): Customer[] {
  const rand = createRandom(5);
  const prefs = ['東京都', '大阪府', '愛知県', '福岡県', '北海道', '宮城県'];
  const ranks = ['A', 'B', 'C'];
  const family = ['山田', '佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '中村', '小林', '加藤'];
  return Array.from({ length: count }, (_, i) => ({
    id: i + 1,
    name: `${family[i % family.length]}商店 ${i + 1}`,
    prefecture: prefs[Math.floor(rand() * prefs.length)]!,
    rank: ranks[Math.floor(rand() * ranks.length)]!,
    sales: Math.floor(rand() * 100000),
  }));
}