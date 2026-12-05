import type { ReactNode } from 'react';
import type { Metadata } from 'next';
import '../global.css';
import { RootLayoutFor } from '@/components/pages/root-layout';
import { rootMetadata } from '@/lib/seo';

// 日本語のページの一番上のレイアウト(中身は components/pages/root-layout.tsx)。
export const metadata: Metadata = rootMetadata('ja');

export default function Layout({ children }: { children: ReactNode }) {
  return <RootLayoutFor lang="ja">{children}</RootLayoutFor>;
}