import { Repro } from './repro';
export default async function Page({ searchParams }: { searchParams: Promise<{ late?: string }> }) {
  const { late } = await searchParams;
  return <Repro late={late === '1'} />;
}
