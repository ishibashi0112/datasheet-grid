// 擬似データ(シード付きで毎回同じ)

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = <T,>(r: () => number, xs: readonly T[]): T => xs[Math.floor(r() * xs.length)]!;

export const REPS = ['佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺'] as const;
export const STATUSES = ['受付', '出荷準備', '出荷済', 'キャンセル'] as const;
const CUSTOMERS = [
  '株式会社山田商事', '有限会社みどり園', '東和精機株式会社', '北斗物産', 'さくら食品株式会社',
  '丸井工業', '株式会社青葉システム', '中央電材', 'ひかり薬局', '大和運輸株式会社',
];

export type Order = {
  id: string;
  orderNo: string;
  customer: string;
  rep: string;
  orderDate: string;
  status: string;
  qty: number | null;
  price: number | null;
  memo: string;
};

export function makeOrders(n: number, seed = 1): Order[] {
  const r = mulberry32(seed);
  const out: Order[] = [];
  for (let i = 0; i < n; i++) {
    const d = new Date(Date.UTC(2026, 0, 1) + Math.floor(r() * 330) * 86400000);
    out.push({
      id: `o${i + 1}`,
      orderNo: `J-${String(i + 1).padStart(5, '0')}`,
      customer: pick(r, CUSTOMERS),
      rep: pick(r, REPS),
      orderDate: d.toISOString().slice(0, 10),
      status: pick(r, STATUSES),
      qty: 1 + Math.floor(r() * 50),
      price: (1 + Math.floor(r() * 40)) * 100,
      memo: r() < 0.15 ? '至急' : '',
    });
  }
  return out;
}

// ツリー: 部署 > 課 > 係
export type Dept = { id: string; parentId: string | null; name: string; head: string; budget: number | null; members: number | null };

export function makeDepts(): Dept[] {
  const r = mulberry32(7);
  const rows: Dept[] = [];
  const tops = ['営業本部', '製造本部', '管理本部', '開発本部'];
  let seq = 0;
  for (const t of tops) {
    const tid = `d${++seq}`;
    rows.push({ id: tid, parentId: null, name: t, head: pick(r, REPS), budget: null, members: null });
    for (let j = 0; j < 6; j++) {
      const sid = `d${++seq}`;
      rows.push({ id: sid, parentId: tid, name: `${t.slice(0, 2)}第${j + 1}部`, head: pick(r, REPS), budget: null, members: null });
      for (let k = 0; k < 5; k++) {
        rows.push({
          id: `d${++seq}`,
          parentId: sid,
          name: `${t.slice(0, 2)}${j + 1}-${k + 1}課`,
          head: pick(r, REPS),
          budget: (10 + Math.floor(r() * 90)) * 10000,
          members: 3 + Math.floor(r() * 12),
        });
      }
    }
  }
  return rows;
}

// 行グループ: 地域 > 担当
export type Sale = { id: string; region: string; rep: string; product: string; qty: number; amount: number };
export function makeSales(n: number): Sale[] {
  const r = mulberry32(11);
  const regions = ['北海道', '東北', '関東', '中部', '近畿', '九州'];
  const products = ['ボールペン', 'ノート', '付箋', 'クリップ', 'ファイル'];
  return Array.from({ length: n }, (_, i) => {
    const qty = 1 + Math.floor(r() * 30);
    return { id: `s${i + 1}`, region: pick(r, regions), rep: pick(r, REPS), product: pick(r, products), qty, amount: qty * (100 + Math.floor(r() * 9) * 50) };
  });
}

// ラベル行: 見積の明細(区分ごとに見出し)
export type QuoteLine = { id: string; kind?: 'label'; code: string; name: string; qty: number | null; unitPrice: number | null };
export function makeQuote(): QuoteLine[] {
  const r = mulberry32(21);
  const sections = ['工事費', '材料費', '運搬費', '諸経費', '設計費', '試験費'];
  const out: QuoteLine[] = [];
  let n = 0;
  for (const s of sections) {
    out.push({ id: `L-${s}`, kind: 'label', code: '', name: s, qty: null, unitPrice: null });
    const m = 8 + Math.floor(r() * 18);
    for (let i = 0; i < m; i++) {
      n++;
      out.push({ id: `q${n}`, code: `Q${String(n).padStart(3, '0')}`, name: `${s}明細${i + 1}`, qty: 1 + Math.floor(r() * 9), unitPrice: (1 + Math.floor(r() * 50)) * 1000 });
    }
  }
  return out;
}

// SSRM: 商品 20,000 件
export type Product = { id: string; code: string; name: string; category: string; stock: number; price: number };
export function makeProducts(n: number): Product[] {
  const r = mulberry32(31);
  const cats = ['文具', '家具', '食品', '家電', '衣料'];
  return Array.from({ length: n }, (_, i) => ({
    id: `p${i + 1}`,
    code: `P-${String(i + 1).padStart(6, '0')}`,
    name: `${pick(r, ['特選', '標準', '業務用', '徳用'])}${pick(r, ['ボールペン', '椅子', '緑茶', '電球', 'シャツ', '机'])}`,
    category: pick(r, cats),
    stock: Math.floor(r() * 500),
    price: (1 + Math.floor(r() * 100)) * 100,
  }));
}
