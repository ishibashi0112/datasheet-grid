import { llms } from 'fumadocs-core/source';
import { getLLMText, source } from '@/lib/source';
import type { Lang } from '@/lib/i18n';

// /llms.txt と /llms-full.txt(日本語)、/en/llms.txt と /en/llms-full.txt(英語。英語の無いページは日本語のまま入る)。
export function llmsIndex(lang: Lang): Response {
  return new Response(llms(source).index(lang));
}

export async function llmsFull(lang: Lang): Promise<Response> {
  const scanned = await Promise.all(source.getPages(lang).map(getLLMText));
  return new Response(scanned.join('\n\n'));
}
