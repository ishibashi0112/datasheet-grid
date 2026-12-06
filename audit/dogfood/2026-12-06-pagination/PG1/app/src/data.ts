// 受注データ(生成)。乱数は種つきで、毎回同じデータになる。
export type OrderStatus = 'received' | 'arranging' | 'shipped' | 'canceled';

export type Order = {
  id: string; // 受注番号 JO-00001
  customer: string;
  staff: string;
  orderDate: string; // YYYY-MM-DD
  status: OrderStatus;
  qty: number | null;
  unitPrice: number | null;
  memo: string;
};

export const STATUS_OPTIONS: { value: OrderStatus; label: string }[] = [
  { value: 'received', label: '受付' },
  { value: 'arranging', label: '手配中' },
  { value: 'shipped', label: '出荷済み' },
  { value: 'canceled', label: 'キャンセル' },
];

const CUSTOMERS = [
  '株式会社山田商事', '有限会社佐藤工業', '鈴木電機株式会社', '高橋建設', '田中物産株式会社',
  '伊藤食品', '渡辺製作所', '中村システムズ', '小林運輸', '加藤ファーム', '吉田ホールディングス', '山口印刷',
  '松本化学', '井上精機', '木村テキスタイル', '林商店', '清水フーズ', '森本鋼材', '池田薬品', '橋本インテリア',
];
const STAFF = ['青木', '石川', '上田', '大野', '岡田', '川口', '北村', '近藤', '斎藤', '坂本'];
const MEMOS = ['', '', '', '至急', '分納可', '午前着希望', '請求書別送', '要確認', '代引き', ''];

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createOrders(count: number, seed = 42): Order[] {
  const rand = mulberry32(seed);
  const pick = <T,>(list: readonly T[]) => list[Math.floor(rand() * list.length)] as T;
  const start = new Date(2026, 0, 5).getTime();
  const orders: Order[] = [];
  for (let i = 0; i < count; i++) {
    const d = new Date(start + Math.floor(rand() * 330) * 86400000);
    const orderDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    orders.push({
      id: `JO-${String(i + 1).padStart(5, '0')}`,
      customer: pick(CUSTOMERS),
      staff: pick(STAFF),
      orderDate,
      status: pick(STATUS_OPTIONS).value,
      qty: 1 + Math.floor(rand() * 200),
      unitPrice: (1 + Math.floor(rand() * 500)) * 10,
      memo: pick(MEMOS),
    });
  }
  return orders;
}
