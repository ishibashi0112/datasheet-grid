import { Suspense } from 'react';
import { MinGrid } from './min-grid';

async function Inner({ searchParams }: { searchParams: PageProps<'/min'>['searchParams'] }) {
  const sp = await searchParams;
  return <MinGrid variant={typeof sp.v === 'string' ? sp.v : ''} />;
}

export default function Page({ searchParams }: PageProps<'/min'>) {
  return (
    <Suspense fallback={null}>
      <Inner searchParams={searchParams} />
    </Suspense>
  );
}
