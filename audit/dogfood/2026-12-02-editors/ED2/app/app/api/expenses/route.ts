import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import type { Expense, SavePayload } from '@/lib/types';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^\d{2}:\d{2}$/;
const DATETIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

function checkValue(key: string, value: unknown): string | null {
  switch (key) {
    case 'date':
      return value === null || (typeof value === 'string' && DATE.test(value)) ? null : `date: ${JSON.stringify(value)}`;
    case 'time':
      return value === null || (typeof value === 'string' && TIME.test(value)) ? null : `time: ${JSON.stringify(value)}`;
    case 'approvedAt':
      return value === null || (typeof value === 'string' && DATETIME.test(value)) ? null : `approvedAt: ${JSON.stringify(value)}`;
    case 'tags':
    case 'attendees':
      return Array.isArray(value) && value.every((v) => typeof v === 'string') ? null : `${key}: ${JSON.stringify(value)}`;
    case 'amount':
      return value === null || typeof value === 'number' ? null : `amount: ${JSON.stringify(value)}`;
    default:
      return null;
  }
}

export async function GET() {
  return NextResponse.json(getDb().expenses);
}

export async function POST(request: Request) {
  const body = (await request.json()) as SavePayload;
  const db = getDb();
  await new Promise((r) => setTimeout(r, 700));
  const fail = request.headers.get('x-fail') === '1';
  const problems: string[] = [];
  for (const change of body.changes) {
    for (const key of change.columnKeys) {
      const p = checkValue(key, (change.row as Record<string, unknown>)[key]);
      if (p) problems.push(`#${change.id} ${p}`);
    }
  }
  db.log.push({ at: Date.now(), fail, problems, body });
  if (fail) {
    return NextResponse.json({ error: 'Simulated failure (503)' }, { status: 503 });
  }
  if (problems.length > 0) {
    return NextResponse.json({ error: 'Invalid values', problems }, { status: 422 });
  }
  const byId = new Map(db.expenses.map((row, index) => [row.id, index]));
  const savedIds: number[] = [];
  for (const change of body.changes) {
    const index = byId.get(change.id);
    if (index === undefined) continue;
    const next: Expense = { ...db.expenses[index]! };
    for (const key of change.columnKeys) {
      (next as Record<string, unknown>)[key] = (change.row as Record<string, unknown>)[key];
    }
    db.expenses[index] = next;
    savedIds.push(change.id);
  }
  db.version++;
  return NextResponse.json({ savedIds, version: db.version });
}
