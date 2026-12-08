import Link from 'next/link';

export default function Home() {
  const links = ['/orders', '/v/none', '/v/menu', '/v/standard', '/v/notes', '/v/base'];
  return (
    <main className="p-6">
      <h1 className="text-xl font-semibold">Orders demo</h1>
      <ul className="mt-3 list-disc pl-6">
        {links.map((l) => (
          <li key={l}>
            <Link href={l} className="underline">{l}</Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
