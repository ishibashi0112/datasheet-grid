import { weekOf } from '@/lib/schedule-data';
import { getWeek } from '@/lib/store';
import { SpanEntry } from './span-entry';

export const dynamic = 'force-dynamic';

export default async function Page({ searchParams }: { searchParams: Promise<{ week?: string }> }) {
  const sp = await searchParams;
  const week = weekOf(sp.week);
  const rows = getWeek(week);
  return <SpanEntry key={week} lang="en" week={week} initialRows={rows} />;
}
