import { NextResponse, type NextRequest } from 'next/server';
import { getLog, getWeek, resetStore, saveRows } from '@/lib/store';
import { weekOf, type ScheduleRow } from '@/lib/schedule-data';

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  if (sp.get('log') === '1') return NextResponse.json(getLog());
  await delay(300);
  return NextResponse.json(getWeek(weekOf(sp.get('week'))));
}

export async function PUT(req: NextRequest) {
  const body = (await req.json()) as { week: string; rows: ScheduleRow[] };
  await delay(500);
  const { ok } = saveRows(weekOf(body.week), body.rows);
  if (!ok) return NextResponse.json({ error: 'Temporary failure' }, { status: 503 });
  return NextResponse.json({ saved: body.rows.length });
}

export async function DELETE() {
  resetStore();
  return NextResponse.json({ reset: true });
}
