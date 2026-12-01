import { NextResponse, type NextRequest } from 'next/server';
import { searchManagers } from '@/lib/data';

// 点検用の数え上げ(プロセスの中だけ)
const stats = { requests: 0, completed: 0, aborted: 0, failed: 0, queries: [] as string[] };

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  if (params.get('stats') === '1') {
    return NextResponse.json(stats);
  }
  if (params.get('reset') === '1') {
    stats.requests = 0;
    stats.completed = 0;
    stats.aborted = 0;
    stats.failed = 0;
    stats.queries = [];
    return NextResponse.json({ ok: true });
  }
  const q = params.get('q') ?? '';
  const delay = Number(params.get('delay') ?? 350);
  const fail = params.get('fail') === '1';
  stats.requests += 1;
  stats.queries.push(q);
  let aborted = false;
  request.signal.addEventListener('abort', () => {
    aborted = true;
    stats.aborted += 1;
  });
  await new Promise((resolve) => setTimeout(resolve, delay));
  if (aborted) {
    return new NextResponse(null, { status: 499 });
  }
  if (fail) {
    stats.failed += 1;
    return NextResponse.json({ error: 'Simulated failure' }, { status: 503 });
  }
  stats.completed += 1;
  return NextResponse.json(searchManagers(q, 50));
}
