import { Suspense } from 'react';
import { connection } from 'next/server';
import { listInquiries } from '@/lib/server-store';
import { InquiriesGrid } from './inquiries-grid';

async function InquiriesData() {
  await connection();
  const rows = listInquiries();
  return <InquiriesGrid initialRows={rows} />;
}

export default function Page() {
  return (
    <main className="flex h-dvh flex-col gap-3 p-4">
      <header className="flex items-baseline justify-between gap-2">
        <h1 className="text-lg font-semibold">Support inbox</h1>
        <span className="text-xs text-muted-foreground">1,500 inquiries</span>
      </header>
      <Suspense fallback={<p className="text-sm text-muted-foreground">Loading inquiries…</p>}>
        <InquiriesData />
      </Suspense>
    </main>
  );
}
