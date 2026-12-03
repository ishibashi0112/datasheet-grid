import type { MetadataRoute } from 'next';
import { siteUrl } from '@/lib/shared';

// 追加(SEO): /robots.txt。デモ用の API(/api/…)だけ巡回しない。サイトマップの場所も伝える。
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/api/'] },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}