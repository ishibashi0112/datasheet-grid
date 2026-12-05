import { getLLMText, getPageMarkdownUrl, source } from '@/lib/source';
import { notFound } from 'next/navigation';

export const revalidate = false;

export async function GET(_req: Request, { params }: RouteContext<'/llms.mdx/[lang]/docs/[[...slug]]'>) {
  const { lang, slug } = await params;
  const page = source.getPage(slug?.slice(0, -1), lang);
  if (!page) notFound();

  return new Response(await getLLMText(page), {
    headers: {
      'Content-Type': 'text/markdown',
      // 追加(SEO): AI 向けの Markdown 版(`/docs/….md`)は HTML のページと中身が同じなので、検索結果には HTML のページだけを出す。
      'X-Robots-Tag': 'noindex',
    },
  });
}

export function generateStaticParams() {
  return source.getPages().map((page) => ({
    lang: page.locale,
    slug: getPageMarkdownUrl(page).segments,
  }));
}
