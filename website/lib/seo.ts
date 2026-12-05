import type { Metadata } from 'next';
import { appName, gitConfig, siteUrl } from './shared';
import { LANGS, withLang, type Lang } from './i18n';

// 追加(SEO): サイト全体で共通のメタ情報。
// Next.js のメタデータは openGraph などの項目ごとに上書きされる(ページで openGraph を書くとレイアウトの openGraph は
// まるごと捨てられる)ので、ページで openGraph を書くときは siteOpenGraph を広げてから足す。

/** トップページの検索結果に出す名前。「React / Solid」「データグリッド」「Excel」を入れて、何のサイトか分かるようにする。 */
export const homeTitle: Record<Lang, string> = {
  ja: `${appName} — React / Solid の Excel ライクなデータグリッド(MIT)`,
  en: `${appName} — Excel-like data grid for React and Solid (MIT)`,
};

/** トップページの共有(X / Slack / Zenn のカード)に出す名前。こちらは打ち出しの言葉。 */
export const homeShareTitle: Record<Lang, string> = {
  ja: `${appName} — 有料グリッドの機能を、MIT で。`,
  en: `${appName} — Enterprise grid features, under MIT.`,
};

export const siteDescription: Record<Lang, string> = {
  ja: 'サーバーサイド行モデル・行グルーピングと集計・ツリーデータ・Master/Detail・範囲選択とコピペを MIT で。IME に強い Excel ライクな編集と 100 万行の仮想化。React 18.3 / 19 と Solid 2.0 向けのデータグリッド。',
  en: 'Server-side row model, row grouping and aggregation, tree data, master/detail, range selection and copy & paste, all under MIT. Excel-like, IME-friendly editing and virtualization for a million rows. A data grid for React 18.3 / 19 and Solid 2.0.',
};

const OG_LOCALE: Record<Lang, string> = { ja: 'ja_JP', en: 'en_US' };

/** トップページを共有したときのカードの画像(app/og/home/[image]/route.tsx)。 */
export function homeImage(lang: Lang) {
  return { url: `/og/home/${lang}.png`, width: 1200, height: 630, alt: homeShareTitle[lang] };
}

export function siteOpenGraph(lang: Lang) {
  return {
    siteName: appName,
    locale: OG_LOCALE[lang],
    alternateLocale: LANGS.filter((other) => other !== lang).map((other) => OG_LOCALE[other]),
    type: 'website',
  } satisfies NonNullable<Metadata['openGraph']>;
}

/**
 * 日本語と英語の対のページを Google に伝える印(hreflang)。path は言語の頭の無い形(/docs/… など)。
 * 英語の無いページ(日本語を出しているだけ)は対にしない(hasEnglish: false)。x-default は日本語(既定の言語)。
 */
export function languageAlternates(path: string, lang: Lang, hasEnglish = true): NonNullable<Metadata['alternates']> {
  const canonical = withLang(lang, path);
  if (!hasEnglish) return { canonical };
  return {
    canonical,
    languages: { ja: path, en: withLang('en', path), 'x-default': path },
  };
}

/** Search Console の確認用の文字列(HTML タグの content)。Vercel の環境変数で渡すか、ここへ直接書く。 */
const googleSiteVerification = process.env.GOOGLE_SITE_VERIFICATION || undefined;

export function rootMetadata(lang: Lang): Metadata {
  return {
    metadataBase: new URL(siteUrl),
    title: { default: homeTitle[lang], template: `%s | ${appName}` },
    description: siteDescription[lang],
    applicationName: appName,
    openGraph: siteOpenGraph(lang),
    twitter: { card: 'summary_large_image' },
    ...(googleSiteVerification ? { verification: { google: googleSiteVerification } } : {}),
  };
}

/**
 * ドキュメントのページの検索結果に出す名前。React / Solid の「はじめる」は同じ名前のページ(インストール ほか)があるので、
 * どちらの版かを足して見分けられるようにする(ページの見出しは変えない)。
 */
export function docsPageTitle(slugs: string[], title: string, lang: Lang = 'ja'): string {
  if (slugs[0] === 'react' && !title.includes('React')) return lang === 'en' ? `${title} (React)` : `${title}(React 版)`;
  if (slugs[0] === 'solid' && !title.includes('Solid')) return lang === 'en' ? `${title} (Solid)` : `${title}(Solid 版)`;
  return title;
}

/** トップページに置く構造化データ。WebSite はサイト名(検索結果の「Vercel」の代わり)、SoftwareSourceCode はライブラリの情報。 */
export function homeJsonLd(lang: Lang) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${siteUrl}/#website`,
        name: appName,
        alternateName: ['spreadsheet-grid', '@ishibashi0112/spreadsheet-grid'],
        url: `${siteUrl}/`,
        inLanguage: ['ja', 'en'],
      },
      {
        '@type': 'SoftwareSourceCode',
        name: appName,
        description: siteDescription[lang],
        url: `${siteUrl}${withLang(lang, '/')}`,
        codeRepository: `https://github.com/${gitConfig.user}/${gitConfig.repo}`,
        programmingLanguage: 'TypeScript',
        runtimePlatform: ['React', 'SolidJS'],
        license: 'https://opensource.org/licenses/MIT',
        isAccessibleForFree: true,
      },
    ],
  };
}