import type { ReactNode } from 'react';
import { DocsLayoutFor } from '@/components/pages/docs-layout';

export default function Layout({ children }: { children: ReactNode }) {
  return <DocsLayoutFor lang="ja">{children}</DocsLayoutFor>;
}