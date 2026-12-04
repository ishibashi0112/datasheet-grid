// ブラウザ内の擬似サーバー(遅延と失敗あり)
import type { Term } from './data';

export type SaveItem = { id: string; columnKeys: string[]; row: Term };
export type SaveLogEntry = { at: number; items: SaveItem[]; ok: boolean };

const db = new Map<string, Term>();
const log: SaveLogEntry[] = [];
let callCount = 0;
let forceFail = false;

export function seedServer(rows: Term[]) {
  db.clear();
  for (const r of rows) db.set(r.id, { ...r });
}

export function setForceFail(v: boolean) {
  forceFail = v;
}

// 5 回に 1 回(と「次の保存を失敗させる」の後)失敗する。遅延 600ms
export async function saveTerms(items: SaveItem[]): Promise<void> {
  callCount += 1;
  const fail = forceFail || (new URLSearchParams(location.search).get('fail') !== '0' && callCount % 5 === 0);
  forceFail = false;
  const snapshot = items.map((i) => ({ ...i, columnKeys: [...i.columnKeys], row: { ...i.row } }));
  await new Promise((r) => setTimeout(r, 600));
  log.push({ at: Date.now(), items: snapshot, ok: !fail });
  if (fail) throw new Error('サーバーが混み合っています(擬似)');
  for (const it of snapshot) {
    const cur = db.get(it.id);
    if (!cur) continue;
    const next = { ...cur } as Record<string, unknown>;
    for (const k of it.columnKeys) next[k] = (it.row as Record<string, unknown>)[k];
    db.set(it.id, next as Term);
  }
}

// テストから見る
declare global {
  interface Window {
    __server: { log: SaveLogEntry[]; db: Map<string, Term>; setForceFail: (v: boolean) => void };
  }
}
window.__server = { log, db, setForceFail };
