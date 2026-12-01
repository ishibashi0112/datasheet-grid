import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import './globals.css';
import { Providers } from './providers';
import { ThemeToggle } from './theme-toggle';

export const metadata: Metadata = {
  title: 'Employee Admin',
  description: 'Employee directory admin console',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen antialiased">
        <Providers>
          <header className="flex flex-wrap items-center gap-3 border-b px-4 py-2">
            <span className="font-semibold">Employee Admin</span>
            <nav className="flex gap-3 text-sm">
              <Link href="/" data-testid="nav-home">Home</Link>
              <Link href="/employees" data-testid="nav-employees">Employees</Link>
              <Link href="/employees-basic" data-testid="nav-basic">Employees (no search feature)</Link>
              <Link href="/about" data-testid="nav-about">About</Link>
            </nav>
            <div className="ml-auto">
              <ThemeToggle />
            </div>
          </header>
          <main className="p-4">{children}</main>
        </Providers>
      </body>
    </html>
  );
}
