import { getDb } from '@/lib/db';
import { FullExpenses } from '@/components/grid-full';

export const dynamic = 'force-dynamic';

export default async function Page() {
  const db = getDb();
  return <FullExpenses initialRows={db.expenses} people={db.people} lang="en" />;
}
