import { Suspense } from 'react';
import { MinSave } from './grid';

async function Inner({ searchParams }: { searchParams: PageProps<'/min-save'>['searchParams'] }) {
  const sp = await searchParams;
  return <MinSave variant={typeof sp.v === 'string' ? sp.v : ''} />;
}
export default function Page({ searchParams }: PageProps<'/min-save'>) {
  return (
    <Suspense fallback={null}>
      <Inner searchParams={searchParams} />
    </Suspense>
  );
}
