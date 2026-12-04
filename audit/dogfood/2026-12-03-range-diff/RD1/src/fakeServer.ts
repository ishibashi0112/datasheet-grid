// ブラウザの中の擬似サーバー。600ms 待って、5 回に 1 回失敗する。
import type { BudgetRow } from './data';

export type SavePayload = { code: string; columnKeys: string[]; row: BudgetRow }[];

export type SaveLog = { at: number; ok: boolean; payload: SavePayload };

const serverStore = new Map<string, BudgetRow>();
export const saveLog: SaveLog[] = [];
let calls = 0;
let forceFail: boolean | null = null;

export function seedServer(rows: readonly BudgetRow[]) {
  serverStore.clear();
  for (const row of rows) serverStore.set(row.code, { ...row });
}

/** テスト用: 次の保存の成否を決める(null で 5 回に 1 回)。 */
export function setForceFail(value: boolean | null) {
  forceFail = value;
}

export function getServerRow(code: string) {
  return serverStore.get(code);
}

export async function saveBudget(payload: SavePayload): Promise<{ savedCodes: string[] }> {
  calls += 1;
  const fail = forceFail ?? calls % 5 === 0;
  // 送った中身はこの時点で写しておく(後で書き換えられても記録は変わらない)
  const snapshot: SavePayload = payload.map((p) => ({ code: p.code, columnKeys: [...p.columnKeys], row: { ...p.row } }));
  await new Promise((resolve) => setTimeout(resolve, 600));
  saveLog.push({ at: Date.now(), ok: !fail, payload: snapshot });
  if (fail) throw new Error('サーバーが混み合っています(擬似の失敗)');
  for (const p of snapshot) serverStore.set(p.code, { ...p.row });
  return { savedCodes: snapshot.map((p) => p.code) };
}
