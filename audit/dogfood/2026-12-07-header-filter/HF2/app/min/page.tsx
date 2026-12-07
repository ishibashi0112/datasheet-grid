import { MinGrid } from './min-grid';
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  return <MinGrid lite={'lite' in sp} ops={'ops' in sp} />;
}
