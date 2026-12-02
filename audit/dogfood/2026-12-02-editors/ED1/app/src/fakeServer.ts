import type { Shift } from './data';

export type SavePayload = {
  insert: Shift[];
  update: { id: string; columnKeys: string[]; row: Shift }[];
  delete: string[];
};

export type SaveLogEntry = { at: number; payload: SavePayload; ok: boolean };

let calls = 0;
// 擬似サーバーの保存先(ID → 行)
const db = new Map<string, Shift>();
const log: SaveLogEntry[] = [];

export function seedServer(rows: Shift[]) {
  db.clear();
  for (const row of rows) db.set(row.id, structuredClone(row));
}

export function getServerLog() {
  return log;
}

export function getServerRow(id: string) {
  return db.get(id);
}

// 600ms 待って保存する。5 回に 1 回は失敗する(テストのために ?failNext で次を失敗させられる)。
export async function saveShifts(payload: SavePayload): Promise<{ saved: number }> {
  calls += 1;
  const copy = structuredClone(payload);
  await new Promise((r) => setTimeout(r, 600));
  const w = window as unknown as { __failNext?: boolean; __failMode?: 'auto' | 'never' };
  const forceFail = w.__failNext === true;
  if (forceFail || (w.__failMode !== 'never' && calls % 5 === 0)) {
    w.__failNext = false;
    log.push({ at: Date.now(), payload: copy, ok: false });
    throw new Error('サーバーが混み合っています(503)');
  }
  for (const row of copy.insert) db.set(row.id, row);
  for (const u of copy.update) db.set(u.id, u.row);
  for (const id of copy.delete) db.delete(id);
  log.push({ at: Date.now(), payload: copy, ok: true });
  return { saved: copy.insert.length + copy.update.length + copy.delete.length };
}
