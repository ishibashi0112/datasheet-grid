import type { Metadata } from 'next';
import '@ishibashi0112/spreadsheet-grid/style.css';
import './globals.css';

export const metadata: Metadata = {
  title: '在庫アシスタント',
  description: '在庫の表を AI に探させる・直させる',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="ja" className="h-full antialiased">
      <body className="h-full">{children}</body>
    </html>
  );
}
