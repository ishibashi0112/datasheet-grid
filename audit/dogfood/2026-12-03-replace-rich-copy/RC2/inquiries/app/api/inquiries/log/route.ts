import { connection } from 'next/server';
import { getStore } from '@/lib/server-store';

export async function GET() {
  await connection();
  const store = getStore();
  return Response.json({ log: store.log, version: store.version });
}
