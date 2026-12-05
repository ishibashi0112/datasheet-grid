'use client';

// 部品(クライアント)からページの言語を読む。英語のページは /en/… の下(app/en)、ほかは日本語。
import { usePathname } from 'next/navigation';
import { langOfPath, pick, type Lang } from './i18n';

export function useLang(): Lang {
  return langOfPath(usePathname());
}

/** 追加(英語版): 部品の短い文言を言語で選ぶ `t(日本語, 英語)` と言語。 */
export function useT(): { lang: Lang; t: (ja: string, en: string) => string } {
  const lang = useLang();
  return { lang, t: (ja, en) => pick(lang, ja, en) };
}