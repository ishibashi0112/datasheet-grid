import { generateOrders, systemNotes } from '@/lib/data';
import { GridClient } from './grid-client';

export default function Page() {
  return <GridClient initialRows={generateOrders()} initialNotes={systemNotes()} />;
}
