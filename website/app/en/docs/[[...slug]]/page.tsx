import type { Metadata } from 'next';
import { DocsPageFor, docsMetadata, docsStaticParams } from '@/components/pages/docs-page';

export default async function Page(props: PageProps<'/en/docs/[[...slug]]'>) {
  const { slug } = await props.params;
  return <DocsPageFor lang="en" slug={slug} />;
}

export function generateStaticParams() {
  return docsStaticParams('en');
}

export async function generateMetadata(props: PageProps<'/en/docs/[[...slug]]'>): Promise<Metadata> {
  const { slug } = await props.params;
  return docsMetadata('en', slug);
}