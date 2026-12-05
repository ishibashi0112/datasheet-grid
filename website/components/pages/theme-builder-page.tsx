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
      'ブランドカラー 1 色から SpreadsheetGrid のライトとダークの配色を作り、実物のグリッドで確かめて CSS 変数として書き出すテーマビルダー。読みにくい組み合わせは自動で直します。状態は URL で共有できます。',
      'Make light and dark SpreadsheetGrid palettes from one brand color, check them on real grids and export them as CSS variables. Hard-to-read pairs are fixed automatically. Share the state with a URL.',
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
