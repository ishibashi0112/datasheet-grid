import type { Metadata } from 'next';
import { HomePage, homeMetadata } from '@/components/pages/home-page';

export const metadata: Metadata = homeMetadata('ja');

export default function Page() {
  return <HomePage lang="ja" />;
}