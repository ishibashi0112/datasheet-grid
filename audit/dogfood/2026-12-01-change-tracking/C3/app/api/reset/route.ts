import { resetDb } from '@/lib/db';

// 点検用: 擬似 DB を初期化する
export async function POST() {
  resetDb();
  (globalThis as unknown as { __failMode?: string }).__failMode = 'random';
  return Response.json({ ok: true });
}
