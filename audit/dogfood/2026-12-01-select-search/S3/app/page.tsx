import Link from 'next/link';

export default function Home() {
  return (
    <div className="space-y-2">
      <h1 className="text-xl font-semibold">Welcome</h1>
      <p className="text-muted-foreground">Manage employees, departments and reporting lines.</p>
      <Link className="underline" href="/employees">Open employee list</Link>
    </div>
  );
}
