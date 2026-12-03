import type { MetadataRoute } from 'next';
import { source } from '@/lib/source';
import { siteUrl } from '@/lib/shared';

// 追加(SEO): Google などに渡すページの一覧(/sitemap.xml)。ドキュメントのページはすべて、ほかはトップ・プレイグラウンド・テーマビルダー。
//   デザインシステムのデモの iframe(/ds-frame/…)は noindex なので入れない。
export default function sitemap(): MetadataRoute.Sitemap {
  const url = (path: string) => new URL(path, siteUrl).toString();
  return [
    { url: url('/') },
    ...source.getPages().map((page) => ({ url: url(page.url) })),
    { url: url('/playground') },
    { url: url('/theme-builder') },
  ];
}