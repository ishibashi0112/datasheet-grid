export const appName = 'SpreadsheetGrid';
// 追加(SEO): 本番の URL。metadataBase・canonical・sitemap・robots・構造化データの絶対 URL の元。
export const siteUrl = 'https://spreadsheet-grid.vercel.app';
export const docsRoute = '/docs';
// 変更(英語版): 共有の画像は /og/<言語>/docs/…/image.png、Markdown の中身は /llms.mdx/<言語>/docs/…/content.md
//   (lib/source.ts の getPageImage / getPageMarkdownUrl が言語と docsRoute を足す)。
export const docsImageRoute = '/og';
export const docsContentRoute = '/llms.mdx';

export const gitConfig = {
  user: 'ishibashi0112',
  repo: 'spreadsheet-grid',
  branch: 'main',
};