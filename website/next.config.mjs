import { createMDX } from 'fumadocs-mdx/next';

const withMDX = createMDX();

// 変更(Solid を対等に): 「はじめる」のページを React / Solid ごとに分けたので、前の URL を新しい URL へ転送する
//   (npm の README・同梱の Skill・CHANGELOG が前の URL を指している)。末尾に .md を付けた Markdown の URL も同じ。
const MOVED = [
  ['/docs/installation', '/docs/react/installation'],
  ['/docs/quick-start', '/docs/react/quick-start'],
  ['/docs/guides/nextjs', '/docs/react/nextjs'],
  ['/docs/solid', '/docs/solid/installation'],
  ['/docs/react', '/docs/react/installation'],
];

// 追加(URL の移転): サイトの URL をライブラリ名に揃えて spreadsheet-grid.vercel.app へ移した(2026-12-09)。
//   前の URL(datasheet-grid.vercel.app)で来たときは、同じパスとクエリのまま新しい URL へ恒久的に転送する
//   (npm の README・同梱の Skill・CHANGELOG・Zenn の記事・検索結果が前の URL を指している)。
//   前のドメインは Vercel のプロジェクトの Domains から外さない(外すとこの転送まで届かない)。プレビューの URL は対象外。
const PREVIOUS_HOST = 'datasheet-grid.vercel.app';
const SITE_ORIGIN = 'https://spreadsheet-grid.vercel.app';

/** @type {import('next').NextConfig} */
const config = {
  reactStrictMode: true,
  async redirects() {
    return [
      {
        source: '/:path*',
        has: [{ type: 'host', value: PREVIOUS_HOST }],
        destination: `${SITE_ORIGIN}/:path*`,
        permanent: true,
      },
      ...MOVED.flatMap(([source, destination]) => [
        { source, destination, permanent: true },
        { source: `${source}.md`, destination: `${destination}.md`, permanent: true },
      ]),
    ];
  },
};

export default withMDX(config);
