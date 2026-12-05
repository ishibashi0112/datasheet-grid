import { HomeLayout } from 'fumadocs-ui/layouts/home';
import { DefaultNotFound } from 'fumadocs-ui/layouts/home/not-found';
import { baseOptions } from '@/lib/layout.shared';
import type { Lang } from '@/lib/i18n';

// 404(2026-12-05 英語版から言語ごと。日本語は app/(ja)/not-found.tsx、英語は app/en/not-found.tsx)。
export function NotFoundFor({ lang }: { lang: Lang }) {
  return (
    <HomeLayout {...baseOptions(lang)}>
      <DefaultNotFound />
    </HomeLayout>
  );
}