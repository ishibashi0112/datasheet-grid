import type { MetadataRoute } from 'next';
import { isTranslated, source } from '@/lib/source';
import { siteUrl } from '@/lib/shared';
import { withLang } from '@/lib/i18n';
import { TRANSLATED_APP_PAGES } from '@/lib/translated-pages';

// 追加(SEO): Google などに渡すページの一覧(/sitemap.xml)。ドキュメントのページはすべて、ほかはトップ・プレイグラウンド・テーマビルダー。
//   デザインシステムのデモの iframe(/ds-frame/…)は noindex なので入れない。
// 変更(英語版): 英語のあるページは日本語と英語の両方を入れ、互いを対(hreflang)として書く。英語の URL で日本語を出している
//   だけのページは noindex なので入れない。
export default function sitemap(): MetadataRoute.Sitemap {
  const url = (path: string) => new URL(path, siteUrl).toString();
  const entries = (path: string, hasEnglish: boolean): MetadataRoute.Sitemap => {
    if (!hasEnglish) return [{ url: url(path) }];
    const alternates = { languages: { ja: url(path), en: url(withLang('en', path)), 'x-default': url(path) } };
    return [
      { url: url(path), alternates },
      { url: url(withLang('en', path)), alternates },
    ];
  };
  return [
    ...entries('/', TRANSLATED_APP_PAGES.home),
    ...source.getPages('ja').flatMap((page) => {
      const english = source.getPage(page.slugs, 'en');
      return entries(page.url, english !== undefined && isTranslated(english));
    }),
    ...entries('/playground', TRANSLATED_APP_PAGES.playground),
    ...entries('/theme-builder', TRANSLATED_APP_PAGES.themeBuilder),
  ];
}
