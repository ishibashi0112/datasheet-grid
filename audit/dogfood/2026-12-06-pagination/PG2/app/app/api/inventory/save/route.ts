import { applyStockChanges, shouldFail, sleep } from '@/lib/inventory-store';
import type { StockChange } from '@/lib/types';

export async function POST(req: Request) {
  const body = (await req.json()) as { changes: StockChange[] };
  await sleep(600);
  if (shouldFail(req)) {
    return Response.json({ error: 'Could not save. Please try again.' }, { status: 500 });
  }
  const saved = applyStockChanges(body.changes);
  return Response.json({ saved });
}
