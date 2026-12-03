import type { Metadata } from 'next';
import { appName, gitConfig, siteUrl } from './shared';

// 追加(SEO): サイト全体で共通のメタ情報。
// Next.js のメタデータは openGraph などの項目ごとに上書きされる(ページで openGraph を書くとレイアウトの openGraph は
// まるごと捨てられる)ので、ページで openGraph を書くときは siteOpenGraph を広げてから足す。

/** トップページの検索結果に出す名前。「React / Solid」「データグリッド」「Excel」を入れて、何のサイトか分かるようにする。 */
export const homeTitle = `${appName} — React / Solid の Excel ライクなデータグリッド(MIT)`;

/** トップページの共有(X / Slack / Zenn のカード)に出す名前。こちらは打ち出しの言葉。 */
export const homeShareTitle = `${appName} — 有料グリッドの機能を、MIT で。`;

export const siteDescription =
  'サーバーサイド行モデル・行グルーピングと集計・ツリーデータ・Master/Detail・範囲選択とコピペを MIT で。IME に強い Excel ライクな編集と 100 万行の仮想化。React 18.3 / 19 と Solid 2.0 向けのデータグリッド。';

export const siteOpenGraph = {
  siteName: appName,
  locale: 'ja_JP',
  type: 'website',
} satisfies NonNullable<Metadata['openGraph']>;

/** Search Console の確認用の文字列(HTML タグの content)。Vercel の環境変数で渡すか、ここへ直接書く。 */
const googleSiteVerification = process.env.GOOGLE_SITE_VERIFICATION || undefined;

export const rootMetadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: homeTitle, template: `%s | ${appName}` },
  description: siteDescription,
  applicationName: appName,
  openGraph: siteOpenGraph,
  twitter: { card: 'summary_large_image' },
  ...(googleSiteVerification ? { verification: { google: googleSiteVerification } } : {}),
};

/**
 * ドキュメントのページの検索結果に出す名前。React / Solid の「はじめる」は同じ名前のページ(インストール ほか)があるので、
 * どちらの版かを足して見分けられるようにする(ページの見出しは変えない)。
 */
export function docsPageTitle(slugs: string[], title: string): string {
  if (slugs[0] === 'react' && !title.includes('React')) return `${title}(React 版)`;
  if (slugs[0] === 'solid' && !title.includes('Solid')) return `${title}(Solid 版)`;
  return title;
}

/** トップページに置く構造化データ。WebSite はサイト名(検索結果の「Vercel」の代わり)、SoftwareSourceCode はライブラリの情報。 */
export const homeJsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      '@id': `${siteUrl}/#website`,
      name: appName,
      alternateName: ['spreadsheet-grid', '@ishibashi0112/spreadsheet-grid'],
      url: `${siteUrl}/`,
      inLanguage: 'ja',
    },
    {
      '@type': 'SoftwareSourceCode',
      name: appName,
      description: siteDescription,
      url: `${siteUrl}/`,
      codeRepository: `https://github.com/${gitConfig.user}/${gitConfig.repo}`,
      programmingLanguage: 'TypeScript',
      runtimePlatform: ['React', 'SolidJS'],
      license: 'https://opensource.org/licenses/MIT',
      isAccessibleForFree: true,
    },
  ],
};