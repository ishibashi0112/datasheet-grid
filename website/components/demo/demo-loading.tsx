'use client';

// 遅延読み込みのデモの「読み込み中…」(2026-12-05 英語版から言語に合わせる)。
import { useLang } from '@/lib/use-lang';

export function DemoLoading() {
  const lang = useLang();
  return <p className="text-sm text-fd-muted-foreground">{lang === 'en' ? 'Loading…' : '読み込み中…'}</p>;
}