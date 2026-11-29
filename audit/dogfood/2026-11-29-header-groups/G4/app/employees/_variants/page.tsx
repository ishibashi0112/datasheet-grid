import { VariantGrid } from './variant-grids';

export default async function Page({ searchParams }: { searchParams: Promise<{ v?: string }> }) {
  const { v } = await searchParams;
  return <VariantGrid variant={v === 'nocg' ? 'nocg' : 'noreorder'} />;
}
