import Link from 'next/link';
import { getTasks } from '@/lib/server-store';

export const dynamic = 'force-dynamic';

export default function Reports() {
  const tasks = getTasks();
  const parents = new Set(tasks.map((t) => t.parentId));
  const leaves = tasks.filter((t) => !parents.has(t.id));
  const done = leaves.filter((t) => t.done).length;
  return (
    <div className="p-6">
      <h1 className="text-xl font-semibold">Reports</h1>
      <p className="mt-2" data-testid="report-summary">{tasks.length} items, {leaves.length} leaf tasks, {done} done.</p>
      <Link className="underline" href="/wbs" data-testid="back-to-wbs">Back to WBS</Link>
    </div>
  );
}
