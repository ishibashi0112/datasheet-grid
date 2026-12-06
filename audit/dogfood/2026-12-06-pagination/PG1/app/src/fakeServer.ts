// ブラウザ内の擬似サーバー。取得は 1〜2 秒、保存は 600ms で 5 回に 1 回失敗する。
import { createOrders, type Order } from './data';

let db: Order[] = createOrders(5000);
let saveCount = 0;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export type SavePayload = { id: string; changes: Partial<Order> }[];

// 点検用の控え(Playwright から読む)
export const serverLog: { fetches: number; saves: { payload: SavePayload; ok: boolean }[] } = {
  fetches: 0,
  saves: [],
};

// 点検用: 取得の待ち時間を固定できる
export const testKnobs = { fetchDelay: 0, useSetRows: false };

export async function fetchOrders(): Promise<Order[]> {
  serverLog.fetches++;
  await wait(testKnobs.fetchDelay || 1000 + Math.random() * 1000);
  return db.map((row) => ({ ...row }));
}

export async function saveOrders(payload: SavePayload): Promise<Order[]> {
  await wait(600);
  saveCount++;
  const fail = saveCount % 5 === 0 || forceFailNext;
  forceFailNext = false;
  serverLog.saves.push({ payload: structuredClone(payload), ok: !fail });
  if (fail) throw new Error('サーバーで保存に失敗しました(擬似)');
  const byId = new Map(db.map((row, i) => [row.id, i]));
  const saved: Order[] = [];
  for (const { id, changes } of payload) {
    const i = byId.get(id);
    if (i === undefined) continue;
    db[i] = { ...db[i]!, ...changes };
    saved.push({ ...db[i]! });
  }
  return saved;
}

let forceFailNext = false;
export function failNextSave() {
  forceFailNext = true;
}

// ほかの人が受注を消した(件数が減る)
export function deleteOnServer(keep: number) {
  db = db.slice(0, keep);
}

export function resetServer() {
  db = createOrders(5000);
  saveCount = 0;
}

export function getServerRows() {
  return db;
}
