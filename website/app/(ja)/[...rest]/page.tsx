import { notFound } from 'next/navigation';

// どのページにも当たらない URL を、日本語のレイアウトの中の 404(not-found.tsx)にする。
export default function CatchAll() {
  notFound();
}