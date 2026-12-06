import { listStock, shouldFail, sleep } from '@/lib/inventory-store';
import type { WarehouseId } from '@/lib/types';

export async function GET(req: Request) {
  const url = new URL(req.url);
  const warehouse = (url.searchParams.get('warehouse') ?? 'all') as WarehouseId | 'all';
  const delay = Number(req.headers.get('x-sim-delay') ?? 900);
  await sleep(delay);
  if (shouldFail(req)) {
    return Response.json({ error: 'Inventory service is temporarily unavailable' }, { status: 503 });
  }
  return Response.json({ rows: listStock(warehouse) });
}
