export type OrderStatus = 'pending' | 'paid' | 'shipped' | 'cancelled';

export type Order = {
  id: number;
  orderNo: string;
  customer: string;
  region: string;
  amount: number | null;
  orderedAt: string; // 'YYYY-MM-DD'
  status: OrderStatus;
  note: string;
};

const CUSTOMERS = [
  'Acme Corp',
  'Globex Inc.',
  'Initech',
  'Umbrella Ltd.',
  'Stark Industries',
  'Wayne Enterprises',
  'Müller GmbH',
  'Dupont SA',
  'Yamada Shoten (山田商店)',
  '株式会社 田中工業',
  'Sato & Co.',
  'Suzuki Trading',
  '高橋物産',
  'Blue Harbor Coffee',
  'Northwind Traders',
  'Contoso',
  'Fabrikam',
  'Tailspin Toys',
  'Wingtip Toys',
  'Olivia Chen',
  'Liam O’Brien',
  'Akiko Watanabe',
  '佐藤 花子',
  'Hiroshi Ito',
];

export const REGIONS = ['North America', 'Europe', 'Asia Pacific', 'Japan', 'Latin America'] as const;

const NOTES = [
  '',
  '',
  '',
  'Gift wrap',
  'Rush delivery',
  'Call before delivery',
  'Leave at reception',
  '納品書同封',
  'Partial shipment OK',
  'VIP customer',
];

// Deterministic PRNG so the server and the client get the same rows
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

const pad = (n: number) => String(n).padStart(2, '0');

export function generateOrders(count = 5000): Order[] {
  const rand = mulberry32(20261207);
  const statuses: OrderStatus[] = ['pending', 'paid', 'shipped', 'cancelled'];
  const out: Order[] = [];
  const start = Date.UTC(2025, 9, 1); // 2025-10-01
  const span = Date.UTC(2026, 11, 31) - start; // through 2026-12-31
  for (let i = 0; i < count; i++) {
    const t = new Date(start + Math.floor(rand() * span));
    const orderedAt = `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
    const r = rand();
    // amounts: mostly 20..3000, some big ones, a few blanks
    const amount = r < 0.02 ? null : r < 0.12 ? Math.round(5000 + rand() * 45000) : Math.round((20 + rand() * 2980) * 100) / 100;
    out.push({
      id: i + 1,
      orderNo: `SO-${String(10001 + i)}`,
      customer: CUSTOMERS[Math.floor(rand() * CUSTOMERS.length)]!,
      region: REGIONS[Math.floor(rand() * REGIONS.length)]!,
      amount,
      orderedAt,
      status: statuses[Math.floor(rand() * statuses.length)]!,
      note: NOTES[Math.floor(rand() * NOTES.length)]!,
    });
  }
  return out;
}
