import { resetStore, saveLog } from '@/lib/inventory-store';

export async function GET() {
  return Response.json({ saves: saveLog() });
}

export async function DELETE() {
  resetStore();
  return Response.json({ ok: true });
}
