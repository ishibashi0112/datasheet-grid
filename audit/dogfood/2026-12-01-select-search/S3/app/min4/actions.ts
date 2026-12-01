'use server';
// Server Action で候補を探す(Route Handler の代わりに書く人もいる)
import { searchManagers } from '@/lib/data';

const log: { q: string; start: number; end: number }[] = [];

export async function searchManagersAction(query: string) {
  const start = Date.now();
  await new Promise((r) => setTimeout(r, 350));
  const items = searchManagers(query, 50);
  log.push({ q: query, start, end: Date.now() });
  return items;
}

export async function actionLog() {
  return log.splice(0);
}
