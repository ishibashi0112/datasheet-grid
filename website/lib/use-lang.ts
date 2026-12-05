'use client';

// 部品(クライアント)からページの言語を読む。英語のページは /en/… の下(app/en)、ほかは日本語。
import { usePathname } from 'next/navigation';
import { langOfPath, type Lang } from './i18n';

export function useLang(): Lang {
  return langOfPath(usePathname());
}