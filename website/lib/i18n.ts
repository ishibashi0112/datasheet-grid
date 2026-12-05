// サイトの言語(2026-12-05 英語版)。日本語が既定で今までの URL のまま(/docs/…。ページは app/(ja))、英語は頭に /en を
// 付ける(/en/docs/…。ページは app/en)。ブラウザの言語で勝手に飛ばさない(Google の巡回は言語を指定せずに来るため。
// 代わりに hreflang と英語の案内の帯)。英語の無いドキュメントのページは日本語のページを出す(fallback)。
// hideLocale は fumadocs の loader がページの URL を作るのに使う(日本語は頭を付けない)。proxy の言語の書き換えは使わない。
// サーバーとクライアントの両方から使う(fumadocs-core/i18n は React に依存しない)。
import { defineI18n } from 'fumadocs-core/i18n';

export const i18n = defineI18n({
  defaultLanguage: 'ja',
  languages: ['ja', 'en'],
  hideLocale: 'default-locale',
  // content/docs/foo.mdx が日本語、content/docs/foo.en.mdx が英語(meta.json / meta.en.json も同じ)。
  parser: 'dot',
});

export type Lang = (typeof i18n.languages)[number];

export const LANGS: readonly Lang[] = i18n.languages;

export const DEFAULT_LANG: Lang = 'ja';

export function isLang(value: unknown): value is Lang {
  return typeof value === 'string' && (LANGS as readonly string[]).includes(value);
}

/** ページの見えている URL(/docs/… か /en/docs/…)から言語を決める。 */
export function langOfPath(pathname: string): Lang {
  return pathname === '/en' || pathname.startsWith('/en/') ? 'en' : 'ja';
}

/** URL から言語の頭(/en)を外す。日本語の URL はそのまま。 */
export function stripLang(pathname: string): string {
  if (pathname === '/en') return '/';
  if (pathname.startsWith('/en/')) return pathname.slice('/en'.length);
  return pathname;
}

// 言語の外の URL(API・共有の画像・Markdown の中身・デザインシステムの iframe・Next.js の中身)。proxy.ts の matcher と同じ。
const OUTSIDE_LANG = ['/api/', '/og/', '/llms.mdx/', '/ds-frame/', '/_next/', '/_vercel/'];

/** サイトの中の URL(/docs/… など、言語の頭の無い形)をその言語の URL にする。外のリンクやページ内のリンクはそのまま。 */
export function withLang(lang: Lang, href: string): string {
  if (lang === DEFAULT_LANG || !href.startsWith('/') || href.startsWith('//')) return href;
  if (OUTSIDE_LANG.some((prefix) => href.startsWith(prefix))) return href;
  if (href === '/en' || href.startsWith('/en/') || href.startsWith('/en#') || href.startsWith('/en?')) return href;
  if (href === '/') return '/en';
  return `/en${href}`;
}

/** 日本語と英語の対から、その言語のほうを選ぶ(部品の短い文言に使う)。 */
export function pick<T>(lang: Lang, ja: T, en: T): T {
  return lang === 'en' ? en : ja;
}