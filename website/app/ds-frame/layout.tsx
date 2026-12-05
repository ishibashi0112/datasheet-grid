import { SiteProvider } from '@/components/site-provider';
import '../global.css';
import { Inter } from 'next/font/google';
import type { Metadata } from 'next';
import { rootMetadata } from '@/lib/seo';

// デザインシステムのデモ(guides/design-systems)の iframe の中身のレイアウト。ページは app/(ja) と app/en の 2 つの木に
// 分かれ、それぞれが <html lang> を出す一番上のレイアウトを持つので、どちらにも入らないこのページにも要る(2026-12-05 英語版)。
export const metadata: Metadata = rootMetadata('ja');

const inter = Inter({
  subsets: ['latin'],
});

export default function Layout({ children }: LayoutProps<'/ds-frame'>) {
  return (
    <html lang="ja" className={inter.className} suppressHydrationWarning>
      <body className="flex flex-col min-h-screen">
        <SiteProvider lang="ja">{children}</SiteProvider>
      </body>
    </html>
  );
}