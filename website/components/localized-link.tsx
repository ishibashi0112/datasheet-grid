// 英語のページの中の、サイトの中へのリンク(/docs/… など)を英語の URL(/en/docs/…)へ付け替える(2026-12-05 英語版)。
// 英語の無いページを英語の URL で出すとき(中身は日本語)も、読んでいる人を英語のページの側に留める。
// 英語の MDX は初めから /en/docs/… と書くので、そちらはそのまま(withLang は /en の付いた URL を変えない)。
import type { ComponentProps, FC } from 'react';
import { withLang, type Lang } from '@/lib/i18n';

type AnchorProps = ComponentProps<'a'>;

export function createLocalizedLink(Base: FC<AnchorProps>, lang: Lang): FC<AnchorProps> {
  if (lang === 'ja') return Base;
  function LocalizedLink({ href, ...props }: AnchorProps) {
    return <Base href={typeof href === 'string' ? withLang(lang, href) : href} {...props} />;
  }
  return LocalizedLink;
}