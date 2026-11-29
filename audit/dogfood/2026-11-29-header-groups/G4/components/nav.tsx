'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const LINKS = [
  { href: '/', label: 'ダッシュボード' },
  { href: '/employees', label: '社員一覧' },
  { href: '/settings', label: '設定' },
];

// 点検用のページ(小さく出す)
const TEST_LINKS = [
  { href: '/employees/nogroups', id: 'nogroups' },
  { href: '/plain', id: 'plain' },
];

export function Nav() {
  const pathname = usePathname();
  return (
    <nav className="flex gap-1">
      {LINKS.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          data-testid={`nav-${link.href === '/' ? 'home' : link.href.slice(1)}`}
          className={`rounded-md px-3 py-1.5 text-sm font-medium ${
            pathname === link.href ? 'bg-secondary text-secondary-foreground' : 'text-muted-foreground hover:bg-accent'
          }`}
        >
          {link.label}
        </Link>
      ))}
      {TEST_LINKS.map((link) => (
        <Link key={link.href} href={link.href} data-testid={`nav-${link.id}`} className="px-1 text-[10px] text-muted-foreground">
          {link.id}
        </Link>
      ))}
    </nav>
  );
}
