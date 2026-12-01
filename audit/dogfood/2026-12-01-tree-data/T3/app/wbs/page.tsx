import { getPrefs, getTasks } from '@/lib/server-store';
import { WbsGrid } from './wbs-grid';

export const dynamic = 'force-dynamic';

export default async function WbsPage({ searchParams }: { searchParams: Promise<{ flat?: string }> }) {
  const { flat } = await searchParams;
  const tasks = getTasks();
  const prefs = getPrefs();
  return (
    <div className="flex h-[calc(100vh-45px)] flex-col">
      <WbsGrid initialRows={tasks} lang="en" savedClosedTreeRows={prefs.closedTreeRows ?? null} flat={flat === '1'} />
    </div>
  );
}
