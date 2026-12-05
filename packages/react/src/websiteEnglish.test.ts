// 追加(英語のドキュメントサイト 2026-12-05): ドキュメントサイトの英語のページ(website/content/docs/**/*.en.mdx)が
//   そろっているかを検査します。日本語のページ(X.mdx)を足したら、同じ PR で英語のページ(X.en.mdx)も書きます
//   (英語のページが無いと /en/… では日本語のページに「まだ英語になっていません」の案内を付けて出します)。
//   - UNTRANSLATED は英語にしていないページの一覧(英語にする PR で外す。英語のページがあるのに一覧に残っていても失敗)。
//   - meta.json(サイドバーの並び)には meta.en.json(英語の名前)を置き、並べるページは同じにする。
//   - 英語のページから日本語のページ(/docs/… / /playground / /theme-builder)へリンクしない(/en/… へ)。
import { describe, expect, it } from 'vitest';

const DOCS = '../../../website/content/docs/';

const pages = import.meta.glob<string>('../../../website/content/docs/**/*.mdx', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const metas = import.meta.glob<string>('../../../website/content/docs/**/meta*.json', {
  query: '?raw',
  import: 'default',
  eager: true,
});

// 英語にしていないページ(2 回目の PR でガイドを英語にする。2026-12-05 時点)
const UNTRANSLATED = new Set([
  'guides/accessibility',
  'guides/ai-agent',
  'guides/ai-filter',
  'guides/cell-events',
  'guides/change-tracking',
  'guides/column-drag',
  'guides/column-groups',
  'guides/conditional-format',
  'guides/customization',
  'guides/date-time-editors',
  'guides/design-systems',
  'guides/detail-row',
  'guides/dialogs',
  'guides/diff-view',
  'guides/editing',
  'guides/export',
  'guides/fill-handle',
  'guides/filter-sort',
  'guides/find',
  'guides/grouping',
  'guides/keyboard',
  'guides/label-rows',
  'guides/large-data',
  'guides/lite',
  'guides/localization',
  'guides/motion',
  'guides/multi-select',
  'guides/new-row',
  'guides/pinned-rows',
  'guides/range-decorations',
  'guides/rich-copy',
  'guides/row-drag',
  'guides/scroll-hint',
  'guides/select-search',
  'guides/selection-clipboard',
  'guides/sizing',
  'guides/ssrm',
  'guides/state',
  'guides/testing',
  'guides/theming',
  'guides/total-row',
  'guides/tree-data',
  'guides/troubleshooting',
  'guides/validation',
  'guides/value-labels',
]);

const relative = (path: string) => path.slice(path.indexOf(DOCS) + DOCS.length);
const jaSlugs = Object.keys(pages)
  .map(relative)
  .filter((p) => !p.endsWith('.en.mdx'))
  .map((p) => p.replace(/\.mdx$/, ''));
const enSlugs = new Set(
  Object.keys(pages)
    .map(relative)
    .filter((p) => p.endsWith('.en.mdx'))
    .map((p) => p.replace(/\.en\.mdx$/, '')),
);

describe('ドキュメントサイトの英語のページ', () => {
  it('日本語のページには英語のページがある(英語にしていないページは UNTRANSLATED に書く)', () => {
    expect(jaSlugs.length).toBeGreaterThan(50); // glob の書き間違いで 0 件のまま通らないように
    const missing = jaSlugs.filter((slug) => !enSlugs.has(slug) && !UNTRANSLATED.has(slug));
    expect(missing).toEqual([]);
  });

  it('UNTRANSLATED には、英語のページがまだ無い日本語のページだけを書く', () => {
    const stale = [...UNTRANSLATED].filter((slug) => enSlugs.has(slug) || !jaSlugs.includes(slug));
    expect(stale).toEqual([]);
  });

  it('英語のページには日本語のページがある', () => {
    expect([...enSlugs].filter((slug) => !jaSlugs.includes(slug))).toEqual([]);
  });

  it('meta.json には meta.en.json があり、並べるページが同じ', () => {
    const byPath = Object.fromEntries(Object.entries(metas).map(([path, text]) => [relative(path), text]));
    expect(Object.keys(byPath).filter((p) => p.endsWith('meta.json')).length).toBeGreaterThan(3);
    const problems: string[] = [];
    for (const [path, text] of Object.entries(byPath)) {
      if (!path.endsWith('/meta.json') && path !== 'meta.json') continue;
      const enPath = path.replace(/meta\.json$/, 'meta.en.json');
      const enText = byPath[enPath];
      if (enText === undefined) {
        problems.push(`${enPath} がありません`);
        continue;
      }
      const ja = JSON.parse(text) as { pages?: string[] };
      const en = JSON.parse(enText) as { pages?: string[] };
      // 区切り(---名前---)は名前を訳すので、ページの名前だけを比べる
      const pageNames = (list: string[] | undefined) => (list ?? []).filter((p) => !p.startsWith('---'));
      if (JSON.stringify(pageNames(ja.pages)) !== JSON.stringify(pageNames(en.pages))) {
        problems.push(`${enPath} の pages が ${path} と違います`);
      }
    }
    expect(problems).toEqual([]);
  });

  it('英語のページは日本語のページ(/docs/… / /playground / /theme-builder)へリンクしない', () => {
    const links: string[] = [];
    for (const [path, text] of Object.entries(pages)) {
      if (!path.endsWith('.en.mdx')) continue;
      for (const m of text.matchAll(/(?:\]\(|href=["'{`]+)(\/(?:docs|playground|theme-builder)\b[^)"'`\s]*)/g)) {
        links.push(`${relative(path)}: ${m[1]}`);
      }
      for (const m of text.matchAll(/https:\/\/datasheet-grid\.vercel\.app\/(?:docs|playground|theme-builder)\b[^)\s]*/g)) {
        links.push(`${relative(path)}: ${m[0]}`);
      }
    }
    expect(links).toEqual([]);
  });
});