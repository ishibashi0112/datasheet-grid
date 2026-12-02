import { NextResponse } from 'next/server';
import { db, resetDb, setFailMode } from '@/lib/db';

// Test-only helpers: reset the in-memory DB, change the failure mode, simulate another user's edit.
export async function POST(request: Request) {
  const body = (await request.json()) as
    | { action: 'reset'; failMode?: 'every5th' | 'never' | 'always'; delayMs?: number }
    | { action: 'failMode'; failMode: 'every5th' | 'never' | 'always' }
    | { action: 'externalEdit'; id: string; patch: Record<string, unknown> }
    | { action: 'dump' };
  if (body.action === 'reset') resetDb(body.failMode, body.delayMs);
  else if (body.action === 'failMode') setFailMode(body.failMode);
  else if (body.action === 'externalEdit') {
    const d = db();
    d.rows = d.rows.map((row) => (row.id === body.id ? { ...row, ...body.patch } : row));
  }
  const d = db();
  return NextResponse.json({ count: d.rows.length, saveCalls: d.saveCalls, failMode: d.failMode, rows: body.action === 'dump' ? d.rows : undefined });
}
