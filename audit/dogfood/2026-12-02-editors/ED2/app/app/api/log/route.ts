import { NextResponse } from 'next/server';
import { getDb, resetDb } from '@/lib/db';

export async function GET() {
  return NextResponse.json(getDb().log);
}

// テスト用: DB を作り直す
export async function DELETE() {
  resetDb();
  return NextResponse.json({ ok: true });
}
