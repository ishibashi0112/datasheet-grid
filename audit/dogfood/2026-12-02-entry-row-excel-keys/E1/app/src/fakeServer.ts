// ブラウザの中の擬似サーバー。800ms 待って、5 回に 1 回失敗する。
import { formatOrderNo, type Order } from './data';

export type SavePayload = {
  insert: Order[];
  update: { id: string; columnKeys: string[]; row: Order }[];
  delete: string[];
};

export type SaveResult = {
  /** 挿入・更新した行のサーバーの今の値(受注番号は採番し直す・文字の前後の空白は詰める) */
  saved: Order[];
  deletedIds: string[];
};

type ServerState = {
  rows: Map<string, Order>;
  seq: number;
  calls: number;
  requests: { at: number; payload: SavePayload; ok: boolean }[];
  /** テスト用: 次の 1 回を必ず失敗 / 成功させる */
  forceNext: 'fail' | 'ok' | null;
  delayMs: number;
};

const state: ServerState = {
  rows: new Map(),
  seq: 0,
  calls: 0,
  requests: [],
  forceNext: null,
  delayMs: 800,
};

declare global {
  interface Window {
    __server?: ServerState;
  }
}
window.__server = state;

export const seedServer = (rows: Order[]) => {
  state.rows = new Map(rows.map((r) => [r.id, { ...r }]));
  state.seq = rows.length;
};

const clean = (row: Order): Order => ({
  ...row,
  productCode: row.productCode.trim(),
  productName: row.productName.trim(),
  note: row.note.trim(),
});

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export const saveOrders = async (payload: SavePayload): Promise<SaveResult> => {
  const snapshot: SavePayload = JSON.parse(JSON.stringify(payload));
  await wait(state.delayMs);
  state.calls += 1;
  const fail = state.forceNext === 'fail' || (state.forceNext === null && state.calls % 5 === 0);
  state.forceNext = null;
  state.requests.push({ at: Date.now(), payload: snapshot, ok: !fail });
  if (fail) throw new Error('サーバーで保存に失敗しました(擬似)');

  const saved: Order[] = [];
  // ほかの担当者もその間に受注を入れている(採番が 2 つ進む)
  if (snapshot.insert.length > 0) state.seq += 2;
  for (const row of snapshot.insert) {
    state.seq += 1;
    const next = clean({ ...row, orderNo: formatOrderNo(state.seq) });
    state.rows.set(row.id, next);
    saved.push(next);
  }
  for (const { id, columnKeys, row } of snapshot.update) {
    const current = state.rows.get(id);
    if (!current) continue;
    const next: Order = { ...current };
    for (const key of columnKeys) {
      (next as Record<string, unknown>)[key] = (row as Record<string, unknown>)[key];
    }
    const cleaned = clean(next);
    state.rows.set(id, cleaned);
    saved.push(cleaned);
  }
  for (const id of snapshot.delete) state.rows.delete(id);
  return { saved, deletedIds: snapshot.delete };
};

export const loadOrders = async (): Promise<Order[]> => {
  await wait(300);
  return [...state.rows.values()].map((r) => ({ ...r }));
};
