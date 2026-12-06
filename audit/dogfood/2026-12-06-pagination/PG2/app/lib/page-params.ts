import type { WarehouseId } from './types';
import { WAREHOUSES } from './types';

export type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function readParams(searchParams: SearchParams) {
  const sp = await searchParams;
  const w = typeof sp.warehouse === 'string' ? sp.warehouse : 'all';
  const warehouse = (WAREHOUSES.some((x) => x.value === w) ? w : 'all') as WarehouseId | 'all';
  const pageNum = Number(typeof sp.page === 'string' ? sp.page : '1');
  const initialPage = Number.isFinite(pageNum) && pageNum >= 1 ? Math.floor(pageNum) - 1 : 0;
  const size = Number(typeof sp.size === 'string' ? sp.size : '');
  const initialPageSize = Number.isFinite(size) && size > 0 ? size : undefined;
  return { warehouse, initialPage, initialPageSize };
}
