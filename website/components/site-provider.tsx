'use client';

// サイト全体のプロバイダ(fumadocs の RootProvider)と Vercel Web Analytics。デザインシステムのデモの iframe の中身(/ds-frame/*)では
// ドキュメントの検索を切る(iframe の中で Ctrl+K を押すと、枠の中に二つ目の検索ダイアログが開くため)。
// アナリティクスも iframe の中では読まない(guides/design-systems でタブを替えるたびに iframe のページが別の閲覧に数えられるため)。
// 変更(英語版): 言語(日本語 / English)の切り替えと、画面の枠の文言の日本語。英語の案内の帯(EnglishVersionBanner)。
import type { ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Analytics } from '@vercel/analytics/next';
import { RootProvider } from 'fumadocs-ui/provider/next';
import { isLang, stripLang, withLang, type Lang } from '@/lib/i18n';
import { JA_UI_TRANSLATIONS } from '@/lib/ui-translations';
import { EnglishVersionBanner } from '@/components/english-version-banner';

const LOCALES = [
  { locale: 'ja', name: '日本語' },
  { locale: 'en', name: 'English' },
];

export function SiteProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const inFrame = pathname.startsWith('/ds-frame/');
  return (
    <RootProvider
      search={{ enabled: !inFrame }}
      i18n={{
        locale: lang,
        locales: LOCALES,
        translations: lang === 'ja' ? JA_UI_TRANSLATIONS : undefined,
        // 同じページのもう片方の言語へ(fumadocs の既定は /ja/… を経由して転送されるので、頭の無い URL へ直接)。
        onLocaleChange: (next) => {
          if (!isLang(next) || next === lang) return;
          router.push(withLang(next, stripLang(pathname)) + window.location.hash);
        },
      }}
    >
      {inFrame ? null : <EnglishVersionBanner lang={lang} />}
      {children}
      {inFrame ? null : <Analytics />}
    </RootProvider>
  );
}
