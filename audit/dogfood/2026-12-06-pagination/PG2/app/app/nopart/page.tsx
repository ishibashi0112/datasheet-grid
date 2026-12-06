import { NoPartClient } from '@/components/nopart-client';
import { listStock } from '@/lib/inventory-store';

export default async function Page() {
  return <NoPartClient initialRows={listStock('all')} />;
}
