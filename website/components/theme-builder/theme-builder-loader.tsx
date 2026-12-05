'use client';

// テーマビルダーは初期状態を URL(クエリ)から作るため、クライアントだけで描画する(SSR しない)。
import dynamic from 'next/dynamic';
import { useLang } from '@/lib/use-lang';

function Loading() {
  const lang = useLang();
  return <p className="mx-auto w-full max-w-7xl px-6 py-8 text-sm text-fd-muted-foreground">{lang === 'en' ? 'Loading…' : '読み込み中…'}</p>;
}

const ThemeBuilder = dynamic(() => import('./theme-builder').then((m) => m.ThemeBuilder), {
  ssr: false,
  loading: () => <Loading />,
});

export function ThemeBuilderLoader() {
  return <ThemeBuilder />;
}
