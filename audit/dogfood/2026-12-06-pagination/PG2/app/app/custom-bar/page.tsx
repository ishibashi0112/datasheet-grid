import { InventoryClient } from '@/components/inventory-client';
import { listStock } from '@/lib/inventory-store';
import { readParams, type SearchParams } from '@/lib/page-params';

export default async function Page({ searchParams }: { searchParams: SearchParams }) {
  const { warehouse, initialPage, initialPageSize } = await readParams(searchParams);
  const rows = listStock(warehouse);
  return (
    <InventoryClient
      initialRows={rows}
      warehouse={warehouse}
      initialPage={initialPage}
      initialPageSize={initialPageSize}
      variant="custom-bar"
    />
  );
}
