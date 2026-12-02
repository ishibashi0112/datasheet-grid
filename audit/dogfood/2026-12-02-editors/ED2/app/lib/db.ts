import 'server-only';
import type { Expense, Person } from './types';

// 擬似の DB(サーバーのメモリ)。dev の HMR でも消えないよう globalThis に置く。
type Db = { expenses: Expense[]; people: Person[]; version: number; log: unknown[] };

const g = globalThis as unknown as { __expenseDb?: Db };

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FAMILY = [
  ['佐藤', 'Sato', 'さとう'],
  ['鈴木', 'Suzuki', 'すずき'],
  ['高橋', 'Takahashi', 'たかはし'],
  ['田中', 'Tanaka', 'たなか'],
  ['伊藤', 'Ito', 'いとう'],
  ['渡辺', 'Watanabe', 'わたなべ'],
  ['山本', 'Yamamoto', 'やまもと'],
  ['中村', 'Nakamura', 'なかむら'],
  ['小林', 'Kobayashi', 'こばやし'],
  ['加藤', 'Kato', 'かとう'],
];
const GIVEN = [
  ['健', 'Ken', 'けん'],
  ['花子', 'Hanako', 'はなこ'],
  ['翔太', 'Shota', 'しょうた'],
  ['美咲', 'Misaki', 'みさき'],
  ['大輔', 'Daisuke', 'だいすけ'],
  ['由美', 'Yumi', 'ゆみ'],
];

function makePeople(): Person[] {
  const people: Person[] = [];
  let n = 1;
  for (const [fj, fr, fk] of FAMILY) {
    for (const [gj, gr, gk] of GIVEN) {
      if ((n * 7) % 3 === 0 && people.length > 40) break;
      people.push({
        value: `u${String(n).padStart(3, '0')}`,
        label: `${fj} ${gj}`,
        description: `${gr} ${fr}`,
        searchText: `${fk}${gk} ${fr} ${gr}`,
      });
      n++;
    }
  }
  // 社外の人(名前に「,」が入る)
  people.push({ value: 'x001', label: 'Smith, John', description: 'Acme Corp.', searchText: 'smith john' });
  people.push({ value: 'x002', label: 'García, María', description: 'Globex', searchText: 'garcia maria' });
  return people;
}

const CATEGORIES = ['travel', 'meals', 'lodging', 'supplies', 'software', 'other'];
const TAGS = ['client', 'internal', 'billable', 'urgent', 'conference', 'reimbursed'];
const MEMOS = [
  'Taxi to client office',
  '新幹線 東京→大阪',
  'Team lunch',
  '顧客との会食',
  'Hotel 2 nights',
  'USB-C cables',
  'Figma annual',
  '',
  'Conference ticket',
  '文房具',
];

function pad(n: number) {
  return String(n).padStart(2, '0');
}

function makeExpenses(people: Person[]): Expense[] {
  const rnd = mulberry32(20261202);
  const rows: Expense[] = [];
  for (let i = 0; i < 1000; i++) {
    const month = 9 + Math.floor(rnd() * 4); // 9..12
    const day = 1 + Math.floor(rnd() * 28);
    const h = 7 + Math.floor(rnd() * 13);
    const m = [0, 15, 30, 45][Math.floor(rnd() * 4)]!;
    const tags = TAGS.filter(() => rnd() < 0.25);
    const attendees = people.filter(() => rnd() < 0.05).map((p) => p.value);
    const approved = rnd() < 0.6;
    rows.push({
      id: i + 1,
      date: `2026-${pad(month)}-${pad(day)}`,
      time: rnd() < 0.1 ? null : `${pad(h)}:${pad(m)}`,
      category: CATEGORIES[Math.floor(rnd() * CATEGORIES.length)]!,
      tags,
      attendees,
      amount: Math.round(rnd() * 50000) + 300,
      memo: MEMOS[Math.floor(rnd() * MEMOS.length)]!,
      approvedAt: approved ? `2026-${pad(month)}-${pad(Math.min(28, day + 2))}T${pad(9 + Math.floor(rnd() * 8))}:${pad(Math.floor(rnd() * 4) * 15)}` : null,
    });
  }
  return rows;
}

export function getDb(): Db {
  if (!g.__expenseDb) {
    const people = makePeople();
    g.__expenseDb = { expenses: makeExpenses(people), people, version: 1, log: [] };
  }
  return g.__expenseDb;
}

export function resetDb() {
  g.__expenseDb = undefined;
  return getDb();
}
