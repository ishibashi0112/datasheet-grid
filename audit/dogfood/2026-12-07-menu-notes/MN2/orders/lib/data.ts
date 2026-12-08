// Server-safe data generation (no functions, deterministic so prerendering works).
import type { GridCellNote } from '@ishibashi0112/spreadsheet-grid/lite';

export type Region = 'na' | 'emea' | 'apac' | 'jp' | 'latam';
export type OrderStatus = 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';

export type Order = {
  id: string;
  orderNo: string;
  customer: string;
  region: Region | null;
  amount: number | null;
  orderedAt: string | null; // 'YYYY-MM-DD'
  status: OrderStatus | null;
  note: string;
};

const CUSTOMERS = [
  'Acme Corp.',
  'Globex Ltd.',
  'Initech',
  'Umbrella Trading',
  'Stark Industries',
  '株式会社山田商事 (Yamada Shoji)',
  '佐藤工業 (Sato Kogyo)',
  'Hooli',
  'Vandelay Imports',
  '鈴木フーズ (Suzuki Foods)',
  'Wayne Enterprises',
  'Soylent Co.',
  '田中精機 (Tanaka Seiki)',
  'Cyberdyne Systems',
  'Pied Piper',
  '高橋物産 (Takahashi Bussan)',
];
const REGIONS: Region[] = ['na', 'emea', 'apac', 'jp', 'latam'];
const STATUSES: OrderStatus[] = ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'];
const NOTES = ['', '', '', 'Rush delivery', 'Gift wrap', 'Call before shipping', '請求書を同封 (enclose invoice)', 'Partial shipment OK', ''];

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateOrders(count = 5000): Order[] {
  const rand = mulberry32(20261207);
  const base = Date.UTC(2026, 0, 1);
  const rows: Order[] = [];
  for (let i = 0; i < count; i++) {
    const d = new Date(base + Math.floor(rand() * 340) * 86400000);
    rows.push({
      id: `o-${i + 1}`,
      orderNo: `SO-2026-${String(i + 1).padStart(5, '0')}`,
      customer: CUSTOMERS[Math.floor(rand() * CUSTOMERS.length)]!,
      region: REGIONS[Math.floor(rand() * REGIONS.length)]!,
      amount: Math.round(rand() * 80000 * 100) / 100,
      orderedAt: d.toISOString().slice(0, 10),
      status: STATUSES[Math.floor(rand() * STATUSES.length)]!,
      note: NOTES[Math.floor(rand() * NOTES.length)]!,
    });
  }
  return rows;
}

/** Notes added by the back office (read-only on screen). */
export function systemNotes(): GridCellNote[] {
  return [
    { rowKey: 'o-2', columnKey: 'customer', text: 'Credit hold until 2026-12-15.\nContact: finance@globex.example', readOnly: true },
    { rowKey: 'o-5', columnKey: 'status', text: 'Carrier delay reported by the warehouse.', readOnly: true },
    { rowKey: 'o-3', columnKey: 'amount', text: 'Discount 5% approved by K. Ito', readOnly: false },
  ];
}
