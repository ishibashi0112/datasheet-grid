import type { Metadata } from 'next';
import { PlaygroundPage, playgroundMetadata } from '@/components/pages/playground-page';

export const metadata: Metadata = playgroundMetadata('en');

export default function Page() {
  return <PlaygroundPage lang="en" />;
}