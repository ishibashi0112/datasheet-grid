import { PinGrid } from './pin-grid';

export default async function Page({ searchParams }: { searchParams: Promise<{ groups?: string }> }) {
  const { groups } = await searchParams;
  const rows = Array.from({ length: 50 }, (_, i) => ({ id: i + 1, a: `a${i}`, b: `b${i}`, c: `c${i}`, d: `d${i}`, e: `e${i}` }));
  return <PinGrid rows={rows} groups={groups === '1'} />;
}
