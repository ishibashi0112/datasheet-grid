import { Suspense } from 'react';
import { connection } from 'next/server';
import { listExpenses } from '@/lib/db';
import { ExpenseGridStandard } from './expense-grid-standard';

async function Expenses() {
  await connection();
  return <ExpenseGridStandard initialRows={listExpenses()} lang="en" />;
}

export default function Page() {
  return (
    <main className="flex-1">
      <Suspense fallback={<p className="p-4 text-sm">Loading expenses…</p>}>
        <Expenses />
      </Suspense>
    </main>
  );
}
