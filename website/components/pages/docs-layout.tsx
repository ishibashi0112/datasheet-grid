import type { ReactNode } from 'react';
import { source } from '@/lib/source';
import { baseOptions } from '@/lib/layout.shared';
import { frameworkTree } from '@/lib/framework-tree';
import { FrameworkDocsLayout } from '@/components/framework-docs-layout';
import type { Lang } from '@/lib/i18n';

export function DocsLayoutFor({ lang, children }: { lang: Lang; children: ReactNode }) {
  const tree = source.getPageTree(lang);
  // 変更(Solid を対等に): サイドバーの「はじめる」を React 用と Solid 用に分けた 2 つの木を渡し、選んだほうを出す
  const trees = { react: frameworkTree(tree, 'react', lang), solid: frameworkTree(tree, 'solid', lang) };
  return (
    <FrameworkDocsLayout trees={trees} {...baseOptions(lang)}>
      {children}
    </FrameworkDocsLayout>
  );
}
