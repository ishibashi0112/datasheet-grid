import { SiteProvider } from '@/components/site-provider';
import './global.css';
import { Inter } from 'next/font/google';
import type { Metadata } from 'next';
import { rootMetadata } from '@/lib/seo';

// 追加(SEO): metadataBase・ページ名の型(「… | SpreadsheetGrid」)・共有のカードの既定・Search Console の確認用タグ。
export const metadata: Metadata = rootMetadata;

const inter = Inter({
  subsets: ['latin'],
});

export default function Layout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="ja" className={inter.className} suppressHydrationWarning>
      <body className="flex flex-col min-h-screen">
        <SiteProvider>{children}</SiteProvider>
      </body>
    </html>
  );
}
