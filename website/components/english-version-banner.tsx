'use client';

// 日本語のページを日本語でないブラウザで開いたときの、英語のページの案内の帯(2026-12-05 英語版)。
// ブラウザの言語で勝手に飛ばさない代わりに出す(Google の巡回は言語を指定せずに来るので、飛ばすと日本語のページが
// 検索に載らなくなるおそれがある)。閉じたらこのブラウザでは次から出さない(localStorage)。
// 英語が無いページでも出す(英語の URL では「まだ訳していない」と出したうえで日本語のページを見せる)。
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { X } from 'lucide-react';
import { stripLang, withLang, type Lang } from '@/lib/i18n';

const DISMISSED_KEY = 'ssg-english-banner-dismissed';

function prefersJapanese(): boolean {
  const languages = navigator.languages?.length ? navigator.languages : [navigator.language];
  return languages.some((language) => language?.toLowerCase().startsWith('ja'));
}

export function EnglishVersionBanner({ lang }: { lang: Lang }) {
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (lang !== 'ja') return;
    let dismissed = false;
    try {
      dismissed = localStorage.getItem(DISMISSED_KEY) === '1';
    } catch {
      // 読めない(プライベートモードなど)ときは出す
    }
    // ブラウザの言語は描いた後にしか分からないので、ここで決める(サーバーの描画では出さない)。
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!dismissed && !prefersJapanese()) setVisible(true);
  }, [lang]);

  if (lang !== 'ja' || !visible) return null;

  const close = () => {
    setVisible(false);
    try {
      localStorage.setItem(DISMISSED_KEY, '1');
    } catch {
      // 保存できないときはこのページの中だけで閉じる
    }
  };

  return (
    <div lang="en" className="flex items-center justify-center gap-3 border-b bg-fd-secondary px-4 py-2 text-sm">
      <p>
        This site is also available in English.{' '}
        <Link
          href={withLang('en', stripLang(pathname))}
          className="font-medium text-emerald-700 underline underline-offset-2 dark:text-emerald-400"
        >
          Read this page in English
        </Link>
      </p>
      <button
        type="button"
        onClick={close}
        aria-label="Close"
        className="rounded p-1 text-fd-muted-foreground hover:bg-fd-accent hover:text-fd-foreground"
      >
        <X className="size-4" />
      </button>
    </div>
  );
}