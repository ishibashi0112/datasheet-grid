import Link from 'next/link';

export default function Home() {
  return (
    <div className="p-6">
      <h1 className="text-xl font-semibold">Project portal</h1>
      <p className="mt-2 text-muted-foreground">Open the <Link className="underline" href="/wbs">WBS</Link> to plan the release.</p>
    </div>
  );
}
