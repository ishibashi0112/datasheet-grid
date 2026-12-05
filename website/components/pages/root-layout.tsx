import type { ReactNode } from 'react';
import { Inter } from 'next/font/google';
import { SiteProvider } from '@/components/site-provider';
import type { Lang } from '@/lib/i18n';

// 一番上のレイアウトの中身(2026-12-05 英語版)。日本語のページは app/(ja)/、英語のページは app/en/ の下にあり、
// <html lang> を言語ごとにするため、それぞれが自分の一番上のレイアウトを持つ(app/layout.tsx は無い)。
//   日本語を /ja/… に置いて proxy で書き換える形は、前もって作ったページの URL(/ja/…)とブラウザの URL(/docs/…)が
//   食い違い、fumadocs の部品(前後のページ など)のハイドレーションがずれたので採らなかった。
// 追加(SEO): metadataBase・ページ名の型(「… | SpreadsheetGrid」)・共有のカードの既定・Search Console の確認用タグは
//   各レイアウトの metadata(lib/seo の rootMetadata)。

const inter = Inter({
  subsets: ['latin'],
});

export function RootLayoutFor({ lang, children }: { lang: Lang; children: ReactNode }) {
  return (
    <html lang={lang} className={inter.className} suppressHydrationWarning>
      <body className="flex flex-col min-h-screen">
        <SiteProvider lang={lang}>{children}</SiteProvider>
      </body>
    </html>
  );
}
