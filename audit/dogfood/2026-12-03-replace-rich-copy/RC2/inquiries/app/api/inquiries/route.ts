import { connection } from 'next/server';
import { applyPatches, getStore, listInquiries, resetStore, type InquiryPatch } from '@/lib/server-store';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function GET() {
  await connection();
  return Response.json({ rows: listInquiries(), version: getStore().version });
}

// Save edited rows. Simulates latency and an unreliable backend:
// x-simulate: ok | fail | random (default random = 1 in 5 fails)
export async function PATCH(request: Request) {
  const mode = request.headers.get('x-simulate') ?? 'random';
  const body = (await request.json()) as { rows: InquiryPatch[] };
  await sleep(600);
  const store = getStore();
  const fail = mode === 'fail' || (mode === 'random' && Math.random() < 0.2);
  store.log.push({ at: new Date().toISOString(), ok: !fail, payload: body });
  if (fail) {
    return Response.json({ error: 'The server could not save your changes (simulated 503).' }, { status: 503 });
  }
  const savedIds = applyPatches(body.rows ?? []);
  return Response.json({ savedIds, version: store.version });
}

// test helper: reset the in-memory database
export async function DELETE() {
  resetStore();
  return Response.json({ ok: true });
}
