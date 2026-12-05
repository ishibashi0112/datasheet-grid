// 英語のページの中の、サイトの中へのリンク(/docs/… など)を英語の URL(/en/docs/…)へ付け替える(2026-12-05 英語版)。
// 英語の無いページを英語の URL で出すとき(中身は日本語)も、読んでいる人を英語のページの側に留める。
// 英語の MDX は初めから /en/docs/… と書くので、そちらはそのまま(withLang は /en の付いた URL を変えない)。
// ただし日本語の見出しへのリンク(#の後ろが日本語)は日本語のページにしかその見出しが無いので、日本語の URL のままにする
// (英語の無いページから英語にしたページの節へのリンク。英語のページの見出しは英語なので、英語の URL では節へ飛べない)。
import type { ComponentProps, FC } from 'react';
import { withLang, type Lang } from '@/lib/i18n';

type AnchorProps = ComponentProps<'a'>;

// `#` の後ろに ASCII でない文字(そのままか、%80 以上のバイトの % エンコード)がある
function hasJapaneseFragment(href: string): boolean {
  const hash = href.indexOf('#');
  return hash >= 0 && /[^\x00-\x7f]|%[89a-f][0-9a-f]/i.test(href.slice(hash + 1));
}

export function createLocalizedLink(Base: FC<AnchorProps>, lang: Lang): FC<AnchorProps> {
  if (lang === 'ja') return Base;
  function LocalizedLink({ href, ...props }: AnchorProps) {
    const localized = typeof href === 'string' && !hasJapaneseFragment(href) ? withLang(lang, href) : href;
    return <Base href={localized} {...props} />;
  }
  return LocalizedLink;
}