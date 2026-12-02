import { getDb } from '@/lib/db';
import { NoFeatExpenses } from '@/components/grid-nofeat';

export const dynamic = 'force-dynamic';

export default async function Page() {
  const db = getDb();
  return <NoFeatExpenses initialRows={db.expenses} people={db.people} lang="en" />;
}
