import { NextResponse } from 'next/server';
import { applySave, db, listExpenses } from '@/lib/db';
import type { SavePayload, SaveResult } from '@/lib/types';

export async function GET() {
  return NextResponse.json(listExpenses());
}

export async function POST(request: Request) {
  const payload = (await request.json()) as SavePayload;
  const d = db();
  await new Promise((resolve) => setTimeout(resolve, d.delayMs));
  d.saveCalls++;
  const fail = d.failMode === 'always' || (d.failMode === 'every5th' && d.saveCalls % 5 === 0);
  if (fail) {
    return NextResponse.json<SaveResult>({ ok: false, error: 'Temporary database error. Please retry.' }, { status: 503 });
  }
  const result = applySave(payload);
  return NextResponse.json<SaveResult>({ ok: true, ...result, rows: listExpenses() });
}
