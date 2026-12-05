import { docs } from 'collections/server';
import { loader } from 'fumadocs-core/source';
import { lucideIconsPlugin } from 'fumadocs-core/source/lucide-icons';
import { docsContentRoute, docsImageRoute, docsRoute } from './shared';
import { i18n, isLang, type Lang } from './i18n';

// See https://fumadocs.dev/docs/headless/source-api for more info
// 変更(英語版): 日本語(foo.mdx)と英語(foo.en.mdx)。英語の無いページは英語の URL でも日本語のページを出す。
export const source = loader({
  baseUrl: docsRoute,
  i18n,
  source: docs.toFumadocsSource(),
  plugins: [lucideIconsPlugin()],
});

export type DocsPage = (typeof source)['$inferPage'];

export function pageLang(page: DocsPage): Lang {
  return isLang(page.locale) ? page.locale : 'ja';
}

/**
 * そのページの言語で書いた中身があるか。英語の URL で日本語のページを出している(英語が無い)ときは false。
 * fumadocs は英語の無いページに日本語のページの中身をそのまま使うので、日本語のページと中身が同じかで見分ける。
 */
export function isTranslated(page: DocsPage): boolean {
  const lang = pageLang(page);
  if (lang === i18n.defaultLanguage) return true;
  const original = source.getPage(page.slugs, i18n.defaultLanguage);
  return original === undefined || original.data !== page.data;
}

/** リポジトリの中のファイルの場所(GitHub で開く用)。英語は foo.en.mdx。 */
export function pageSourcePath(page: DocsPage): string {
  if (pageLang(page) === 'en' && isTranslated(page)) return page.path.replace(/\.mdx$/, '.en.mdx');
  return page.path;
}

export function getPageImage(page: DocsPage) {
  const segments = [...page.slugs, 'image.png'];

  return {
    segments,
    url: `${docsImageRoute}/${pageLang(page)}${docsRoute}/${segments.join('/')}`,
  };
}

export function getPageMarkdownUrl(page: DocsPage) {
  const segments = [...page.slugs, 'content.md'];

  return {
    segments,
    url: `${docsContentRoute}/${pageLang(page)}${docsRoute}/${segments.join('/')}`,
  };
}

// API リファレンスの先頭の注記(components/api-framework-note.tsx)は、Markdown では文に置き換える
const API_FRAMEWORK_NOTE_TEXT: Record<Lang, string> = {
  ja: '> このリファレンスは React 版(`@ishibashi0112/spreadsheet-grid`)と Solid 版(`@ishibashi0112/spreadsheet-grid-solid`)で共通です。例のコードは React の書き方です。Solid 版での読み替え(`useState` → `createSignal`、`ref` オブジェクト → `let grid!` と `ref={grid}`、`/lite` は本体の入口 など)は Solid 版の npm に同梱の `API_REFERENCE.md` の先頭と [Solid で気をつけること](/docs/solid/notes.md) にあります。',
  en: '> This reference covers both the React version (`@ishibashi0112/spreadsheet-grid`) and the Solid version (`@ishibashi0112/spreadsheet-grid-solid`). The example code is written for React. How to read it for Solid (`useState` → `createSignal`, a `ref` object → `let grid!` and `ref={grid}`, `/lite` lives in the main entry, and so on) is at the top of the `API_REFERENCE.md` bundled with the Solid package and in [Notes for Solid](/en/docs/solid/notes.md).',
};

export async function getLLMText(page: DocsPage) {
  const processed = (await page.data.getText('processed')).replace('<ApiFrameworkNote />', API_FRAMEWORK_NOTE_TEXT[pageLang(page)]);

  return `# ${page.data.title} (${page.url})

${processed}`;
}
