import { llmsIndex } from '@/components/pages/llms-routes';

export const revalidate = false;

export function GET() {
  return llmsIndex('en');
}