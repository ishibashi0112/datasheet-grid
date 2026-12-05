import type { ReactNode } from 'react';
import { HomeLayoutFor } from '@/components/pages/home-layout';

export default function Layout({ children }: { children: ReactNode }) {
  return <HomeLayoutFor lang="en">{children}</HomeLayoutFor>;
}