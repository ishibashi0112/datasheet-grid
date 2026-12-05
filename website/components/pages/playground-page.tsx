import type { Metadata } from 'next';
import { HomeLayout } from 'fumadocs-ui/layouts/home';
import { baseOptions } from '@/lib/layout.shared';
import { Playground } from '@/components/playground/playground';
import { pick, type Lang } from '@/lib/i18n';
import { languageAlternates } from '@/lib/seo';
import { TRANSLATED_APP_PAGES } from '@/lib/translated-pages';
import { UntranslatedNotice } from '@/components/untranslated-notice';

export function playgroundMetadata(lang: Lang): Metadata {
  const translated = lang === 'ja' || TRANSLATED_APP_PAGES.playground;
  return {
    title: pick(lang, 'プレイグラウンド', 'Playground'),
    description: pick(
      lang,
      'SpreadsheetGrid の主要 props をその場で切り替えて挙動を試せるプレイグラウンド。設定を再現する JSX スニペット付き。',
      'Try the main SpreadsheetGrid props live and see how the grid behaves. Comes with a JSX snippet that reproduces your settings.',
    ),
    alternates: languageAlternates('/playground', lang, TRANSLATED_APP_PAGES.playground),
    ...(translated ? {} : { robots: { index: false, follow: true } }),
  };
}

export function PlaygroundPage({ lang }: { lang: Lang }) {
  return (
    <HomeLayout {...baseOptions(lang)}>
      {lang === 'en' && !TRANSLATED_APP_PAGES.playground ? <UntranslatedNotice what="The playground" /> : null}
      <Playground />
    </HomeLayout>
  );
}
