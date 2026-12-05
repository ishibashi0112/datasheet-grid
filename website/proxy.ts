import { NextRequest, NextResponse } from 'next/server';
import { isMarkdownPreferred, rewritePath } from 'fumadocs-core/negotiation';
import { docsContentRoute, docsRoute } from '@/lib/shared';
import { LANGS, withLang } from '@/lib/i18n';

// AI 向けの Markdown 版: /docs/foo.md(と Accept: text/markdown の /docs/foo)を /llms.mdx/ja/docs/foo/content.md へ。
// 変更(英語版): 英語は /en/docs/foo.md を /llms.mdx/en/docs/foo/content.md へ。英語を先に見る(/en/docs/… は
//   日本語の形 /docs{/*path} に当たらないが、順番で取り違えないように)。
const markdownRewrites = [...LANGS].reverse().map((lang) => {
  const from = withLang(lang, docsRoute);
  const to = `${docsContentRoute}/${lang}${docsRoute}{/*path}/content.md`;
  return {
    suffix: rewritePath(`${from}{/*path}.md`, to),
    negotiated: rewritePath(`${from}{/*path}`, to),
  };
});

export default function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  for (const { suffix } of markdownRewrites) {
    const result = suffix.rewrite(pathname);
    if (result) return NextResponse.rewrite(new URL(result, request.nextUrl));
  }

  if (isMarkdownPreferred(request)) {
    for (const { negotiated } of markdownRewrites) {
      const result = negotiated.rewrite(pathname);
      if (result) return NextResponse.rewrite(new URL(result, request.nextUrl));
    }
  }

  return NextResponse.next();
}
