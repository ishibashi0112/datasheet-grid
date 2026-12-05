// 追加(ドキュメントの整備 2026-11-15): ドキュメントサイトの API リファレンス(website/content/docs/api/*.mdx)が
//   API_REFERENCE.md から生成したものと同じであることを検査します。サイトのページは
//   scripts/sync-api-pages.mjs が正本の節を割り当てどおりに並べて作ります。失敗したら:
//   - errors(節の割り当ての過不足): 正本に ## 節を足したら scripts/sync-api-pages.mjs の PAGES に割り当てる。
//   - ページのずれ: サイトのページは手で直さず、API_REFERENCE.md を直して `pnpm run docs:api` で再生成する。
//   追加(英語のドキュメントサイト 2026-12-05): 英語のページ(*.en.mdx)も API_REFERENCE.en.md から同じ割り当てで作る。
import { describe, expect, it } from 'vitest';
import reference from '../API_REFERENCE.md?raw';
import referenceEn from '../API_REFERENCE.en.md?raw';
import apiMeta from '../../../website/content/docs/api/meta.json?raw';
import apiMetaEn from '../../../website/content/docs/api/meta.en.json?raw';
import { buildApiPages, PAGES, SITE_DOCS_URL, SITE_DOCS_URL_EN } from '../../../scripts/sync-api-pages.mjs';

const sitePages = import.meta.glob<string>('../../../website/content/docs/api/*.mdx', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const fileName = (path: string) => path.slice(path.lastIndexOf('/') + 1);

describe('サイトの API リファレンス(API_REFERENCE.md から生成)', () => {
  const { pages, errors } = buildApiPages(reference, referenceEn);
  const files = PAGES.flatMap((p) => [p.file, p.file.replace(/\.mdx$/, '.en.mdx')]);
  const jaPages = PAGES.map((p) => pages[p.file] ?? '');
  const enPages = PAGES.map((p) => pages[p.file.replace(/\.mdx$/, '.en.mdx')] ?? '');

  it('正本の ## 節はどれもサイトのページに 1 回ずつ割り当てられている', () => {
    expect(errors).toEqual([]);
  });

  it('サイトの API のページは割り当てどおり(余分なページも無い)', () => {
    expect(Object.keys(sitePages).map(fileName).sort()).toEqual([...files].sort());
    const meta = JSON.parse(apiMeta) as { pages: string[] };
    expect(meta.pages).toEqual(PAGES.map((p) => p.file.replace(/\.mdx$/, '')));
    const metaEn = JSON.parse(apiMetaEn) as { pages: string[] };
    expect(metaEn.pages).toEqual(meta.pages);
  });

  it.each(files)('%s は API_REFERENCE(.en).md と同期している(ずれたら pnpm run docs:api)', (file) => {
    const site = Object.entries(sitePages).find(([path]) => fileName(path) === file)?.[1];
    expect(site).toBe(pages[file]);
  });

  it('正本の行はすべてサイトのどこかのページにある(題と前書きを除く)', () => {
    const missingLines = (source: string, sitePageTexts: string[], url: string, path: string) => {
      const siteLines = new Set(sitePageTexts.flatMap((page) => page.split('\n')));
      return source
        .slice(source.indexOf('\n## ') + 1)
        .split('\n')
        .filter((line) => line.trim() !== '')
        .map((line) => line.split(url).join(path))
        .filter((line) => !siteLines.has(line));
    };
    expect(missingLines(reference, jaPages, SITE_DOCS_URL, '/docs/')).toEqual([]);
    expect(missingLines(referenceEn, enPages, SITE_DOCS_URL_EN, '/en/docs/')).toEqual([]);
  });

  it('サイトのページでは正本のサイトへの絶対 URL を相対パスにする(英語は /en/docs/…)', () => {
    expect(reference).toContain(`](${SITE_DOCS_URL}guides/`);
    expect(referenceEn).toContain(`](${SITE_DOCS_URL_EN}guides/`);
    for (const page of [...jaPages, ...enPages]) {
      expect(page).not.toContain(SITE_DOCS_URL);
      expect(page).not.toContain(SITE_DOCS_URL_EN);
    }
    // 英語版は日本語のページ(/docs/…)へリンクしない
    expect(referenceEn).not.toContain(SITE_DOCS_URL);
    for (const page of enPages) expect(page).not.toMatch(/\]\(\/docs\//);
  });
});