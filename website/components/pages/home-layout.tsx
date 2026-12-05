import type { ReactNode } from 'react';
import { HomeLayout } from 'fumadocs-ui/layouts/home';
import { baseOptions } from '@/lib/layout.shared';
import type { Lang } from '@/lib/i18n';

export function HomeLayoutFor({ lang, children }: { lang: Lang; children: ReactNode }) {
  return <HomeLayout {...baseOptions(lang)}>{children}</HomeLayout>;
}
