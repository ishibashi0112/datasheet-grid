import type { Metadata } from 'next';
import { HomeLayout } from 'fumadocs-ui/layouts/home';
import { baseOptions } from '@/lib/layout.shared';
import { ThemeBuilderLoader } from '@/components/theme-builder/theme-builder-loader';

export const metadata: Metadata = {
  title: 'テーマビルダー',
  description:
    'SpreadsheetGrid のデザイントークン(アクセント / 背景 / 罫線 / 角丸 / 密度 / 文字サイズ)を実物のグリッドで調整し、CSS 変数として書き出すテーマビルダー。状態は URL で共有できます。',
  // 共有の URL(?…)は同じページなので、正規の URL はクエリなし。
  alternates: { canonical: '/theme-builder' },
};

export default function ThemeBuilderPage() {
  return (
    <HomeLayout {...baseOptions()}>
      <ThemeBuilderLoader />
    </HomeLayout>
  );
}
