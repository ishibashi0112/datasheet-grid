import Link from 'next/link';

export default function Home() {
  return (
    <main className="p-6">
      <ul className="list-disc pl-6">
        <li><Link href="/orders">Orders</Link></li>
        <li><Link href="/variants/no-part">No headerFiltersFeature</Link></li>
        <li><Link href="/variants/no-filtering">No filteringFeature</Link></li>
      </ul>
    </main>
  );
}
