import { Suspense } from 'react';
import { connection } from 'next/server';
import { listInquiries } from '@/lib/server-store';
import { Stage1Grid } from './grid';

async function Data() {
  await connection();
  return <Stage1Grid initialRows={listInquiries()} />;
}

export default function Page() {
  return (
    <main className="flex h-dvh flex-col gap-3 p-4">
      <h1 className="text-lg font-semibold">Stage 1</h1>
      <Suspense fallback={<p>Loading…</p>}>
        <Data />
      </Suspense>
    </main>
  );
}
