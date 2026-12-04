import { db } from '@/lib/db';
import { InventoryGrid } from './inventory-grid';

export const dynamic = 'force-dynamic';

export default async function Page({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  const { lang } = await searchParams;
  const { november, december } = db();
  return (
    <main className="mx-auto flex h-dvh max-w-6xl flex-col gap-3 p-3 sm:p-6">
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-lg font-semibold tracking-tight sm:text-xl">Monthly inventory — December vs November</h1>
        <p className="text-muted-foreground text-xs">{december.length.toLocaleString('en-US')} items in December · {november.length.toLocaleString('en-US')} in November</p>
      </header>
      <InventoryGrid november={november} december={december} lang={lang === 'ja' ? 'ja' : 'en'} />
    </main>
  );
}
