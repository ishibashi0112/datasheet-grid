import 'server-only';
import type { Category, Expense, SavePayload, TaxCode } from './types';

const CATEGORIES: Category[] = ['travel', 'meals', 'lodging', 'supplies', 'software', 'other'];
const PEOPLE = ['田中様', '佐藤様', '鈴木様', '高橋様', '伊藤様', '渡辺様', '山本様', '中村様'];
const COMPANIES = ['山田商事', '東京精機', '大阪物産', '名古屋電機', '札幌フーズ', '福岡システム'];
const DESCRIPTIONS: Record<Category, string[]> = {
  travel: ['Taxi to {c}', 'Shinkansen Tokyo–Osaka', 'Train pass top-up', 'Airport limousine bus'],
  meals: ['Lunch with {p}', 'Dinner with {p} ({c})', 'Coffee meeting with {p}'],
  lodging: ['Hotel in Osaka', 'Business hotel (2 nights)', 'Hotel near {c}'],
  supplies: ['Printer toner', 'Notebooks and pens', 'USB-C cables'],
  software: ['Design tool subscription', 'Cloud storage plan', 'IDE license'],
  other: ['Gift for {p}', 'Courier to {c}', 'Conference fee'],
};

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function seed(): Expense[] {
  const r = rng(42);
  const rows: Expense[] = [];
  const start = Date.UTC(2026, 0, 5);
  for (let i = 0; i < 1000; i++) {
    const category = CATEGORIES[Math.floor(r() * CATEGORIES.length)]!;
    const tmpl = DESCRIPTIONS[category][Math.floor(r() * DESCRIPTIONS[category].length)]!;
    const description = tmpl
      .replace('{p}', PEOPLE[Math.floor(r() * PEOPLE.length)]!)
      .replace('{c}', COMPANIES[Math.floor(r() * COMPANIES.length)]!);
    const day = new Date(start + Math.floor(i / 3.2) * 86400000);
    const taxCode: TaxCode = category === 'meals' && r() < 0.3 ? 'red8' : r() < 0.05 ? 'exempt' : 'std10';
    rows.push({
      id: `exp-${String(i + 1).padStart(5, '0')}`,
      no: `EX-${String(10001 + i)}`,
      date: day.toISOString().slice(0, 10),
      category,
      description,
      amount: Math.round((300 + r() * 48000) / 10) * 10,
      taxCode,
      receipt: r() > 0.15,
      memo: r() < 0.2 ? `${PEOPLE[Math.floor(r() * PEOPLE.length)]} 立替` : '',
    });
  }
  return rows;
}

type Db = { rows: Expense[]; nextNo: number; saveCalls: number; failMode: 'every5th' | 'never' | 'always'; delayMs: number };

const g = globalThis as unknown as { __expenseDb?: Db };

export function db(): Db {
  if (!g.__expenseDb) g.__expenseDb = { rows: seed(), nextNo: 11001, saveCalls: 0, failMode: 'every5th', delayMs: 800 };
  return g.__expenseDb;
}

export function listExpenses(): Expense[] {
  return db().rows.map((row) => ({ ...row }));
}

export function resetDb(failMode: Db['failMode'] = 'every5th', delayMs = 800) {
  g.__expenseDb = { rows: seed(), nextNo: 11001, saveCalls: 0, failMode, delayMs };
}

export function setFailMode(failMode: Db['failMode']) {
  db().failMode = failMode;
}

function normalize(row: Expense): Expense {
  return {
    ...row,
    description: row.description.trim().replace(/\s+/g, ' '),
    memo: row.memo.trim(),
    amount: row.amount == null ? null : Math.round(row.amount),
  };
}

export function applySave(payload: SavePayload): { inserted: number; updated: number; deleted: number } {
  const d = db();
  const deleted = new Set(payload.delete);
  let rows = d.rows.filter((row) => !deleted.has(row.id));
  const byId = new Map(rows.map((row, i) => [row.id, i] as const));
  let updated = 0;
  for (const u of payload.update) {
    const i = byId.get(u.id);
    if (i === undefined) continue;
    const next = { ...rows[i]! };
    for (const key of u.columnKeys) (next as Record<string, unknown>)[key] = (u.row as Record<string, unknown>)[key];
    rows[i] = normalize(next);
    updated++;
  }
  for (const ins of payload.insert) {
    if (byId.has(ins.id)) continue; // idempotent retry
    rows = [...rows, normalize({ ...ins, no: `EX-${d.nextNo++}` })];
  }
  d.rows = rows;
  return { inserted: payload.insert.length, updated, deleted: payload.delete.length };
}
