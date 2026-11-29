import type { Metadata } from 'next';
import './globals.css';
import { ThemeProvider } from '@/components/theme-provider';
import { ThemeToggle } from '@/components/theme-toggle';
import { Nav } from '@/components/nav';

export const metadata: Metadata = {
  title: '社内管理画面',
  description: '社員・勤怠の管理',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ja" suppressHydrationWarning>
      <body className="min-h-screen antialiased">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          <header className="flex h-14 items-center justify-between border-b px-4">
            <div className="flex items-center gap-4">
              <span className="font-semibold">社内管理</span>
              <Nav />
            </div>
            <ThemeToggle />
          </header>
          <main className="p-4">{children}</main>
        </ThemeProvider>
      </body>
    </html>
  );
}
