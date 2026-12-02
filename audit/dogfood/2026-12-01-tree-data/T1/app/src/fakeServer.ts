// ブラウザ内の擬似サーバー(遅延と失敗あり)
import { generateDepts, type Dept } from './data';

let db: Dept[] = generateDepts();
export const serverLog: { at: number; kind: string; detail: unknown }[] = [];

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export const serverOptions = { failSave: false, latency: 700 };

export async function fetchDepts(): Promise<Dept[]> {
  await wait(300);
  return db.map((row) => ({ ...row }));
}

export type DeptPatch = { id: string; columnKeys: string[]; row: Dept };

/** 直した行を保存する。失敗するときは例外 */
export async function saveDepts(patches: DeptPatch[]): Promise<{ savedIds: string[] }> {
  await wait(serverOptions.latency);
  serverLog.push({ at: Date.now(), kind: 'save', detail: patches });
  if (serverOptions.failSave) {
    throw new Error('サーバーで保存に失敗しました(503)');
  }
  const byId = new Map(patches.map((patch) => [patch.id, patch]));
  db = db.map((row) => {
    const patch = byId.get(row.id);
    if (!patch) return row;
    const next = { ...row };
    for (const key of patch.columnKeys) {
      (next as Record<string, unknown>)[key] = (patch.row as Record<string, unknown>)[key];
    }
    return next;
  });
  return { savedIds: patches.map((patch) => patch.id) };
}

export function getServerRow(id: string): Dept | undefined {
  return db.find((row) => row.id === id);
}
