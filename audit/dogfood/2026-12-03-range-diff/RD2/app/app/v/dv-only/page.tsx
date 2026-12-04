import { db } from '@/lib/db';
import { Variant } from './grid';

export const dynamic = 'force-dynamic';

export default function Page() {
  const { november, december } = db();
  return <Variant november={november} december={december} />;
}
