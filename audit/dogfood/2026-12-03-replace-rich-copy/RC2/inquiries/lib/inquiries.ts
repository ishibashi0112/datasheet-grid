// Shared types and fixtures for the support inbox (no functions cross the server/client boundary).

export type InquiryStatus = 'open' | 'pending' | 'resolved' | 'closed';

export type Inquiry = {
  id: string;
  subject: string;
  customer: string;
  status: InquiryStatus;
  assignee: string | null;
  priority: number;
  summary: string;
  receivedAt: string; // YYYY-MM-DD
};

export const STATUS_OPTIONS = [
  { value: 'open', label: 'Open' },
  { value: 'pending', label: 'Pending' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'closed', label: 'Closed' },
];

export const AGENTS = [
  { value: 'u01', label: 'Sato Haruka (佐藤 遥)' },
  { value: 'u02', label: 'Suzuki Ken (鈴木 健)' },
  { value: 'u03', label: 'Takahashi Mio (高橋 美緒)' },
  { value: 'u04', label: 'Tanaka Ryo (田中 涼)' },
  { value: 'u05', label: 'Ito Sakura (伊藤 さくら)' },
  { value: 'u06', label: 'Emily Clark' },
];

const CUSTOMERS = [
  'Yamada Shoji K.K. (山田商事株式会社)',
  'Tokyo Denki Co., Ltd.',
  'Osaka Logistics (大阪物流)',
  'Kyoto Craft Works',
  'Hokkaido Dairy Farm (北海道酪農)',
  'Nagoya Precision K.K.',
  'Fukuoka Foods (福岡フーズ)',
  'Sendai Software Inc.',
  'Kobe Marine Supply',
  'Yokohama Retail Group (横浜リテール)',
  'Acme Corp.',
  'Globex Japan K.K.',
];

const SUBJECTS = [
  'Cannot log in to the portal',
  'Invoice amount looks wrong',
  'Model X200 stops after update',
  'Request for refund (返金の依頼)',
  'Delivery delayed again',
  'How do I export to CSV?',
  'Password reset email not received',
  'Model X200 battery drains fast',
  'Change of billing address',
  'Open ticket about API limits',
  '配送先の変更について',
  'Feature request: dark mode',
];

const SUMMARIES = [
  'Customer reports the login page shows an error after entering the one-time code.',
  'Amount on invoice differs from the quote by ¥12,000. 見積書との差額を確認中。',
  'Device restarts every few minutes since firmware 2.3. Needs escalation to hardware team.',
  'Wants a full refund for the annual plan purchased last week.',
  'Package tracking has not moved for 5 days. 配送業者に確認予定。',
  'Asked where the export button is; sent the help article link.',
  'Reset email goes to spam folder; asked IT to allowlist our domain.',
  'Battery lasts 2 hours instead of 8. Customer is using the Model X200 charger.',
  'New billing address: 東京都千代田区丸の内1-1-1.',
  'Customer is hitting the rate limit (open question about the Enterprise plan).',
  'Change delivery address to the Osaka office from next month.',
  'Asks whether the dashboard will support a dark theme.',
];

// Small deterministic PRNG so server renders and tests see the same data.
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateInquiries(count: number, seed = 20261203): Inquiry[] {
  const rand = mulberry32(seed);
  const pick = <T,>(items: readonly T[]) => items[Math.floor(rand() * items.length)] as T;
  const statuses: InquiryStatus[] = ['open', 'open', 'pending', 'resolved', 'closed'];
  const start = Date.UTC(2026, 8, 1);
  const rows: Inquiry[] = [];
  for (let i = 0; i < count; i++) {
    const day = new Date(start + Math.floor(rand() * 90) * 86400000);
    rows.push({
      id: `INQ-${String(i + 1).padStart(5, '0')}`,
      subject: pick(SUBJECTS),
      customer: pick(CUSTOMERS),
      status: pick(statuses),
      assignee: rand() < 0.08 ? null : pick(AGENTS).value,
      priority: 1 + Math.floor(rand() * 5),
      summary: pick(SUMMARIES),
      receivedAt: day.toISOString().slice(0, 10),
    });
  }
  return rows;
}
