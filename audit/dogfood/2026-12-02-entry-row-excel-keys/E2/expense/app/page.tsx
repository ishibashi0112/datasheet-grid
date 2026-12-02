import { Suspense } from 'react';
import { connection } from 'next/server';
import { listExpenses } from '@/lib/db';
import { ExpenseGrid } from './expense-grid';

async function Expenses({ syncMode }: { syncMode: Promise<string | undefined> }) {
  await connection();
  const rows = listExpenses();
  const mode = (await syncMode) === 'setRows' ? 'setRows' : 'applyRows';
  return <ExpenseGrid initialRows={rows} lang="en" syncMode={mode} />;
}

export default function Page({ searchParams }: PageProps<'/'>) {
  const syncMode = searchParams.then((sp) => (typeof sp.sync === 'string' ? sp.sync : undefined));
  return (
    <main className="flex-1">
      <Suspense fallback={<p className="p-4 text-sm text-muted-foreground">Loading expenses…</p>}>
        <Expenses syncMode={syncMode} />
      </Suspense>
    </main>
  );
}
