import Link from 'next/link';

export default function AboutPage() {
  return (
    <main className="p-6 space-y-3">
      <h1 className="text-xl font-semibold">About</h1>
      <p className="text-sm text-muted-foreground">Another page, to check what happens when you leave the roster and come back.</p>
      <Link className="underline" href="/employees" id="back-to-roster">Back to the roster</Link>
    </main>
  );
}
