import { makeItems } from '@/lib/inventory';
import { InventoryApp } from './inventory-app';

export default function Page() {
  const items = makeItems(3000); // 本当は DB から
  return (
    <div className="h-screen">
      <InventoryApp initialRows={items} />
    </div>
  );
}
