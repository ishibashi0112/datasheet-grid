import { llmsFull } from '@/components/pages/llms-routes';

export const revalidate = false;

export function GET() {
  return llmsFull('en');
}