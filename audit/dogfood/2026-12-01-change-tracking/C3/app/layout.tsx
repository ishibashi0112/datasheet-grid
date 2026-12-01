import type { Metadata } from 'next';
import Link from 'next/link';
import '@ishibashi0112/spreadsheet-grid/style.css';
import '@ishibashi0112/spreadsheet-grid/themes/shadcn.css';
import './globals.css';
import { Providers } from './providers';
import { ThemeToggle } from './theme-toggle';

export const metadata: Metadata = {
  title: 'Acme HR — Employee directory',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="antialiased">
        <Providers>
          <header className="flex h-14 items-center gap-4 border-b px-4">
            <span className="font-semibold">Acme HR</span>
            <nav className="flex gap-3 text-sm">
              <Link href="/employees" id="nav-employees">Employees</Link>
              <Link href="/about" id="nav-about">About</Link>
            </nav>
            <div className="ml-auto">
              <ThemeToggle />
            </div>
          </header>
          {children}
        </Providers>
      </body>
    </html>
  );
}
