// ブラウザ内の擬似サーバー。保存は 500〜1,500ms 待ち、20% で全体が失敗し、行ごとに失敗を返すこともある。
import type { Product } from './data';

export type SaveRequestRow = { id: string; columnKeys: string[]; row: Product; original: Product };
export type SaveResult = {
  saved: Product[]; // サーバーが整えた後の行(品名の前後の空白を詰める・更新日を付ける)
  failed: { id: string; message: string }[];
};
export type ServerMode = 'random' | 'ok' | 'fail' | 'partial';

let serverRows = new Map<string, Product>();
let mode: ServerMode = 'random';
let fixedDelay: number | null = null;
export const requestLog: SaveRequestRow[][] = [];

export function seedServer(rows: Product[]) {
  serverRows = new Map(rows.map((row) => [row.id, { ...row }]));
}
export function setServerMode(next: ServerMode) {
  mode = next;
}
export function getServerMode() {
  return mode;
}
export function setFixedDelay(ms: number | null) {
  fixedDelay = ms;
}
export function getServerRow(id: string) {
  return serverRows.get(id);
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function saveProducts(rows: SaveRequestRow[]): Promise<SaveResult> {
  requestLog.push(rows.map((r) => ({ ...r, row: { ...r.row }, original: { ...r.original } })));
  await wait(fixedDelay ?? 500 + Math.random() * 1000);
  if (mode === 'fail' || (mode === 'random' && Math.random() < 0.2)) {
    throw new Error('サーバーに接続できませんでした(503)');
  }
  const saved: Product[] = [];
  const failed: SaveResult['failed'] = [];
  rows.forEach((item, index) => {
    const current = serverRows.get(item.id);
    if (!current) {
      failed.push({ id: item.id, message: '商品が見つかりません' });
      return;
    }
    const partialFail =
      (mode === 'partial' && index % 2 === 1) || (mode === 'random' && Math.random() < 0.1);
    if (partialFail) {
      failed.push({ id: item.id, message: 'ほかの担当者が編集中のため保存できませんでした' });
      return;
    }
    const next: Product = { ...current };
    for (const key of item.columnKeys) {
      (next as Record<string, unknown>)[key] = (item.row as Record<string, unknown>)[key];
    }
    next.name = next.name.trim();
    next.updatedAt = new Date().toISOString().slice(0, 10);
    serverRows.set(item.id, next);
    saved.push({ ...next });
  });
  return { saved, failed };
}

// 全件を取り直す(300ms)
export async function fetchProducts(): Promise<Product[]> {
  await wait(300);
  return [...serverRows.values()].map((row) => ({ ...row }));
}
// ほかの担当者がサーバーの行を直した(点検用)
export function touchServerRow(id: string, patch: Partial<Product>) {
  const row = serverRows.get(id);
  if (row) serverRows.set(id, { ...row, ...patch });
}
