import { weekOf } from '@/lib/schedule-data';
import { getWeek } from '@/lib/store';
import { NoSpanEntry } from './nospan-entry';

export const dynamic = 'force-dynamic';

export default async function Page({ searchParams }: { searchParams: Promise<{ week?: string }> }) {
  const sp = await searchParams;
  const week = weekOf(sp.week);
  return <NoSpanEntry key={week} lang="en" week={week} initialRows={getWeek(week)} />;
}
