import type { Metadata } from 'next';
import { HomeLayout } from 'fumadocs-ui/layouts/home';
import { baseOptions } from '@/lib/layout.shared';
import { ThemeBuilderLoader } from '@/components/theme-builder/theme-builder-loader';
import { pick, type Lang } from '@/lib/i18n';
import { languageAlternates } from '@/lib/seo';
import { TRANSLATED_APP_PAGES } from '@/lib/translated-pages';
import { UntranslatedNotice } from '@/components/untranslated-notice';

export function themeBuilderMetadata(lang: Lang): Metadata {
  const translated = lang === 'ja' || TRANSLATED_APP_PAGES.themeBuilder;
  return {
    title: pick(lang, 'テーマビルダー', 'Theme builder'),
    description: pick(
      lang,
      'SpreadsheetGrid のデザイントークン(アクセント / 背景 / 罫線 / 角丸 / 密度 / 文字サイズ)を実物のグリッドで調整し、CSS 変数として書き出すテーマビルダー。状態は URL で共有できます。',
      'Tune the SpreadsheetGrid design tokens (accent, background, borders, radius, density, font size) on a real grid and export them as CSS variables. Share the state with a URL.',
    ),
    // 共有の URL(?…)は同じページなので、正規の URL はクエリなし。
    alternates: languageAlternates('/theme-builder', lang, TRANSLATED_APP_PAGES.themeBuilder),
    ...(translated ? {} : { robots: { index: false, follow: true } }),
  };
}

export function ThemeBuilderPage({ lang }: { lang: Lang }) {
  return (
    <HomeLayout {...baseOptions(lang)}>
      {lang === 'en' && !TRANSLATED_APP_PAGES.themeBuilder ? <UntranslatedNotice what="The theme builder" /> : null}
      <ThemeBuilderLoader />
    </HomeLayout>
  );
}
