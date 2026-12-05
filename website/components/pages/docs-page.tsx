import { getPageImage, getPageMarkdownUrl, isTranslated, pageLang, pageSourcePath, source } from '@/lib/source';
import {
  DocsBody,
  DocsDescription,
  DocsPage,
  DocsTitle,
  MarkdownCopyButton,
  ViewOptionsPopover,
} from 'fumadocs-ui/layouts/docs/page';
import { Callout } from 'fumadocs-ui/components/callout';
import { notFound } from 'next/navigation';
import { getMDXComponents } from '@/components/mdx';
import type { Metadata } from 'next';
import { createRelativeLink } from 'fumadocs-ui/mdx';
import { gitConfig } from '@/lib/shared';
import { docsPageTitle, languageAlternates, siteOpenGraph } from '@/lib/seo';
import { stripLang, type Lang } from '@/lib/i18n';
import { createLocalizedLink } from '@/components/localized-link';

// ドキュメントのページ(2026-12-05 英語版から言語ごと。日本語は app/(ja)/docs、英語は app/en/docs が呼ぶ)。
export function DocsPageFor({ lang: requested, slug }: { lang: Lang; slug: string[] | undefined }) {
  const page = source.getPage(slug, requested);
  if (!page) notFound();

  const MDX = page.data.body;
  const markdownUrl = getPageMarkdownUrl(page).url;
  const lang = pageLang(page);
  const translated = isTranslated(page);

  return (
    <DocsPage toc={page.data.toc} full={page.data.full}>
      <DocsTitle>{page.data.title}</DocsTitle>
      <DocsDescription className="mb-0">{page.data.description}</DocsDescription>
      <div className="flex flex-row gap-2 items-center border-b pb-6">
        <MarkdownCopyButton markdownUrl={markdownUrl} />
        <ViewOptionsPopover
          markdownUrl={markdownUrl}
          githubUrl={`https://github.com/${gitConfig.user}/${gitConfig.repo}/blob/${gitConfig.branch}/website/content/docs/${pageSourcePath(page)}`}
        />
      </div>
      {/* 追加(英語版): 英語の無いページは英語の URL でも日本語のページを出し、そのことを先に断る */}
      {translated ? null : (
        <Callout title="This page has not been translated into English yet" type="info">
          It is shown in Japanese below. The code examples and the API names are the same in both languages. Its{' '}
          <a href={`${stripLang(page.url)}.md`}>Markdown version</a> is handy if you want an AI assistant to translate it.
        </Callout>
      )}
      <DocsBody lang={translated ? undefined : 'ja'}>
        <MDX
          components={getMDXComponents({
            // this allows you to link to other pages with relative file paths
            // 変更(英語版): 英語のページ(と英語の URL で出す日本語のページ)の /docs/… へのリンクは /en/docs/… へ
            a: createLocalizedLink(createRelativeLink(source, page), lang),
          })}
        />
      </DocsBody>
    </DocsPage>
  );
}

export function docsStaticParams(lang: Lang) {
  return source.getPages(lang).map((page) => ({ slug: page.slugs }));
}

export function docsMetadata(requested: Lang, slug: string[] | undefined): Metadata {
  const page = source.getPage(slug, requested);
  if (!page) notFound();

  // 変更(SEO): React / Solid の同じ名前のページを見分ける名前・正規の URL(`.md` の URL やプレビューと重ならないように)・
  //   共有のカードのサイト名(ページで openGraph を書くとレイアウトの openGraph が消えるので広げてから足す)。
  // 変更(英語版): 日本語と英語の対(hreflang)。英語の無いページの英語の URL は日本語の写しなので検索に出さない。
  const lang = pageLang(page);
  const translated = isTranslated(page);
  const english = lang === 'en' ? page : source.getPage(page.slugs, 'en');
  const hasEnglish = english !== undefined && isTranslated(english);
  const title = docsPageTitle(page.slugs, page.data.title, lang);
  return {
    title,
    description: page.data.description,
    alternates: languageAlternates(stripLang(page.url), lang, hasEnglish),
    ...(translated ? {} : { robots: { index: false, follow: true } }),
    openGraph: {
      ...siteOpenGraph(lang),
      type: 'article',
      title,
      description: page.data.description,
      url: page.url,
      images: getPageImage(page).url,
    },
  };
}
