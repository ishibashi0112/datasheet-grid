import type { Metadata } from 'next';
import { DocsPageFor, docsMetadata, docsStaticParams } from '@/components/pages/docs-page';

export default async function Page(props: PageProps<'/docs/[[...slug]]'>) {
  const { slug } = await props.params;
  return <DocsPageFor lang="ja" slug={slug} />;
}

export function generateStaticParams() {
  return docsStaticParams('ja');
}

export async function generateMetadata(props: PageProps<'/docs/[[...slug]]'>): Promise<Metadata> {
  const { slug } = await props.params;
  return docsMetadata('ja', slug);
}