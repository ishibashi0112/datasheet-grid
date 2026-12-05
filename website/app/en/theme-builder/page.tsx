import type { Metadata } from 'next';
import { ThemeBuilderPage, themeBuilderMetadata } from '@/components/pages/theme-builder-page';

export const metadata: Metadata = themeBuilderMetadata('en');

export default function Page() {
  return <ThemeBuilderPage lang="en" />;
}