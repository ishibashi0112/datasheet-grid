// トップページの表で共通に使う小さな部品。
import type { ReactNode } from 'react';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';
import type { Lang } from '@/lib/i18n';

// 表の高さ。表は親(index.tsx のタブの中身の枠)いっぱいに置き、枠の高さを CSS で決める(スマホと広い画面の
//   切り替えを CSS に任せ、サーバーで描いた表と同じ高さのままハイドレーションできる。どのタブでも同じ高さ)。
export const HERO_GRID_HEIGHT = '100%';

export const options = (values: readonly string[]) => values.map((value) => ({ value, label: value }));

// 追加(英語版): 英語のページの表はグリッドの文言(下のバー・メニュー・フィルター)も英語に。
export const gridLocaleText = (lang: Lang) => (lang === 'en' ? localeTextEn : undefined);

// 表の部品が受け取る props(言語)。
export type HeroGridProps = { lang: Lang };

export const percent = ({ value }: { value: unknown }) => (typeof value === 'number' ? `${value > 0 ? '+' : ''}${value}%` : '');

// 表を読む間 / 100 万行を作る間の置き場所。表と同じ高さ(枠いっぱい)を取って、ページが動かないようにする。
export function Placeholder({ children }: { children: ReactNode }) {
  return (
    <div className="grid h-full place-items-center rounded-lg border border-dashed border-fd-border text-sm text-fd-muted-foreground">
      {children}
    </div>
  );
}