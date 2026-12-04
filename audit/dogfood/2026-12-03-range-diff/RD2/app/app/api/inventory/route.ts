import { NextResponse } from 'next/server';
import { db, resetDb } from '@/lib/db';
import type { Item } from '@/lib/inventory';

type SaveBody = { insert: Item[]; update: Item[]; delete: string[] };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function GET() {
  const d = db();
  return NextResponse.json({ december: d.december, saves: d.saves, log: d.log });
}

export async function DELETE() {
  resetDb();
  return NextResponse.json({ ok: true });
}

export async function POST(request: Request) {
  const body = (await request.json()) as SaveBody;
  const d = db();
  d.saves += 1;
  const failEvery = Number(request.headers.get('x-fail-every') ?? '5');
  await sleep(600);
  d.log.push({ at: Date.now(), n: d.saves, insert: body.insert.length, update: body.update.length, delete: body.delete.length, body });
  // 5 回に 1 回失敗する
  if (failEvery > 0 && d.saves % failEvery === 0) {
    return NextResponse.json({ ok: false, error: 'Temporary failure (simulated)' }, { status: 503 });
  }
  const del = new Set(body.delete);
  const upd = new Map(body.update.map((r) => [r.sku, r]));
  const next: Item[] = [];
  for (const row of d.december) {
    if (del.has(row.sku)) continue;
    next.push(upd.get(row.sku) ?? row);
  }
  for (const row of body.insert) {
    if (!next.some((r) => r.sku === row.sku)) next.push(row);
  }
  d.december = next;
  return NextResponse.json({ ok: true, count: next.length });
}
