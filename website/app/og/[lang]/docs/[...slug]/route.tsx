import { getPageImage, pageLang, source } from '@/lib/source';
import { notFound } from 'next/navigation';
import { ImageResponse } from 'next/og';
import { generate as DefaultImage } from 'fumadocs-ui/og';
import { appName } from '@/lib/shared';
import { docsPageTitle } from '@/lib/seo';

export const revalidate = false;

// 追加(SEO): 共有のカードの色とアイコンをサイトにそろえる(app/icon.svg と同じ絵)。
function SiteIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="56" height="56" viewBox="0 0 64 64">
      <rect width="64" height="64" rx="14" fill="#059669" />
      <rect x="11" y="13" width="42" height="38" rx="4" fill="#ffffff" />
      <path d="M15 13h34a4 4 0 0 1 4 4v7H11v-7a4 4 0 0 1 4-4z" fill="#a7f3d0" />
      <path d="M11 24h42M11 33h42M11 42h42M25 13v38M39 13v38" stroke="#059669" strokeWidth="2" />
      <rect x="25" y="33" width="14" height="9" fill="none" stroke="#065f46" strokeWidth="3" />
    </svg>
  );
}

export async function GET(_req: Request, { params }: RouteContext<'/og/[lang]/docs/[...slug]'>) {
  const { lang, slug } = await params;
  const page = source.getPage(slug.slice(0, -1), lang);
  if (!page) notFound();

  return new ImageResponse(
    <DefaultImage
      title={docsPageTitle(page.slugs, page.data.title, pageLang(page))}
      description={page.data.description}
      site={appName}
      primaryColor="rgba(52,211,153,0.35)"
      primaryTextColor="#34d399"
      icon={<SiteIcon />}
    />,
    {
      width: 1200,
      height: 630,
    },
  );
}

export function generateStaticParams() {
  return source.getPages().map((page) => ({
    lang: page.locale,
    slug: getPageImage(page).segments,
  }));
}
