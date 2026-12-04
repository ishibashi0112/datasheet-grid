// ブラウザの中の擬似サーバー(遅延と失敗を入れる)
import { createCustomers, type Customer, type Order } from './data';

declare global {
  interface Window {
    __rd6?: {
      log: unknown[];
      handles: Record<string, unknown>;
      failSave: boolean;
      saveDelay: number;
    };
  }
}

export const rd6 = (() => {
  if (typeof window === 'undefined') return { log: [] as unknown[], handles: {} as Record<string, unknown>, failSave: false, saveDelay: 600 };
  window.__rd6 ??= { log: [], handles: {}, failSave: false, saveDelay: 600 };
  return window.__rd6;
})();

export function logEvent(kind: string, data: unknown) {
  // Playwright から読む控え(確かめる用)
  rd6.log.push({ kind, data: JSON.parse(JSON.stringify(data ?? null)) });
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export type SavePayload = {
  insert: Order[];
  update: { id: string; columnKeys: string[]; row: Order }[];
  delete: string[];
};

// 受注の保存。備考の前後の空白を詰めて返す(サーバーが値を直す例)
export async function saveOrders(payload: SavePayload): Promise<{ saved: Order[] }> {
  logEvent('server:saveOrders', payload);
  await wait(rd6.saveDelay);
  if (rd6.failSave) {
    logEvent('server:saveOrders:fail', null);
    throw new Error('サーバーで保存に失敗しました');
  }
  const normalize = (row: Order): Order => ({ ...row, note: row.note.trim() });
  return { saved: [...payload.insert, ...payload.update.map((u) => u.row)].map(normalize) };
}

export async function savePrices(payload: unknown): Promise<void> {
  logEvent('server:savePrices', payload);
  await wait(rd6.saveDelay);
  if (rd6.failSave) throw new Error('保存に失敗しました');
}

// サーバーサイドの顧客一覧
let customers: Customer[] | null = null;
const allCustomers = () => (customers ??= createCustomers(10_000));

type Query = {
  globalText?: string;
  sort?: { columnKey: string; direction: 'asc' | 'desc' }[];
  columnFilters?: Record<string, unknown>;
};

export async function fetchCustomers(startIndex: number, endIndex: number, query: Query, signal: AbortSignal) {
  await wait(150);
  if (signal.aborted) throw new DOMException('aborted', 'AbortError');
  let rows = allCustomers();
  if (query.globalText) {
    const t = query.globalText;
    rows = rows.filter((r) => r.name.includes(t) || r.prefecture.includes(t));
  }
  const sort = query.sort?.[0];
  if (sort) {
    const key = sort.columnKey as keyof Customer;
    const dir = sort.direction === 'asc' ? 1 : -1;
    rows = [...rows].sort((a, b) => (a[key] < b[key] ? -dir : a[key] > b[key] ? dir : 0));
  }
  return { rows: rows.slice(startIndex, endIndex), totalRowCount: rows.length };
}

export async function updateCustomers(updates: { row: Customer }[]) {
  logEvent('server:updateCustomers', updates.map((u) => u.row));
  await wait(300);
  if (rd6.failSave) throw new Error('保存に失敗しました');
  const all = allCustomers();
  for (const { row } of updates) {
    const i = all.findIndex((r) => r.id === row.id);
    if (i >= 0) all[i] = row;
  }
}