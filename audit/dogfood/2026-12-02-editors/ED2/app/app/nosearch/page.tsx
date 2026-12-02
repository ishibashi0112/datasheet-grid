import { getDb } from '@/lib/db';
import { NoSearchExpenses } from '@/components/grid-nosearch';

export const dynamic = 'force-dynamic';

export default async function Page() {
  const db = getDb();
  return <NoSearchExpenses initialRows={db.expenses} people={db.people} lang="en" />;
}
