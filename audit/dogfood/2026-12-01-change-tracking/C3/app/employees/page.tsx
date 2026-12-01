import { Suspense } from 'react';
import { connection } from 'next/server';
import { listEmployees } from '@/lib/db';
import { EmployeeRoster } from './roster';

async function RosterData() {
  await connection(); // リクエストごとに DB から読む
  const employees = listEmployees();
  return (
    <>
      <p className="text-sm text-muted-foreground">{employees.length.toLocaleString('en-US')} employees · edit cells and press Save</p>
      <EmployeeRoster initialRows={employees} lang="en" />
    </>
  );
}

export default function EmployeesPage() {
  return (
    <main className="flex h-[calc(100dvh-3.5rem)] flex-col gap-3 p-4">
      <h1 className="text-xl font-semibold">Employee directory</h1>
      <Suspense fallback={<p className="text-sm text-muted-foreground">Loading…</p>}>
        <RosterData />
      </Suspense>
    </main>
  );
}
