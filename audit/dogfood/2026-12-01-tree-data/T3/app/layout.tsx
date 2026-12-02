import type { Metadata } from 'next';
import Link from 'next/link';
import { ThemeProvider } from '@/components/theme-provider';
import { ThemeToggle } from '@/components/theme-toggle';
import './globals.css';

export const metadata: Metadata = {
  title: 'Acme WBS',
  description: 'Project work breakdown structure',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="antialiased">
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false} disableTransitionOnChange>
          <header className="flex items-center gap-4 border-b px-4 py-2">
            <span className="font-semibold">Acme WBS</span>
            <nav className="flex gap-3 text-sm">
              <Link href="/" className="hover:underline" data-testid="nav-home">Home</Link>
              <Link href="/wbs" className="hover:underline" data-testid="nav-wbs">WBS</Link>
              <Link href="/reports" className="hover:underline" data-testid="nav-reports">Reports</Link>
            </nav>
            <div className="ml-auto">
              <ThemeToggle />
            </div>
          </header>
          <main>{children}</main>
        </ThemeProvider>
      </body>
    </html>
  );
}
